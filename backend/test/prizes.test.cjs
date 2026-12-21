const { test } = require("node:test");
const assert = require("node:assert/strict");
const { startFixture } = require("./prize-fixture.cjs");
const { parsePrizeText, devfolioPrizes, prizeSource } = require("../dist/prize-rules");
const { buildReport } = require("../dist/prize-matcher");
const input = {
  idea: "Quiet campus study map",
  stack: "React, Gemini, OpenAI",
  evidence: "We integrated the Gemini API for summaries.",
  manual: "",
};
const source = (text) => ({
  url: "https://event.example.org/",
  origin: "organizer",
  checked: "2026-12-21",
  prizes: parsePrizeText(text, true),
});
const match = (text) => buildReport(input, source(text)).matches[0];

test("idea, stack and implementation evidence have different weight. Negations do not confirm an entry", () => {
  const rules = source("## Best use of Gemini — $500\nMust use Gemini API.");
  const confirmed = buildReport(input, rules).matches[0];
  assert.equal(confirmed.status, "confirmed");
  assert.equal(confirmed.award, "$500");
  for (const evidence of [
    "",
    "We have not used Gemini API.",
    "We plan to use Gemini API.",
    "We used React and might try Gemini API.",
    "We used another tool instead of Gemini API.",
    "We didn’t use Gemini API.",
  ]) {
    const potential = buildReport({ ...input, evidence }, rules).matches[0];
    assert.equal(potential.status, "potential");
    assert.equal(potential.tasks.length, 1);
  }
  const unrelated = match("## Best quiet campus project");
  assert.match(unrelated.reasons.join(), /Idea overlap/);
  assert.equal(unrelated.status, "potential");
  assert.equal(match("## Best use of Gemini API").status, "potential");
  const conflict = match("## Offline prize\nMust not use OpenAI.");
  assert.equal(conflict.status, "incompatible");
  assert.equal(conflict.tasks.length, 0);
  assert.equal(parsePrizeText("Sponsors:\nGoogle\nPrize pool: USD 9000").length, 0);
});

test("combination permissions, challenge copy, and same-name prizes from different sponsors", () => {
  const rules = source(
    "General rules:\nTeams may win multiple prizes.\n## Student prize\nSponsored by Labs\nChallenge: build a map.\n## Student prize\nSponsor: Studio\nChallenge: build a map.",
  );
  const results = buildReport(input, rules).matches;
  assert.equal(results.length, 2);
  assert.equal(results[0].checks[0].state, "met");
  assert.match(results[0].excerpt, /multiple prizes/);
  assert.match(results[0].tasks[0], /build a map/);
  assert.notEqual(results[0].tasks[0], results[1].tasks[0]);
});

test("global restrictions, sponsor steps, exclusions, optional items and separate references", () => {
  const parsed = source(
    "General rules:\nTeams can only win one sponsor prize.\n## Best use of Gemini\nSponsor: Labs\nMust use Gemini API.\nSubmit a separate form.\nScreenshots optional.\n## Newcomer track\nEmployees are not eligible.\nMust provide a video.",
  );
  assert.equal(parsed.prizes.length, 2);
  for (const prize of parsed.prizes) assert.ok(prize.clauses.some((c) => c.kind === "combination"));
  assert.equal(parsed.prizes[0].sponsor, "Labs");
  assert.ok(parsed.prizes[0].clauses.some((c) => c.kind === "submission"));
  assert.ok(parsed.prizes[1].clauses.some((c) => c.kind === "exclusion"));
  assert.ok(!parsed.prizes[0].clauses.some((c) => c.text.includes("optional")));
  const checks = buildReport(input, parsed).matches[0].checks;
  const answered = Object.fromEntries(checks.map((c) => [c.id, "met"]));
  assert.equal(buildReport(input, parsed, answered).matches[0].status, "confirmed");
});

test("Devfolio checks the slug, preserves the currency and in-kind reward and reads sponsor actions", () => {
  const state = {
    props: {
      pageProps: {
        hackathonSlug: "sample",
        prizeDetails: [
          {
            name: "Labs",
            tracks: [
              {
                name: "Best use of Adaption",
                prizes: [{ name: "Training credits", currency: "USD", amount: 5000 }],
                description:
                  "**Register on Adaption Labs here:** https://example.org/\nChallenge: build a model trained on Adaption.",
              },
            ],
          },
        ],
      },
    },
  };
  const html = '<script id="__NEXT_DATA__">' + JSON.stringify(state) + "</script>";
  const [track] = devfolioPrizes(html, "sample");
  assert.equal(track.sponsor, "Labs");
  assert.match(track.award, /Training credits.*USD 5,000/);
  assert.equal(track.clauses.length, 2);
  assert.deepEqual(devfolioPrizes(html, "another"), []);
});

test("pasted text does not trigger external reads and saved rules are labeled", async () => {
  const manual = "## First prize\nMust use Maps.";
  assert.equal((await prizeSource({ url: "https://example.org/" }, manual)).origin, "pasted");
  assert.equal((await prizeSource({ description: manual }, "")).origin, "saved");
  assert.equal((await prizeSource({}, "")).origin, "unavailable");
});

test("team workflow, access controls, concurrent checklist imports, completed tasks and stale reports", async () => {
  const f = await startFixture();
  try {
    for (const role of ["anon", "authenticated"]) {
      await f.db.exec("set role " + role);
      await assert.rejects(f.query("select * from prize_reports"), /permission denied/);
      await assert.rejects(f.query("select add_prize_tasks(null,null,null)"), /permission denied/);
      await f.db.exec("reset role");
    }
    const call = (method, user, body, suffix = "") =>
      f.original(f.origin + "/api/hackathons/demo/prizes" + suffix, {
        method,
        headers: { "Content-Type": "application/json", ...(user ? { authorization: "Bearer " + user } : {}) },
        body: body && JSON.stringify(body),
      });
    assert.equal((await call("GET", null)).status, 401);
    assert.equal((await call("GET", "other")).status, 404);
    assert.equal((await call("POST", "other", {}, "/tasks")).status, 404);
    assert.equal((await call("GET", "fixture")).status, 200);
    assert.equal((await call("POST", "fixture", { idea: " " })).status, 422);
    const result = await call("POST", "fixture", { ...input, manual: f.manual });
    assert.equal(result.status, 200);
    const first = await result.json(),
      prize = first.matches[0];
    assert.equal(prize.tasks.length, 1);
    assert.equal((await (await call("GET", "member")).json()).version, first.version);
    const add = () =>
      call("POST", "member", { version: first.version, prize: prize.id, tasks: ["forged"] }, "/tasks").then(
        (r) => r.json(),
      );
    const added = await Promise.all([add(), add()]);
    assert.equal(added[0].added + added[1].added, 1);
    await f.db.exec("update checklist_items set checked=true");
    assert.equal((await add()).added, 0);
    const rows = await f.query("select * from checklist_items order by order_index");
    assert.equal(rows.length, 2);
    assert.equal(rows[0].label, "Team-owned task");
    assert.equal(rows[1].label, prize.tasks[0]);
    assert.equal(rows[1].order_index, 4);
    assert.ok(rows.every((r) => r.checked));
    const changed = await (
      await call("PATCH", "member", {
        version: first.version,
        clause: prize.checks.find((c) => c.kind === "submission").id,
        answer: "met",
      })
    ).json();
    assert.equal(changed.matches[0].status, "confirmed");
    assert.equal(
      (await call("POST", "member", { version: first.version, prize: prize.id }, "/tasks")).status,
      409,
    );
    const fresh = await (
      await call("POST", "member", {
        ...input,
        manual: f.manual,
        version: changed.version,
        idea: "Another project",
      })
    ).json();
    assert.equal(fresh.matches[0].status, "potential");
    assert.equal(
      (await call("POST", "fixture", { ...input, version: fresh.version, manual: "no prizes" })).status,
      422,
    );
    assert.equal((await (await call("GET", "fixture")).json()).version, fresh.version);
    f.budget(false);
    assert.equal((await call("POST", "member", input)).status, 429);
  } finally {
    await f.close();
  }
});
