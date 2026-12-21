const { test } = require("node:test");
const assert = require("node:assert/strict");
const { interpret, defaults, filtersFor, prepare, matchRadar } = require("../dist/radar");
const { startFixture } = require("./prize-fixture.cjs");
const now = new Date("2026-12-21T10:00:00Z");
const query =
  "Free online student hackathons in Bangalore for a team of 3 with travel reimbursement next month, excluding web3";
test("natural request yields editable filters, absolute dates and explicit exclusions", () => {
  assert.deepEqual(interpret(query, now), {
    ...defaults,
    city: "Bangalore",
    audience: "student",
    format: "online",
    team: "3",
    fee: "free",
    travel: "yes",
    exclude: "web3",
    from: "2027-01-01",
    until: "2027-01-31",
  });
  assert.equal(interpret("solo AI hackathons in March", now).city, "");
  assert.equal(interpret("for a team of three in Pune", now).team, "3");
  assert.equal(interpret("In January in Delhi, no paid events", now).city, "Delhi");
  assert.equal(interpret("in Pune from Jan 2 to 18 January 2027", now).until, "2027-01-18");
  assert.equal(interpret("registration by 10th January", now).until, "2027-01-10");
  assert.equal(interpret("AI events with registration deadlines before 2027-02-10", now).until, "2027-02-10");
  assert.equal(interpret("Free events for college students next 2 weeks", now).until, "2027-01-04");
  assert.equal(filtersFor({ team: "0" }), undefined);
  assert.equal(filtersFor({ from: "2027-02-30" }), undefined);
  assert.equal(filtersFor({ until: "2027-02-04", from: "2027-03-04" }), undefined);
});
const one = {
  name: "AI day",
  source_url: "https://event.org/a",
  description: "Open to all students. Team size: 2-4. Venue: Bengaluru. Free registration. Online hackathon.",
  start_date: "2027-01-01",
  registration_deadline: "2026-12-29",
  tags: [],
};
const run = (change, f) => matchRadar(prepare([{ ...one, ...change }], "2026-12-21"), { ...defaults, ...f });
test("missing policy cannot qualify. Conflicts, expired listings and explicit exclusions are removed", () => {
  const filter = interpret(query, now);
  assert.deepEqual(run({}, filter)[0].missing, ["travel"]);
  assert.equal(run({}, filter)[0].travel, "unknown");
  for (const policy of [
    "Travel reimbursement may be provided.",
    "Is travel support provided?",
    "Travel support is not guaranteed.",
    "Travel policy to be announced.",
    "Do you offer travel reimbursement?",
    "We hope to offer travel reimbursement in the future.",
  ]) {
    assert.equal(run({ description: one.description + " " + policy }, filter)[0].travel, "unknown");
  }
  const withSupport = { description: one.description + " Travel grants are available." };
  assert.equal(run(withSupport, filter)[0].missing.length, 0);
  assert.equal(
    run(
      {
        description:
          one.description + " We work with student clubs and offer travel reimbursement to participants.",
      },
      filter,
    )[0].travel,
    "yes",
  );
  for (const description of [
    "No travel reimbursement.",
    "No TA/DA (travelling allowance / daily allowance).",
    "Travel expenses will not be covered.",
    "Teams do not cover travel costs.",
  ]) {
    assert.equal(run({ description: one.description + " " + description }, filter).length, 0);
  }
  for (const event of [
    { tags: ["Web3"] },
    { registration_deadline: "2026-12-20" },
    { end_date: "2026-12-20" },
    { source_url: "javascript:bad" },
    { start_date: "2027-02-01" },
    { tags: ["PAID"] },
  ]) {
    assert.equal(run({ ...withSupport, ...event }, filter).length, 0);
  }
  assert.equal(
    run({ description: "Only college students can apply." }, { audience: "professional" }).length,
    0,
  );
  assert.equal(run({ description: "Professionals only." }, { audience: "student" }).length, 0);
  assert.equal(
    run({ description: "Open to everyone. Students are not eligible." }, { audience: "student" }).length,
    0,
  );
  assert.equal(
    run({ description: "Free snacks. Online registration." }, { fee: "free", format: "online" })[0].missing
      .length,
    2,
  );
  assert.equal(run({}, { team: "5" }).length, 0);
  assert.equal(run({}, { dateField: "registration", until: "2026-12-29" })[0].missing.length, 0);
  assert.equal(run({ start_date: null }, { from: "2026-12-21" })[0].missing[0], "start date");
});
test("private saved radar, quiet baseline, replay, stale versions, deletion and cron delivery", async () => {
  const f = await startFixture(true);
  try {
    const {
      query,
      radar: { a, b, insert },
    } = f;
    const call = (url, user, body, method = body ? "POST" : "GET") =>
      f.original(f.origin + "/api/" + url, {
        method,
        headers: { "Content-Type": "application/json", ...(user ? { Authorization: "Bearer " + user } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    const cron = () => call("cron/opportunity-radar", "test-job", {});
    const due = () => query("update opportunity_radars set checked_at=now()-interval '1 hour'");
    assert.equal((await call("radar")).status, 401);
    assert.equal((await call("cron/opportunity-radar", "fixture", {})).status, 401);
    for (const role of ["anon", "authenticated"]) {
      await f.db.exec("set role " + role);
      for (const table of ["radar_seen", "opportunity_radars", "radar_directory"])
        await assert.rejects(query("select * from " + table), /permission denied/);
      await assert.rejects(query("select apply_radar(null,null,null,null)"), /permission denied/);
      await f.db.exec("reset role");
    }
    const filters = await (
      await call("radar/parse", "fixture", {
        text: "Free online student hackathons for teams of 3 with travel support excluding web3",
      })
    ).json();
    assert.equal(filters.exclude, "web3");
    assert.equal((await call("radar/save", "fixture", { filters: {} })).status, 422);
    const saved = await (await call("radar/save", "fixture", { filters, user_id: b })).json();
    assert.ok(saved.version, JSON.stringify(saved));
    assert.equal(saved.results.length, 2);
    assert.equal((await query("select * from notifications")).length, 0);
    assert.equal(await (await call("radar", "other")).json(), null);
    assert.equal((await call("radar", "other", { version: saved.version }, "DELETE")).status, 409);
    assert.equal((await (await call("radar", "fixture")).json()).version, saved.version);
    await insert("NewCamp", "Travel grants are available.");
    await insert("Web3", "Travel grants are available.");
    await insert("NotEligible", "Students are not eligible. Travel support is offered.");
    await insert("NoPolicy", "More details coming.");
    await insert("ChangedCamp", "Travel support is provided.");
    const old = await query(
      "select id,revision,source_url as url from radar_directory where name='ChangedCamp'",
    );
    await query(
      "update public_hackathons set description='Travel support is not provided.' where name='ChangedCamp'",
    );
    await query("select apply_radar($1,$2,null,$3)", a, saved.version, JSON.stringify(old));
    assert.equal((await query("select * from notifications")).length, 0);
    await due();
    const concurrent = await Promise.all([cron(), cron()]);
    for (const res of concurrent) assert.equal(res.status, 200);
    await due();
    await cron();
    const notices = await query("select * from notifications");
    assert.equal(notices.length, 1, JSON.stringify(notices));
    assert.equal(notices[0].user_id, a);
    assert.equal(notices[0].radar_url, "https://example.org/NewCamp");
    await query(
      "update public_hackathons set description=description||' Travel support is offered.' where name='NoPolicy'",
    );
    await due();
    await cron();
    assert.equal((await query("select * from notifications")).length, 2);
    const fresh = await (
      await call("radar/save", "fixture", { filters: { fee: "free" }, version: saved.version })
    ).json();
    assert.notEqual(fresh.version, saved.version);
    assert.equal((await call("radar/save", "fixture", { filters, version: saved.version })).status, 409);
    assert.equal(
      (await query("select apply_radar($1,$2,null,'[]') as result", a, saved.version))[0].result,
      null,
    );
    assert.equal((await call("radar", "fixture", { version: fresh.version }, "DELETE")).status, 200);
    assert.equal((await query("select * from radar_seen")).length, 0);
    assert.equal((await (await cron()).json()).checked, 0);
    f.budget(false);
    assert.equal((await call("radar", "fixture")).status, 429);
  } finally {
    await f.close();
  }
});
