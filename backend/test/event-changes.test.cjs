const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { resolve } = require("node:path");
const { readFileSync } = require("node:fs");
const { PGlite } = require("@electric-sql/pglite");
const { compare, snapshot, eventRules } = require("../dist/event-snapshot");
const { scanEvents } = require("../dist/event-changes");
const pages = require("../dist/organizer");
const source = "https://example.org/challenge";
const details = (text) => snapshot({ text }, eventRules(source, { text }));
const listing = [
  "Registration deadline: January 5, 2027",
  "Submission deadline: 2027-01-31",
  "Venue: Hall 5",
  "Mode: In person",
  "Prize pool: ₹20,000",
  "Tracks: AI, Open innovation",
  "Eligibility: Students only",
  "Team size: 2–4",
  "What to submit:",
  "- Demo video max 3 minutes",
  "- Public GitHub repository",
].join("\n");

test("format changes, ordering and missing data are silent, all watched fields can change", () => {
  const original = details(listing);
  assert.equal(original.registration, "2027-01-05");
  assert.equal(original.team, "2–4");
  assert.equal(original.tracks, "AI • Open innovation");
  assert.deepEqual(compare({}, original).changes, []);
  const reformatted = details(
    listing
      .replace("January 5, 2027", "5 Jan 2027")
      .replace("In person", "Offline")
      .replace("2–4", "2 - 4")
      .replace("Hall 5", "**HALL   5**")
      .replace("AI, Open innovation", "Open innovation, AI")
      .replace("3 minutes", "3 min"),
  );
  assert.deepEqual(compare(original, reformatted).changes, []);
  assert.deepEqual(compare(original, { venue: "Hall 5" }).next, original);
  assert.throws(() => compare(original, {}));
  const changes = compare(
    original,
    details(
      listing
        .replace("January 5", "January 7")
        .replace("01-31", "02-01")
        .replace("2–4", "2–5")
        .replace("In person", "Online")
        .replace("Hall 5", "Hall 8")
        .replace("20,000", "60,000")
        .replace("AI,", "Web,")
        .replace("Students only", "Everyone")
        .replace("3 minutes", "2 minutes"),
    ),
  ).changes;
  assert.equal(changes.length, 9, JSON.stringify(changes));
  assert.deepEqual(changes[0], { label: "Registration deadline", before: "2027-01-05", after: "2027-01-07" });
});

test("blocked Devpost pages use structured details only from a recent exact feed match", async () => {
  const original = pages.publicPage;
  const url = "https://demo.devpost.com/";
  let latest = [{ submission_deadline: "2027-01-31", prize_pool: "$5,000", tags: ["Data", "Health"] }];
  let stored;
  const db = {
    from(table) {
      assert.equal(table, "public_hackathons");
      return {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        order() {
          return this;
        },
        in(column, urls) {
          assert.equal(column, "source_url");
          assert.deepEqual(urls, [url, url.slice(0, -1)]);
          return this;
        },
        gte(column, since) {
          assert.equal(column, "scraped_at");
          assert.ok(Date.now() - Date.parse(since) < 5 * 3600000);
          return this;
        },
        limit() {
          return { data: latest };
        },
      };
    },
    async rpc(method, params) {
      if (method === "claim_event_checks") return { data: [{ event_url: url, previous: {}, ticket: "t" }] };
      stored = params;
      return { data: 0 };
    },
  };
  try {
    pages.publicPage = async () => ({ html: "", status: 403 });
    assert.equal((await scanEvents(db)).checked, 1);
    assert.deepEqual(stored.fresh, { submission: "2027-01-31", prize: "$5,000", tracks: "Data • Health" });
    latest = [];
    assert.equal((await scanEvents(db)).failed, 1);
    assert.equal(stored.fresh, null);
  } finally {
    pages.publicPage = original;
  }
});

test("one event, concurrent checks, duplicate replays, outage, a former teammate and an opt-out", async () => {
  const db = new PGlite();
  const original = pages.publicPage;
  try {
    await db.exec(
      "create role authenticated; create role anon; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key); create table hackathons(id uuid primary key,user_id uuid,url text,name text); create table team_members(hackathon_id uuid,member_user_id uuid); create table notifications(user_id uuid,hackathon_id uuid,message text);",
    );
    const load = (name) =>
      db.exec(readFileSync(resolve(__dirname, "../supabase/migrations/" + name + ".sql"), "utf8"));
    await load("007_guardian");
    await load("008_event_changes");
    await load("008_event_changes");
    await db.exec(`
      create schema hacktrack_private; create schema cron; create schema net; create schema vault;
      create table vault.decrypted_secrets(name text, decrypted_secret text);
      insert into vault.decrypted_secrets values('hacktrack_api_origin','https://api.example.org'),('hacktrack_cron_secret','fixture');
      create function net.http_post(url text, headers jsonb, timeout_milliseconds integer)
        returns bigint language sql as $$ select 1::bigint where url='https://api.example.org/api/cron/event-changes'
          and headers->>'Authorization'='Bearer fixture' $$;
      create table cron.jobs(name text primary key, expression text);
      create function cron.schedule(n text,e text,c text) returns void language sql as $$
        insert into cron.jobs values(n,e) on conflict(name) do update set expression=e
      $$;
    `);
    await load("009_event_change_schedule");
    await load("009_event_change_schedule");
    const queued = async () => (await db.query("select hacktrack_private.enqueue_event_checks() as id")).rows[0].id;
    assert.equal(await queued(), null);
    const query = async (sql, ...args) => (await db.query(sql, args)).rows;
    const [owner, member, other] = (
      await query("insert into auth.users select gen_random_uuid() from generate_series(1,3) returning id")
    ).map((r) => r.id);
    const [one, two] = (
      await query(
        "insert into hackathons select gen_random_uuid(),$1,$2,'Example' from generate_series(1,2) returning id",
        owner,
        source,
      )
    ).map((r) => r.id);
    await query("insert into team_members values($1,$2)", one, member);
    const follow = (id, user) => query("select follow_event($1,$2,$3,$3)", id, user, source);
    for (const role of ["authenticated", "anon"]) {
      await db.exec("set role " + role);
      await assert.rejects(query("select * from event_monitors"), /permission denied/);
      await assert.rejects(query("select * from event_followers"), /permission denied/);
      await assert.rejects(query("select * from claim_event_checks(null,false)"), /permission denied/);
      await db.exec("reset role");
    }
    await assert.rejects(follow(one, other), /Workspace changed/);
    await follow(one, owner);
    assert.equal(Number(await queued()), 1);
    await follow(two, owner);
    let current = listing;
    let fetches = 0;
    pages.publicPage = async () => {
      fetches++;
      if (!current) throw Error("Outage");
      return {
        status: 200,
        html: current
          .split("\n")
          .map((l) => "<p>" + l + "</p>")
          .join(""),
      };
    };
    const client = {
      rpc: async (name, args) => {
        if (name === "claim_event_checks")
          return {
            data: await query("select * from claim_event_checks($1,$2)", args.target, args.force_check),
          };
        assert.equal(name, "finish_event_check");
        const finish = async () =>
          (
            await query(
              "select finish_event_check($1,$2,$3,$4,$5,$6) sent",
              args.event_url,
              args.ticket,
              args.fresh && JSON.stringify(args.fresh),
              JSON.stringify(args.differences),
              args.cache_key,
              args.requirements && JSON.stringify(args.requirements),
            )
          )[0].sent;
        const sent = await finish();
        assert.equal(await finish(), 0, "replayed job token");
        return { data: sent };
      },
    };
    const due = () => db.exec("update event_monitors set next_due=now()-interval '1 minute'");
    const scan = async () => {
      await due();
      return scanEvents(client);
    };
    const status = async () => (await query("select * from event_monitors"))[0];
    assert.deepEqual(await scanEvents(client), { checked: 1, alerts: 0, failed: 0 });
    assert.equal(fetches, 1);
    assert.equal(await queued(), null);
    assert.equal((await scanEvents(client, source, true)).checked, 0);
    await due();
    current = listing.replace("January 5", "January 9");
    await Promise.all([scanEvents(client), scanEvents(client)]);
    assert.equal(fetches, 2);
    assert.equal((await scan()).alerts, 0);
    assert.equal((await scan()).alerts, 0);
    const delivered = await query("select * from notifications");
    assert.equal(delivered.length, 1);
    assert.equal(delivered[0].user_id, owner);
    assert.match(delivered[0].message, /Registration deadline/);
    assert.equal((await status()).history.length, 1);
    assert.equal((await status()).history[0].changes[0].after, "2027-01-09");
    current = null;
    const before = await status();
    assert.equal((await scan()).failed, 1);
    assert.deepEqual((await status()).snapshot, before.snapshot);
    assert.equal((await query("select * from notifications")).length, 1);
    await follow(one, member);
    current = listing.replace("January 5", "January 9").replace("3 minutes", "2 minutes");
    assert.equal((await scan()).alerts, 2);
    assert.equal((await query("select rules from guardian_rules"))[0].rules.maxSeconds, 120);
    await db.exec("delete from team_members");
    assert.equal((await query("select * from event_followers where user_id=$1", member)).length, 0);
    await query("delete from event_followers where hackathon_id=$1", two);
    await query("update hackathons set url=null where id=$1", one);
    assert.equal((await scan()).checked, 0);
    assert.equal((await query("select * from notifications")).length, 3);
  } finally {
    pages.publicPage = original;
    await db.close();
  }
});

test("routes block unsigned cron requests, guests and outsiders and only use the saved event URL", async () => {
  Object.assign(process.env, {
    SUPABASE_URL: "https://db.example.test",
    SUPABASE_SERVICE_ROLE_KEY: "fixture",
    CRON_SECRET: "fixture",
  });
  const http = global.fetch;
  let following = false;
  global.fetch = async (input, options) => {
    const req = new Request(input, options);
    const path = new URL(req.url).pathname;
    if (path === "/auth/v1/user") return Response.json({ id: req.headers.get("authorization").slice(7) });
    if (path.endsWith("/hackathons"))
      return Response.json(
        req.headers.get("accept")?.includes("object") ? { url: source } : [{ user_id: "owner" }],
      );
    if (path.endsWith("/team_members")) return Response.json([]);
    if (path.endsWith("/guardian_budget")) return Response.json(true);
    if (path.endsWith("/follow_event")) {
      const body = await req.json();
      assert.equal(body.event_url, source);
      assert.equal(body.viewer, "owner");
      following = true;
      return new Response(null, { status: 204 });
    }
    if (path.endsWith("/event_followers")) {
      if (req.method === "DELETE") following = false;
      return Response.json(following ? [{ source }] : []);
    }
    if (path.endsWith("/claim_event_checks") || path.endsWith("/event_monitors")) return Response.json([]);
    throw Error("Unexpected request");
  };
  const server = require("../dist/index").default.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const api = "http://127.0.0.1:" + server.address().port + "/api/";
    const call = (user, action, path = "hackathons/demo/changes") =>
      http(api + path, {
        method: action === "stop" ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json", ...(user ? { Authorization: "Bearer " + user } : {}) },
        body: JSON.stringify({ action, source: "https://attacker.invalid", viewer: "other" }),
      });
    assert.equal((await call(null, "follow")).status, 401);
    assert.equal((await call("other", "follow")).status, 404);
    assert.equal((await call(null, "refresh", "cron/event-changes")).status, 401);
    assert.equal((await call("fixture", "refresh", "cron/event-changes")).status, 200);
    assert.equal((await call("owner", "refresh")).status, 409);
    assert.equal((await (await call("owner", "follow")).json()).following, true);
    assert.equal((await (await call("owner", "stop")).json()).following, false);
  } finally {
    server.close();
    global.fetch = http;
  }
});
