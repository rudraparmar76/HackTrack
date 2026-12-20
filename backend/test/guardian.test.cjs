const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { PGlite } = require("@electric-sql/pglite");
const { extractRules, evaluate, submission, safeLink, hash } = require("../dist/guardian");
const organizer = require("../dist/organizer");
const event = "https://example.org/contest";
const rules = (text) => extractRules(text, event, "organizer");
const demo = (n) =>
  rules(
    "What to submit:\nDemo video: " +
      n +
      " minutes max, uploaded to YouTube\nPublic GitHub repository\nScreenshots required\nTeams of 2–4 members",
  );
const page = (html, status = 200) => ({ html, status, media: false, login: false });
const find = (report, title) => report.findings.find((f) => f.title === title)?.state;

test("a 150s video fails 2 minutes, passes 3 and needs confirmation without a limit", async () => {
  for (const [input, expected] of [
    [demo(2), "blocker"],
    [demo(3), "pass"],
    [rules("Record a video."), "review"],
    [rules("Submit a demo video under 150 seconds"), "blocker"],
    [rules("Submit a 2-minute video maximum. Demo video max 3 minutes."), "review"],
    [rules("Workshop video: minimum 3 minutes"), "review"],
  ]) {
    assert.equal(find(await evaluate(input, submission({ seconds: 150 })), "Video length"), expected);
  }
  assert.equal(demo(2).min, 2);
  assert.equal(demo(2).max, 4);
  assert.equal(find(await evaluate(demo(2), submission({ team: 5 })), "Team size"), "blocker");
  assert.equal(find(await evaluate(demo(2), submission({ team: 2 })), "Team size"), "pass");
  assert.equal(rules("Deliverables:\nSlides optional\nNo need to upload screenshots").items.length, 0);
  assert.equal(rules("Must include a README").items[0].kind, "readme");
  assert.equal(rules("Open only to undergraduate students").items[0].kind, "eligibility");
  assert.equal(rules("Teams must integrate the sponsor API.").items[0].kind, "other");
  assert.equal(
    demo(2).items.find((r) => r.kind === "repository").id,
    demo(3).items.find((r) => r.kind === "repository").id,
  );
  assert.notEqual(demo(2).items[0].id, demo(3).items[0].id);
});

test("public links only, no raw addresses, credentials, private networks or signed queries", () => {
  for (const url of [
    "http://example.com",
    "https://admin:pass@example.org",
    "https://[::1]/",
    "https://example.com:8080",
    "https://127.0.0.1",
    "https://2130706433",
    "https://server.local",
    "file:///demo",
    "https://demo.example.org/?token=example",
  ])
    assert.throws(() => safeLink(url));
  for (const ip of [
    "127.0.0.1",
    "169.254.169.254",
    "10.0.0.2",
    "192.168.3.4",
    "100.64.0.1",
    "198.18.1.1",
    "168.63.129.16",
    "::1",
  ])
    assert.equal(organizer.routable(ip), false);
  assert.equal(organizer.routable("8.8.8.8"), true);
  assert.equal(
    safeLink("https://youtu.be/abcdefghijk?si=sample", true),
    "https://www.youtube.com/watch?v=abcdefghijk",
  );
  assert.throws(() => submission({ team: -2 }));
});

test("Devfolio-style deliverables and a team size displayed on the following line", () => {
  const parsed = rules(
    "Each team must provide:\n- A working prototype\n- A GitHub repository containing source code\n- A presentation deck\n- Project documentation\nTeam size\n2 - 4\nTeam size\n2 - 4",
  );
  assert.deepEqual(
    parsed.items.map((i) => i.kind),
    ["prototype", "repository", "slides", "documentation", "team"],
  );
  assert.equal(parsed.min, 2);
  assert.equal(parsed.max, 4);
  assert.equal(rules("Submit a video no longer than two minutes").maxSeconds, 120);
});

test("rechecking a private video keeps unrelated blockers. Blocked crawlers never imply rejection", async () => {
  const input = submission({
    video: "https://youtu.be/abcdefghijk",
    deployment: "https://example.org/",
    repository: "https://github.com/demo/demo",
    seconds: 10,
  });
  let clip = page("<title>Private Video</title>");
  const check = () =>
    evaluate(demo(2), input, async (url) =>
      url === input.video ? clip : page("", url === input.repository ? 403 : 404),
    );
  const first = await check();
  assert.equal(find(first, "Demo video"), "blocker");
  assert.equal(find(first, "Source repository"), "review");
  assert.equal(find(first, "Live deployment"), "blocker");
  clip = page('{"lengthSeconds":"151"}');
  const second = await check();
  assert.equal(find(second, "Demo video"), "pass");
  assert.equal(find(second, "Video length"), "blocker");
  assert.equal(find(second, "Live deployment"), "blocker");
  const unreachable = await evaluate(demo(2), input, async () => {
    throw new Error("timeout");
  });
  assert.equal(find(unreachable, "Live deployment"), "review");
});

test("migration is repeatable, protects snapshots, expires shares, limits checks and cascades team cleanup", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon; create role authenticated; create role service_role bypassrls; create table public.hackathons(id uuid primary key);",
    );
    const sql = readFileSync(resolve(__dirname, "../supabase/migrations/007_guardian.sql"), "utf8");
    await db.exec(sql);
    await db.exec(sql);
    for (const role of ["anon", "authenticated"]) {
      await db.exec("set role " + role);
      for (const table of [
        "guardian_ticks",
        "guardian_shares",
        "guardian_work",
        "guardian_limits",
        "guardian_rules",
      ])
        await assert.rejects(db.query("select * from " + table), /permission denied/);
      await assert.rejects(db.query("select guardian_budget('guest',6)"), /permission denied/);
      await db.exec("reset role");
    }
    await db.exec(
      "insert into hackathons values(gen_random_uuid()); insert into guardian_ticks select id, repeat('a',64) from hackathons; delete from hackathons; set role service_role;",
    );
    assert.equal((await db.query("select * from guardian_ticks")).rows.length, 0);
    await db.exec("insert into guardian_shares values ('v','o','{}',now()-interval '1 day')");
    for (let i = 0; i < 7; i++)
      assert.equal((await db.query("select guardian_budget('guest',6) ok")).rows[0].ok, i < 6);
    assert.equal((await db.query("select * from guardian_shares")).rows.length, 0);
    await db.exec("update guardian_limits set expires_at=now()-interval '1 minute'");
    assert.equal((await db.query("select guardian_budget('guest',6) ok")).rows[0].ok, true);
  } finally {
    await db.close();
  }
});

test("Express routes authorize collaborators, save work, redact and revoke reports and enforce budgets", async () => {
  Object.assign(process.env, {
    SUPABASE_URL: "https://db.example.test",
    SUPABASE_SERVICE_ROLE_KEY: "fixture",
  });
  const httpFetch = global.fetch,
    read = organizer.publicPage;
  const db = {
    guardian_ticks: [],
    guardian_work: [],
    guardian_rules: [],
    guardian_shares: [],
    checklist_items: [
      { hackathon_id: "demo", label: "Custom task", checked: true },
      { hackathon_id: "demo", label: "Record demo video (max 3 min)", checked: true },
    ],
    hackathons: [{ id: "demo", user_id: "owner", url: event }],
    team_members: [{ id: "member", member_user_id: "member", hackathon_id: "demo" }],
  };
  let allowed = true,
    limit = 2;
  organizer.publicPage = async (url) =>
    page(
      url === event
        ? "<h2>What to submit</h2><p>Demo video max " + limit + " minutes</p><p>GitHub repository</p>"
        : "<title>Example</title>",
    );
  global.fetch = async (input, options) => {
    const request = new Request(input, options);
    const url = new URL(request.url);
    assert.equal(url.hostname, "db.example.test");
    if (url.pathname === "/auth/v1/user")
      return Response.json({ id: request.headers.get("authorization").slice(7) });
    if (url.pathname.endsWith("/guardian_budget")) return Response.json(allowed);
    const name = url.pathname.split("/").pop();
    const rows = db[name];
    assert.ok(rows, name);
    const filtered = rows.filter((r) =>
      [...url.searchParams].every(([k, v]) => !v.startsWith("eq.") || r[k] === v.slice(3)),
    );
    if (request.method === "POST") {
      const row = await request.json();
      if (name === "guardian_shares") row.expires_at = new Date(Date.now() + 86400000).toISOString();
      if (name === "guardian_rules" || name === "guardian_work") rows.length = 0;
      rows.push(row);
      return Response.json(row);
    }
    if (request.method === "DELETE") {
      db[name] = rows.filter((r) => !filtered.includes(r));
      return new Response(null, { status: 204 });
    }
    return Response.json(request.headers.get("accept")?.includes("object") ? filtered[0] : filtered);
  };
  const server = require("../dist/index.js").default.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const root = "http://127.0.0.1:" + server.address().port + "/api/";
    const call = (path, body, user = "", method = "POST") =>
      httpFetch(root + path, {
        headers: { "Content-Type": "application/json", ...(user ? { authorization: "Bearer " + user } : {}) },
        method,
        body: body && JSON.stringify(body),
      });
    const team = "hackathons/demo/guardian",
      guest = "guardian/check",
      report = "guardian/report";
    assert.equal((await call(team, {})).status, 401);
    assert.equal((await call(team, {}, "visitor")).status, 404);
    const prepared = await (await call(team, { prepare: true }, "member")).json();
    const id = prepared.rules.items.find((i) => i.kind === "repository").id;
    assert.equal((await call(team, { id, done: true }, "member", "PATCH")).status, 200);
    limit = 3;
    const check = await (await call(team, { seconds: 150 }, "owner")).json();
    assert.deepEqual(check.done, [id]);
    assert.equal(find(check.report, "Video length"), "pass");
    const stored = db.guardian_rules[0];
    stored.rules = Object.fromEntries(Object.entries(stored.rules).reverse());
    const saved = await (await call(team, { prepare: true }, "member")).json();
    assert.equal(find(saved.previous.report, "Video length"), "pass");
    stored.rules.maxSeconds = 90;
    const changed = await (await call(team, { prepare: true }, "owner")).json();
    assert.equal(changed.previous.report, null);
    assert.equal(saved.previous.inputs.seconds, 150);
    assert.deepEqual(saved.done, [id]);
    const tasks = await (await call("hackathons/demo/checklist", undefined, "owner", "GET")).json();
    assert.equal(tasks[0].label, "Custom task");
    assert.ok(tasks.every((i) => i.checked && !i.label.includes("3 min")));
    assert.equal((await call(guest, { event: "http://localhost/" })).status, 422);
    assert.equal(db.guardian_shares.length, 0);
    const shared = await (
      await call(guest, {
        event,
        share: true,
        repository: "https://github.com/private/demo",
        rules: "Private evidence: must include a README",
      })
    ).json();
    const { viewer, owner } = shared.share;
    assert.equal(db.guardian_shares[0].viewer_hash, hash(viewer));
    assert.equal((await call(report, { viewer: owner })).status, 404);
    await call(report, { owner: viewer }, "", "DELETE");
    const snapshot = await (await call(report, { viewer })).json();
    assert.deepEqual(snapshot, shared.report);
    assert.doesNotMatch(JSON.stringify(snapshot), /example\.org|github\.com|Private evidence/);
    await call(report, { owner }, "", "DELETE");
    assert.equal((await call(report, { viewer })).status, 404);
    allowed = false;
    assert.equal((await call(guest, { event })).status, 429);
  } finally {
    server.close();
    global.fetch = httpFetch;
    organizer.publicPage = read;
  }
});
