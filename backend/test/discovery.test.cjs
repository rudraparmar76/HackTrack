const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");

test("refresh updates an existing listing and preserves sources after an incomplete crawl", async () => {
  Object.assign(process.env, {
    SUPABASE_URL: "https://db.example.test", SUPABASE_SERVICE_ROLE_KEY: "fixture",
    SCRAPER_URL: "https://scraper.example.test", SCRAPER_SECRET: "fixture-scraper", CRON_SECRET: "fixture-cron",
  });
  const httpFetch = global.fetch;
  let generation = 0;
  const rows = new Map();
  global.fetch = async (input, options) => {
    const req = new Request(input, options);
    const url = new URL(req.url);
    if (url.hostname === "scraper.example.test") {
      assert.equal(req.headers.get("x-scraper-secret"), "fixture-scraper");
      generation++;
      return Response.json({
        by_platform: { devpost: 1, unstop: 0 }, complete_platforms: [],
        hackathons: [{ name: "Edition " + generation, platform: "DevPost", source_url: "https://demo.devpost.com/" }],
      });
    }
    assert.equal(url.hostname, "db.example.test");
    if (req.method === "GET" && url.pathname.endsWith("/public_hackathons")) return Response.json([...rows.values()]);
    assert.equal(req.method, "POST", "An incomplete provider inventory must not trigger stale closure");
    assert.equal(url.searchParams.get("on_conflict"), "source_url");
    for (const row of await req.json()) rows.set(row.source_url, row);
    return new Response(null, { status: 201 });
  };
  const server = require("../dist/index.js").default.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    for (let i = 0; i < 2; i++) {
      const response = await httpFetch("http://127.0.0.1:" + server.address().port + "/api/cron/scrape-hackathons", {
        headers: { Authorization: "Bearer fixture-cron" },
      });
      assert.equal(response.status, 503);
      const { result } = await response.json();
      assert.equal(result.upserted, 1);
      assert.equal(result.cleanup.status, "skipped");
    }
    assert.equal(rows.size, 1);
    assert.equal(rows.get("https://demo.devpost.com/").name, "Edition 2");
  } finally {
    global.fetch = httpFetch;
    await new Promise(resolve => server.close(resolve));
  }
});
