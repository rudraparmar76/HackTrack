const test = require("node:test");
const assert = require("node:assert/strict");
const { intelligence } = require("../dist/intelligence");
const { startFixture } = require("./prize-fixture.cjs");
const event = {
  name: "City Forge 2026",
  url: "https://example.org/2026",
  start_date: "2026-06-04",
  description: "Judging criteria: Accessibility, Originality",
};
const previous = {
  name: "City Forge 2024",
  source_url: "https://example.org/archive",
  end_date: "2024-02-15",
  description:
    "Winning project: Bridge | https://example.org/bridge | Stack: React, React, Rust\nProject: Ferry | https://example.org/ferry\nJudging criteria: Impact, Usability",
};
const unreachable = async () => {
  throw Error("offline");
};
const payload = (pageProps) =>
  '<script id="__NEXT_DATA__">' + JSON.stringify({ props: { pageProps } }) + "</script>";
const hackathon = {
  name: "City Forge 2.0",
  slug: "forge-2",
  ends_at: "2024-05-20",
  desc: "<h3>Judging criteria</h3><p>Originality</p>",
};
const published = {
  slug: "sky",
  hackathon: { slug: "forge-2" },
  name: "Sky",
  hashtags: [{ name: "React" }, { name: "REACT" }],
  prizes: [{ name: "Winner", sponsors: [{ name: "Acme" }] }, { name: "First place" }],
  builders: [{ email: "never-return" }],
};
const fixture =
  (h = hackathon, p = published) =>
  async (url) => {
    if (url === "https://forge-2.devfolio.co/overview") return payload({ hackathon: h });
    if (url === "https://devfolio.co/projects/sky")
      return payload({
        dehydratedState: { queries: [{ queryKey: ["publishedProject"], state: { data: p } }] },
      });
    return "";
  };
test("a repeated listing, a mirror and a repeated award count only once with actual denominators", async () => {
  const mirror = {
    ...previous,
    source_url: "https://example.org/mirror",
    description: previous.description.replace("/bridge", "/bridge/?ref=other"),
  };
  const r = await intelligence(event, [
    previous,
    { ...previous, source_url: previous.source_url + "?utm=duplicate" },
    mirror,
  ]);
  assert.equal(r.editions.length, 1);
  assert.equal(r.editions[0].sources.length, 2);
  assert.deepEqual(r.editions[0].criteria[0].items, ["Impact", "Usability"]);
  assert.deepEqual(r.current.items, ["Accessibility", "Originality"]);
  assert.equal(r.projects, 2);
  assert.equal(r.awarded, 1);
  assert.equal(r.tagged, 1);
  assert.deepEqual(
    r.technologies.map((x) => x.count),
    [1, 1],
  );
});
test("cross-platform year and season aliases share a sample while distinct seasons stay separate", async () => {
  const season = { ...previous, name: "City Forge Season 2", source_url: "https://example.org/season2" };
  const next = {
    ...season,
    name: "City Forge Season 3",
    end_date: "2024-10-16",
    source_url: "https://example.org/season3",
    description: null,
  };
  for (const rows of [
    [previous, season, next],
    [next, season, previous],
  ]) {
    const r = await intelligence(event, rows);
    assert.equal(r.editions.length, 2);
    assert.equal(r.projects, 2);
    assert.equal(r.editions[1].sources.length, 2);
    assert.equal(r.editions[0].projects.length, 0);
  }
});
test("first editions, similar names, current listings and events without a confirmed past end are excluded", async () => {
  let reads = 0;
  for (const patch of [
    { name: "City Forge 1.0" },
    { description: "Join the first edition of City Forge!" },
    { name: "Hackathon 2026" },
  ]) {
    const r = await intelligence({ ...event, ...patch }, [previous], ["sky"], async () => {
      reads++;
      return "";
    });
    assert.equal(r.editions.length, 0);
    assert.equal(r.projects, 0);
  }
  assert.equal(reads, 0);
  const r = await intelligence(
    event,
    [
      { name: "City Forge Delhi 2024" },
      { end_date: null },
      { end_date: "2026-07-10" },
      { end_date: "2099-01-01" },
      { name: event.name },
      { source_url: event.url + "#section" },
      { source_url: "javascript:alert(1)" },
    ].map((row) => ({ ...previous, ...row })),
  );
  assert.deepEqual(r.editions, []);
});
test("a verified project includes the named award and counts once across prizes and submissions", async () => {
  const r = await intelligence(
    { ...event, name: "City Forge Season 3", url: "https://forge-3.devfolio.co/overview" },
    [],
    ["sky", "sky"],
    fixture(),
  );
  assert.equal(r.projects, 1);
  assert.equal(r.awarded, 1);
  assert.equal(r.technologies[0].count, 1);
  assert.deepEqual(r.editions[0].projects[0].awards, ["Acme · Winner", "First place"]);
  assert.deepEqual(r.editions[0].criteria[0].items, ["Originality"]);
  assert.doesNotMatch(JSON.stringify(r), /never-return/);
});
test("supplied public project can identify a past edition without any seeded links", async () => {
  const r = await intelligence(
    { ...event, name: "City Forge 3.0" },
    [],
    ["sky"],
    fixture(hackathon, { ...published, prizes: [] }),
  );
  assert.equal(r.projects, 1);
  assert.equal(r.awarded, 0);
  assert.equal(r.editions[0].gallery, "https://forge-2.devfolio.co/projects");
});
test("do not attach unrelated, blocked, substituted or future sources, and retain directory data if offline", async () => {
  for (const f of [
    fixture({ ...hackathon, name: "Elsewhere 2.0" }),
    fixture({ ...hackathon, slug: "wrong" }),
    fixture({ ...hackathon, ends_at: "2099-01-01" }),
    fixture(hackathon, { ...published, slug: "other" }),
    fixture(hackathon, { ...published, flagged: true }),
    unreachable,
  ]) {
    const r = await intelligence(event, [previous], ["sky"], f);
    assert.equal(r.projects, 2);
    assert.ok(r.notices.length);
    assert.doesNotMatch(JSON.stringify(r), /Acme/);
  }
});
test("a prize listing or a registration link alone does not prove a winner", async () => {
  const r = await intelligence(event, [
    {
      ...previous,
      description:
        "Prize pool: $1000\nWinner: TBD | https://example.org\nApply now https://example.org/submit\nProject: unsafe | javascript:bad",
    },
  ]);
  assert.equal(r.editions.length, 1);
  assert.equal(r.projects, 0);
  assert.equal(r.editions[0].criteria.length, 0);
});
test("workspace permissions, safe public link validation, privacy and request budget", async () => {
  const f = await startFixture();
  try {
    const call = (user, projects = []) =>
      f.original(f.origin + "/api/hackathons/demo/intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(user ? { authorization: "Bearer " + user } : {}) },
        body: JSON.stringify({ projects }),
      });
    assert.equal((await call(null)).status, 401);
    assert.equal((await call("other")).status, 404);
    for (const bad of [
      ["https://devfolio.co.example.org/projects/hi"],
      ["http://devfolio.co/projects/hi"],
      ["https://devfolio.co/projects/a/b"],
      Array(4).fill("https://devfolio.co/projects/hi"),
      "invalid",
    ]) {
      assert.equal((await call("fixture", bad)).status, 422);
    }
    const res = await call("member");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control"), /no-store/);
    assert.equal((await res.json()).projects, 2);
    f.budget(false);
    assert.equal((await call("fixture")).status, 429);
  } finally {
    await f.close();
  }
});
