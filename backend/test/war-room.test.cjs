const test = require("node:test");
const assert = require("node:assert/strict");
const { startFixture } = require("./prize-fixture.cjs");
const { warPlan } = require("../dist/war-room");
const { extractRules } = require("../dist/guardian");
const { rulesVersion } = require("../dist/guardian-api");
const now = Date.parse("2027-01-04T10:00:00Z");
const rules = extractRules(
  "Submission requirements:\nA live deployment link is required.\nSubmit a demo video.",
  "",
  "manual",
);
const at = (m) => new Date(now + m * 60000).toISOString();
const sample = {
  date: "2027-01-04",
  stage: "building",
  team: [{ id: "dev", name: "Sam", role: "DevOps" }],
  settings: {
    deadline: at(180),
    base: "2027-01-04",
    buffer: 30,
    emergency: false,
    edits: { "task:polish": { owner: "auto", minutes: 180, optional: true } },
  },
  tasks: [
    { id: "source", title: "Source", priority: "urgent", stage: "testing", owner: "lead" },
    { id: "polish", title: "Polish icons", priority: "low", stage: "idea" },
  ],
  list: [{ id: "form", title: "Fill in sponsor form", done: false }],
  ticks: [],
  report: {
    version: rulesVersion(rules),
    checked: at(-5),
    findings: [{ title: "Live deployment", state: "blocker", message: "Unavailable" }],
  },
};
test("three hours left, broken deployment and a protected window for recheck and upload", () => {
  const p = warPlan(sample, rules, now);
  assert.equal(p.capacity, 150);
  assert.equal(p.remaining, 180);
  assert.equal(p.blockers, 1);
  assert.equal(p.items[0].title, "Restore the live deployment");
  assert.equal(p.items[0].id, "dev");
  assert.match(p.items[0].detail, /Roll back/);
  assert.deepEqual(
    p.items.filter((i) => i.cut).map((i) => i.key),
    ["task:polish"],
  );
  assert.ok(p.items.some((i) => i.title === "Demo video"));
  const verify = p.items.at(-1);
  assert.equal(verify.key, "verify");
  assert.ok(p.items.filter((i) => i !== verify && !i.cut).every((i) => i.end <= verify.start));
  assert.ok(verify.end <= p.capacity);
});
test("emergency, overload, blocked optional items and removed owners cannot drop required work", () => {
  const settings = structuredClone(sample.settings);
  settings.emergency = true;
  settings.edits["task:polish"].minutes = 3;
  assert.equal(
    warPlan({ ...sample, settings: { ...settings, emergency: false } }, rules, now).items.some((i) => i.cut),
    false,
  );
  const p = warPlan({ ...sample, settings, team: [] }, rules, now + 149 * 60000);
  assert.ok(p.items.every((i) => i.id === "lead"));
  assert.ok(p.workMinutes > p.capacity && p.items.filter((i) => !i.cut).every((i) => i.late));
  assert.deepEqual(
    p.items.filter((i) => i.cut).map((i) => i.key),
    ["task:polish"],
  );
  settings.edits["task:polish"].blocker = "Waiting for design";
  assert.ok(warPlan({ ...sample, settings }, rules, now).items.every((i) => !i.cut));
  assert.equal(warPlan(sample, rules, now + 181 * 60000).capacity, 0);
});
test("date changes, expired checks and changed rubrics cannot falsely signal readiness", () => {
  const p = warPlan({ ...sample, date: "2027-01-05" }, rules, now);
  assert.equal(p.deadline, null);
  assert.equal(p.changed, true);
  assert.equal(warPlan({ ...sample, settings: null }, rules, now).remaining, null);
  const completed = {
    ...sample,
    report: { ...sample.report, findings: [] },
    ticks: rules.items.map((i) => i.id),
    tasks: [],
    list: [],
  };
  assert.equal(warPlan(completed, rules, now).required, 0);
  assert.equal(warPlan(completed, rules, now + 60 * 60000).required, 1);
  assert.equal(warPlan(completed, { ...rules, origin: "organizer" }, now).guardian.fresh, false);
  assert.equal(warPlan({ ...sample, stage: "submitted" }, rules, now).closed, true);
});
test("private shared room, concurrent edits, membership, rechecks and scope protection on real PostgreSQL", async (t) => {
  const f = await startFixture(true, true, true);
  t.after(() => f.close());
  const url = f.origin + "/api/hackathons/demo/war-room";
  const call = (body, user = "fixture") =>
    f.original(url, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", ...(user ? { Authorization: "Bearer " + user } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  const read = async (user) => {
    const r = await call(null, user);
    assert.equal(r.status, 200);
    return r.json();
  };
  assert.equal((await call(null, null)).status, 401);
  assert.equal((await call(null, "other")).status, 404);
  assert.equal((await call({ action: "mode" }, "other")).status, 404);
  const [check] = await f.query(
    "select has_table_privilege('authenticated','public.war_rooms','select') as direct,has_function_privilege('anon','public.war_room_snapshot(uuid,uuid)','execute') as exposed,war_room_snapshot($1,gen_random_uuid()) as outsider",
    f.id,
  );
  assert.deepEqual(check, { direct: false, exposed: false, outsider: null });
  const initial = await read();
  assert.equal(initial.tasks.done, 1);
  assert.equal(initial.blockers, 1);
  assert.doesNotMatch(JSON.stringify(initial), /private\.example|owner@example|PRIVATE NOTE/);
  const clock = {
    revision: null,
    action: "clock",
    deadline: new Date(Date.now() + 10800000).toISOString(),
    buffer: 30,
  };
  assert.equal((await call({ ...clock, buffer: 0 })).status, 422);
  assert.equal((await call({ ...clock, deadline: "2027-01-04" })).status, 422);
  const saves = await Promise.all([call(clock), call(clock, "member")]);
  assert.deepEqual(saves.map((r) => r.status).sort(), [204, 409]);
  const team = await read("member");
  assert.equal(team.deadline, clock.deadline);
  const edit = {
    action: "item",
    revision: team.revision,
    owner: f.room.member,
    blocker: "",
    minutes: 20,
    optional: true,
  };
  for (const item of team.items.filter((i) => !i.canCut))
    assert.equal((await call({ ...edit, key: item.key })).status, 422);
  const key = team.items.find((i) => i.title === "Polish icons").key;
  assert.equal((await call({ ...edit, key, owner: "outsider" })).status, 422);
  assert.equal((await call({ ...edit, key, blocker: "Waiting" })).status, 422);
  assert.equal((await call({ ...edit, key }, "member")).status, 204);
  const mode = await read();
  assert.equal((await call({ action: "mode", emergency: true, revision: mode.revision })).status, 204);
  const saved = await read();
  assert.deepEqual(
    saved.items.filter((i) => i.cut).map((i) => i.key),
    [key],
  );
  assert.ok(saved.items.some((i) => i.title === "Package source code" && !i.cut));
  assert.equal((await f.query("select count(*)::int n from tasks"))[0].n, 3);
  await f.query("update tasks set status='submitted'");
  await f.query("update checklist_items set checked=true");
  for (const rule of f.room.extracted.items)
    await f.query("insert into guardian_ticks values ($1,$2)", f.id, rule.id);
  const report = { ...f.room.report, findings: f.room.report.findings.slice(1) };
  await f.query("update guardian_work set report=$1", JSON.stringify(report));
  const repaired = await read();
  assert.equal(repaired.blockers, 0);
  assert.equal(repaired.required, 1);
  assert.equal(
    (await call({ action: "confirm", checked: report.checked, confirmed: true, revision: repaired.revision }))
      .status,
    204,
  );
  assert.equal((await read()).required, 0);
  await f.query(
    "update guardian_work set report=$1",
    JSON.stringify({ ...report, checked: new Date().toISOString() }),
  );
  assert.equal((await read()).required, 1);
});
