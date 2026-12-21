const { test } = require("node:test");
const assert = require("node:assert/strict");
const { extractRubric, checkIdea, plan } = require("../dist/idea-check");
const { comparePublic } = require("../dist/idea-examples");
const { startFixture } = require("./prize-fixture.cjs");

const input = {
  idea: "Expense tracker for students that saves 20 minutes a week",
  features: "Charts\nAI chatbot",
  people: 1,
  hours: 8,
  skills: "React",
  rubric: "",
  keywords: "",
};
const event = {
  url: "https://example.org/competition?utm_source=sample",
  description: "## Judging criteria\n- Impact 60%\n- Innovation 40%\nAwards\nWinner gets a voucher",
  team_size_min: 2,
};

test("common idea gets real examples, concrete differentiator, weighted criteria and achievable scope", async () => {
  const r = await checkIdea(input, event);
  assert.deepEqual(
    r.examples.map((e) => e.repo),
    ["actualbudget/actual", "firefly-iii/firefly-iii"],
  );
  assert.match(r.differentiator, /unexpected bill/i);
  assert.equal(r.rubric.origin, "saved");
  assert.equal(r.rubric.url, "https://example.org/competition");
  assert.deepEqual(
    r.criteria.map((c) => c.criterion),
    ["Impact 60%", "Innovation 40%"],
  );
  assert.match(r.criteria[0].evidence, /saves 20 minutes/);
  assert.equal(r.criteria[1].evidence, null);
  assert.equal(r.plan.level, "reduce");
  assert.deepEqual(
    r.plan.extras.map((e) => e.keep),
    [true, false],
  );
  assert.match(r.plan.main, /expenses/);
  assert.ok(r.plan.warnings.length);
  assert.deepEqual(extractRubric("Judging criteria: Creativity, Impact and Execution"), [
    "Creativity",
    "Impact",
    "Execution",
  ]);
  const manual = await checkIdea(
    { ...input, rubric: "Technical execution\nTechnical execution\nImpact" },
    event,
  );
  assert.equal(manual.rubric.origin, "pasted");
  assert.equal(manual.criteria.length, 2);
  assert.equal(manual.criteria[0].evidence, null);
});

test("rubric gaps prioritize higher weights and avoid interpreting negation or placeholders as evidence", async () => {
  assert.deepEqual(extractRubric("Judging criteria will be announced soon."), []);
  const r = await checkIdea(
    {
      ...input,
      idea: "Student planner without keyboard support",
      rubric: "Innovation 10%\nAccessibility 60%\nImpact 30%",
    },
    event,
  );
  assert.ok(r.criteria.every((c) => !c.evidence));
  assert.match(r.experiment, /Accessibility 60%/);
});

test("novel idea with no relevant projects or rubric stays unknown", async () => {
  const r = await checkIdea(
    { ...input, idea: "Lunar regolith origami fold estimator", features: "", hours: 2 },
    {},
  );
  assert.equal(r.examples.length, 0);
  assert.deepEqual(r.criteria, []);
  assert.equal(r.rubric.origin, "missing");
  assert.equal(r.plan.level, "prototype");
  assert.match(r.plan.mvp, /sketch/i);
  assert.match(r.differentiator, /Lunar/);
});

test("skills, headcount and time change estimates without exceeding build budget", () => {
  assert.equal(plan({ ...input, hours: 24 }, event).level, "fits");
  assert.equal(plan({ ...input, people: 4 }, event).warnings.length, 0);
  assert.match(plan({ ...input, people: 4 }, { team_size_max: 3 }).warnings[0], /maximum/);
  assert.ok(plan({ ...input, skills: "AI" }, event).full < plan(input, event).full);
  for (const hours of [1, 2, 4, 8, 20, 35, 168]) {
    const p = plan({ ...input, hours, features: "OAuth\nCharts\nSmart contract\nCharts\nMap" }, event);
    assert.equal(p.budget + p.reserve, hours);
    assert.equal(p.extras.length, 4);
    const kept = p.extras.filter((e) => e.keep);
    if (p.level === "prototype") assert.equal(kept.length, 0);
    else assert.ok(p.core.hours + kept.reduce((n, e) => n + e.hours, 0) <= p.budget);
  }
});

test("optional search sends only selected terms and filters unrelated, duplicate and unsafe links", async (t) => {
  const urls = [];
  const item = { full_name: "team/forecast", description: "Lunar regolith simulator" };
  t.mock.method(global, "fetch", async (url) => {
    urls.push(String(url));
    return Response.json({
      items: [
        item,
        item,
        { ...item, full_name: "https://elsewhere.test/foo" },
        { ...item, full_name: "spam/repo", description: "Lunar only" },
        { ...item, full_name: "other/fork", fork: true },
      ],
    });
  });
  const idea = "Hidden experiment modelling lunar regolith using private measurements";
  assert.equal((await comparePublic(idea, "")).search, "off");
  assert.equal(urls.length, 0);
  const r = await comparePublic(idea, "lunar regolith");
  assert.equal(urls.length, 1);
  assert.match(urls[0], /^https:\/\/api\.github\.com\/search\/repositories\?q=lunar\+regolith/);
  assert.doesNotMatch(urls[0], /private|hidden|experiment/);
  assert.deepEqual(
    r.examples.map((e) => e.repo),
    ["team/forecast"],
  );
});

test("GitHub rate limits are distinct from an empty search and preserve local examples", async (t) => {
  t.mock.method(global, "fetch", async () => new Response(null, { status: 429 }));
  const r = await comparePublic(input.idea, "expense tracker");
  assert.equal(r.search, "unavailable");
  assert.ok(r.examples.length);
});

test("idea route enforces team membership, input limits, rate limiting and private responses", async () => {
  const f = await startFixture();
  try {
    const call = (user, body = input) =>
      f.original(f.origin + "/api/hackathons/demo/idea-check", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(user ? { authorization: "Bearer " + user } : {}) },
        body: JSON.stringify(body),
      });
    assert.equal((await call(null)).status, 401);
    assert.equal((await call("other")).status, 404);
    for (const bad of [
      { idea: "   " },
      { idea: "a".repeat(1601) },
      { people: 0 },
      { hours: 1.5 },
      { hours: "4" },
      { skills: [] },
      { keywords: "repo:private foo" },
      { features: "a\nb\nc\nd\ne\nf\ng\nh\ni" },
    ]) {
      assert.equal((await call("member", { ...input, ...bad })).status, 422);
    }
    const res = await call("member");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control"), /no-store/);
    assert.equal((await res.json()).plan.level, "reduce");
    f.budget(false);
    assert.equal((await call("fixture")).status, 429);
  } finally {
    await f.close();
  }
});
