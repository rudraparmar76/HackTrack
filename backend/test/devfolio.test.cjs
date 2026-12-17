const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");

test("pasted Devfolio overviews fall back to the exact public event when rendering fails", async () => {
  Object.assign(process.env, {
    SUPABASE_URL: "https://db.example.test", SUPABASE_SERVICE_ROLE_KEY: "fixture",
    SCRAPER_URL: "https://scraper.example.test", SCRAPER_SECRET: "fixture",
  });
  const httpFetch = global.fetch;
  let live = false;
  let lookups = 0;
  global.fetch = async (input, options) => {
    const url = new URL(new Request(input, options).url);
    if (url.pathname === "/auth/v1/user") return Response.json({ id: "owner" });
    if (url.pathname.endsWith("/rpc/consume_request_budget")) return Response.json(true);
    if (url.pathname === "/scrape") return live
      ? Response.json({ scrape_success: true, description: "Live details", team_size: { min: 2 } })
      : Response.json({}, { status: 502 });
    assert.equal(url.pathname, "/rest/v1/public_hackathons");
    assert.equal(url.searchParams.get("is_public"), "eq.true");
    assert.equal(url.searchParams.get("status"), "eq.open");
    assert.equal(url.searchParams.get("source_url"), "eq.https://demo.devfolio.co/");
    lookups++;
    return Response.json([{ platform: "Devfolio", description: "Organizer overview" }]);
  };
  const server = require("../dist/index.js").default.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const endpoint = "http://127.0.0.1:" + server.address().port + "/api/scrape";
    const run = path => httpFetch(endpoint, {
      method: "POST", headers: { Authorization: "Bearer fixture", "Content-Type": "application/json" },
      body: JSON.stringify({ url: "https://demo.devfolio.co/" + path }),
    });
    for (const path of ["", "overview/?ref=example"]) {
      assert.deepEqual(await (await run(path)).json(),
        { platform: "Devfolio", description: "Organizer overview", scrape_success: true });
    }
    assert.equal((await run("projects/different")).status, 502);
    live = true;
    assert.equal((await (await run("overview")).json()).team_size.min, 2);
    assert.equal(lookups, 2);
  } finally {
    global.fetch = httpFetch;
    await new Promise(resolve => server.close(resolve));
  }
});
