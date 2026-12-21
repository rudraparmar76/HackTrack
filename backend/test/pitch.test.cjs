const test = require("node:test");
const assert = require("node:assert/strict");
const { startFixture } = require("./prize-fixture.cjs");
const { judge, session, practiceQuestions } = require("../dist/pitch");
const sample = {
  project: "RainRoute",
  pitch: "Students get soaked in heavy rain. RainRoute recommends covered paths on campus.",
  seconds: 60,
  criteria: ["User impact 60%", "Engineering 40%"],
  turns: [],
  ai: true,
};
const answers = ["We show a covered path on the map after a tap.", "Maybe", ""];
const complete = {
  ...sample,
  turns: practiceQuestions(sample).map((q, i) => ({ ...q, answer: answers[i] })),
};
const client = (reply) => ({
  chat: {
    completions: {
      create: async (input) => {
        assert.equal(input.response_format.json_schema.strict, true);
        return { choices: [{ finish_reason: "stop", message: { content: JSON.stringify(reply) } }] };
      },
    },
  },
});
test("only accept bounded project, timer, criteria and complete sets of answers", () => {
  assert.equal(session(sample).seconds, 60);
  assert.equal(session(complete).turns.length, 3);
  for (const bad of [
    { project: " " },
    { seconds: 42 },
    { pitch: "a".repeat(6001) },
    { criteria: [] },
    { criteria: Array(16).fill("Demo") },
    { turns: [null, null, null] },
    { turns: complete.turns.slice(0, 2) },
    { turns: complete.turns.map((t) => ({ ...t, index: 2 })) },
    { turns: complete.turns.map((t) => ({ ...t, answer: "a".repeat(1501) })) },
  ]) {
    assert.equal(session({ ...sample, ...bad }), undefined);
  }
});
test("no external call in guided mode, vague and skipped answers get actionable feedback", async () => {
  let called = false;
  const offline = {
    chat: {
      completions: {
        create() {
          called = true;
          throw Error();
        },
      },
    },
  };
  const { mode, review } = await judge(complete, offline, false);
  assert.equal(mode, "guided");
  assert.equal(called, false);
  assert.deepEqual(
    review.answers.map((a) => a.weak),
    [false, true, true],
  );
  assert.match(review.answers[2].advice, /Skipped/);
  assert.ok(review.revision.includes(answers[0]));
  assert.doesNotMatch(review.revision, /Maybe/);
  assert.equal(review.criteria.length, 2);
});
test("AI questions must map to criteria and edits can only select original material", async () => {
  const questions = practiceQuestions(sample);
  const response = await judge(sample, client({ questions }), true);
  assert.equal(response.mode, "ai");
  assert.deepEqual(response.questions, questions);
  const good = { weak: false, advice: "Show the working map." };
  const weak = { weak: true, advice: "Include a baseline." };
  const output = {
    criteria: [weak, good],
    answers: [good, weak, good],
    order: [0, 1, 2, 3, 2, 999],
    revision: "Invented 30% improvement",
  };
  const { mode, review } = await judge(complete, client(output), true);
  assert.equal(mode, "ai");
  assert.equal(review.answers[2].weak, true);
  assert.ok(review.revision.includes(answers[0]));
  assert.match(review.revision, /User impact 60%/);
  assert.doesNotMatch(review.revision, /30%|Maybe/);
  assert.equal(review.revision.split(answers[0]).length, 2);
  for (const bad of [{ order: [99] }, { criteria: [good] }, { answers: [] }]) {
    assert.equal((await judge(complete, client({ ...output, ...bad }), true)).mode, "fallback");
  }
});
test("invalid or unavailable AI produces three usable project questions", async () => {
  for (const ai of [
    null,
    client({ questions: [] }),
    client({ questions: Array(3).fill(practiceQuestions(sample)[0]) }),
    client({ questions: practiceQuestions(sample).map((q) => ({ ...q, index: -1 })) }),
    {
      chat: {
        completions: {
          create: async () => {
            throw Error("over quota");
          },
        },
      },
    },
  ]) {
    const result = await judge(sample, ai, true);
    assert.equal(result.mode, "fallback");
    assert.equal(result.questions.length, 3);
    assert.ok(result.questions.every((q) => q.question.includes("RainRoute")));
  }
});
test("workspace protection, rubric extraction, audio quota, then end-to-end text practice", async (t) => {
  const f = await startFixture();
  t.after(() => f.close());
  const post = (path, body, user = "fixture") =>
    f.original(f.origin + "/api/hackathons/demo/pitch" + path, {
      method: "POST",
      headers: {
        "Content-Type": Buffer.isBuffer(body) ? "application/octet-stream" : "application/json",
        ...(user ? { Authorization: "Bearer " + user } : {}),
      },
      body: Buffer.isBuffer(body) ? body : JSON.stringify(body),
    });
  const audio = Buffer.alloc(60);
  audio.writeUInt32BE(0x1a45dfa3);
  for (const path of ["", "/voice", "/rubric"]) {
    assert.equal((await post(path, {}, null)).status, 401);
    assert.equal((await post(path, {}, "other")).status, 404);
  }
  assert.equal((await (await post("/rubric", {})).json()).origin, "missing");
  f.event.description = "Judging criteria: Impact 60%, Engineering 40%\nPrizes: gadgets";
  const rubric = await (await post("/rubric", {}, "member")).json();
  assert.equal(rubric.origin, "saved");
  assert.deepEqual(rubric.rows, ["Impact 60%", "Engineering 40%"]);
  assert.equal((await post("", { ...sample, ai: 1 })).status, 422);
  assert.equal((await post("/voice", Buffer.alloc(60))).status, 422);
  const voice = await post("/voice", audio);
  assert.equal(voice.status, 429);
  assert.match((await voice.json()).error, /quota/);
  f.budget(false);
  assert.equal((await post("/voice", audio)).status, 429);
  const result = await (await post("", sample)).json();
  assert.equal(result.mode, "fallback");
  const turns = result.questions.map((q, i) => ({ ...q, answer: answers[i] }));
  const finished = await (await post("", { ...sample, turns, ai: false })).json();
  assert.equal(finished.mode, "guided");
  assert.match(finished.review.revision, /RainRoute/);
  assert.equal(finished.review.answers[1].weak, true);
});
