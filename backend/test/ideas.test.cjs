const { test } = require("node:test");
const assert = require("node:assert/strict");
const Groq = require("groq-sdk").default;
const { generateIdeas } = require("../dist/ideas.js");

const event = { name: "Hack weekend", prize_pool: null, user_id: "private-owner" };
const tracks = [{ title: "Access for all", track: "Education" }];
const ideas = Array.from({ length: 4 }, (_, i) => ({
  title: "Project " + i, tagline: "Build a study guide", track: "Education",
  difficulty: "beginner", feasibility_hours: 16, tech_stack: ["React", "Node", "SQLite"],
  wow_factor: "Works offline",
}));
function response(items) {
  return { choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ ideas: items }) } }] };
}
function client(create) {
  return { chat: { completions: { create } } };
}

test("a missing model falls back to the other GPT-OSS model without sending private fields", async () => {
  const calls = [];
  const result = await generateIdeas(client(async request => {
    calls.push(request);
    if (calls.length === 1) throw new Groq.APIError(404, {}, "model unavailable", new Headers());
    return response(ideas);
  }), event, tracks);
  assert.deepEqual(calls.map(x => x.model), ["openai/gpt-oss-120b", "openai/gpt-oss-20b"]);
  assert.equal(calls[0].response_format.json_schema.strict, true);
  assert.ok(!JSON.stringify(calls).includes(event.user_id));
  assert.deepEqual(result.ideas, ideas);
});

test("incomplete output or invalid tech stacks cannot be saved as a generation", async () => {
  for (const invalid of [ideas.slice(0, 2), ideas.map(i => ({ ...i, tech_stack: "React" }))]) {
    const result = await generateIdeas(client(async () => response(invalid)), event, tracks);
    assert.equal(result.status, 503);
    assert.equal(result.ideas, undefined);
  }
});

test("provider messages stay private and authentication errors are not retried", async () => {
  for (const [status, expected, retries] of [[401, 503, 0], [429, 429, 1]]) {
    let calls = 0;
    const result = await generateIdeas(client(async () => {
      calls++;
      throw new Groq.APIError(status, {}, "private provider diagnostic", new Headers());
    }), event, tracks);
    assert.equal(result.status, expected);
    assert.equal(calls, 1 + retries);
    assert.doesNotMatch(result.error, /private provider/);
  }
});
