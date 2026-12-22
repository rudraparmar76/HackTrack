const test = require("node:test");
const assert = require("node:assert/strict");
const { startFixture } = require("./prize-fixture.cjs");

test("shared project, safe links, scope, prizes and atomic board changes", async (t) => {
  const f = await startFixture(true, true, true);
  t.after(() => f.close());
  const call = (body, user = "fixture") =>
    f.original(f.origin + "/api/hackathons/demo/brief", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(user ? { Authorization: "Bearer " + user } : {}) },
      body: JSON.stringify(body),
    });
  const read = { operation: "read" };
  assert.equal((await call(read, null)).status, 401);
  assert.equal((await call(read, "other")).status, 404);
  const [rights] = await f.query(
    "select has_table_privilege('authenticated','public.project_briefs','select') as direct,has_function_privilege('anon','public.project_brief_action(uuid,uuid,text,uuid,jsonb)','execute') as exposed,project_brief_action($1,gen_random_uuid(),'read',null,null) as outsider",
    f.id,
  );
  assert.deepEqual(rights, { direct: false, exposed: false, outsider: null });
  assert.equal((await (await call(read)).json()).plan, null);
  const brief = {
    title: "Campus map",
    problem: "Students get lost.",
    solution: "A mobile map that uses Gemini to explain routes.",
    features: "Turn directions\nOffline support",
    hours: 1,
    people: 1,
    repository: "https://github.com/team/demo",
  };
  const save = { operation: "save", brief };
  for (const patch of [
    { hours: 0 },
    { people: 31 },
    { features: "a\n".repeat(9) },
    { deployment: "https://example.org/?token=test" },
    { repository: "http://localhost:8080" },
  ]) {
    assert.equal((await call({ ...save, brief: { ...brief, ...patch } })).status, 422);
  }
  const saved = await call(save);
  assert.equal(saved.status, 200);
  const { plan, revision } = await saved.json();
  assert.match(plan.brief.stack, /React Native/);
  assert.match(plan.pitch, /Students get lost/);
  assert.match(plan.matches[0].title, /Gemini/);
  assert.ok(plan.checks.some((item) => item.includes("sponsor form")));
  assert.equal(plan.deferred.length, 2);
  assert.ok(plan.checks.some((s) => s.includes("repository")));
  assert.equal((await (await call(read, "member")).json()).revision, revision);
  assert.equal((await call(save, "member")).status, 409);
  assert.equal((await f.query("select * from tasks")).length, 3);
  const apply = {
    operation: "apply",
    revision,
    tasks: [plan.tasks[0], "Injected"],
    checks: [plan.checks[0]],
  };
  const results = await Promise.all(
    ["fixture", "member"].map(async (user) => (await call(apply, user)).json()),
  );
  for (const field of ["addedTasks", "addedChecks"]) assert.equal(results[0][field] + results[1][field], 1);
  const tasks = await f.query("select title from tasks");
  assert.equal(tasks.length, 4);
  assert.ok(tasks.some((x) => x.title === plan.tasks[0]));
  const changed = await (
    await call({ ...save, revision, brief: { ...brief, stack: "React", hours: 48 } }, "member")
  ).json();
  assert.equal(changed.plan.brief.stack, "React");
  assert.equal(changed.plan.deferred.length, 0);
  assert.equal((await call(apply)).status, 409);
  assert.equal((await call({ operation: "clear", revision })).status, 409);
  assert.equal((await (await call({ operation: "clear", revision: changed.revision })).json()).plan, null);
  assert.equal((await f.query("select * from tasks")).length, 4);
});
