const { test } = require("node:test");
const assert = require("node:assert/strict");
const { PGlite } = require("@electric-sql/pglite");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { directListings, publicLink, validDate, current } = require("../dist/feeds.js");
const { indexedListings, tagChanges, deadline } = require("../dist/search.js");
const now = new Date("2026-12-17T00:00:00Z");

test("direct feeds reject unsafe links, deduplicate, exclude conferences and tolerate missing sources", async t => {
  const event = { name: "Winter", websiteUrl: "https://hack.example.org/?utm_source=feed", startsAt: "2027-01-01" };
  const payload = { props: { upcomingEvents: [event, { ...event, websiteUrl: "javascript:alert(1)" }] } };
  const eth = ["$", "component", null, { events: [
    { type: "hackathon", name: "Build", slug: "build", startTime: "2027-02-01", status: "future" },
    { type: "summit", name: "Talk", slug: "talk", startTime: "2027-02-01", status: "future" },
  ] }];
  t.mock.method(global, "fetch", async (url, opts) => {
    assert.equal(opts.redirect, "error");
    switch (new URL(url).hostname) {
      case "www.mlh.com": return new Response('<script data-page="app" type="application/json">' + JSON.stringify(payload) + '</script>');
      case "ethglobal.com": return new Response("<script>self.__next_f.push(" + JSON.stringify([1, "19:" + JSON.stringify(eth)]) + ")</script>");
      case "hackathons.hackclub.com": return Response.json([
        { name: "Old", website: "https://old.org", start: "2024-01-01" },
        { name: "New", website: "https://new.org", start: "2027-02-01" },
      ]);
      default: return new Response("", { status: 503 });
    }
  });
  const data = await directListings(now);
  assert.deepEqual(data.failures, ["Hack2Skill"]);
  assert.deepEqual(data.listings.map(x => x.name).sort(), ["Build","New","Winter"]);
  assert.equal(data.listings[0].source_url, "https://hack.example.org/");
  for (const url of ["http://host.org", "https://127.0.0.1/", "https://me:secret@host.org", "https://host.local/"]) {
    assert.equal(publicLink(url), undefined);
  }
  assert.equal(validDate("2026-02-29"), undefined);
  assert.equal(current({ ...data.listings[0], registration_deadline: "2026-12-15" }, now), false);
});

test("free integrations default off, require a DB reservation and stay inside batch limits", async t => {
  for (const key of ["FIRECRAWL_API_KEY","TINYFISH_API_KEY","DISCOVERY_GROQ_FREE_ONLY","FIRECRAWL_FREE_ONLY","TINYFISH_FREE_ONLY"]) delete process.env[key];
  const db = { rpc: async () => ({ data: false }) };
  let credits = 0;
  let searches = 0;
  const hit = { title: "Design Hackathon", url: "https://dorahacks.io/hackathon/design/detail?utm_medium=web",
    snippet: "Registration deadline: January 8, 2027" };
  t.mock.method(global, "fetch", async (url, opts) => {
    const host = new URL(url).hostname;
    if (url.endsWith("/credit-usage")) return Response.json({ success: true, data: { remainingCredits: credits, planCredits: 1000 } });
    if (host === "api.fetch.tinyfish.ai") {
      const { urls } = JSON.parse(opts.body);
      assert.deepEqual(urls, ["https://dorahacks.io/hackathon/conf/detail"]);
      return Response.json({ results: [
        { url: urls[0], final_url: "https://example.org", text: "Register by 2027-03-01" },
        { url: "https://untrusted.org/", final_url: "https://untrusted.org/", text: "Register by 2027-04-01" },
      ] });
    }
    searches++;
    if (host === "api.firecrawl.dev") {
      const body = JSON.parse(opts.body);
      assert.equal(body.limit, 10);
      assert.equal(body.scrapeOptions, undefined);
      return Response.json({ success: true, data: { web: [] } });
    }
    assert.equal(host,"api.search.tinyfish.ai");
    assert.ok(new URL(url).searchParams.get("include_domains"));
    return Response.json({ results: [
      hit, hit, { ...hit, url: "https://dorahacks.io.evil.org/hackathon/demo" },
      { ...hit, url: "https://dorahacks.io/hackathon/past", snippet:"Apply by December 10, 2026" },
      { ...hit, url: "https://dorahacks.io/hackathon/conf", snippet:"Published: 2027-02-11" },
    ] });
  });
  assert.equal((await indexedListings("tinyfish", db, now)).state, "disabled");
  process.env.TINYFISH_API_KEY = process.env.FIRECRAWL_API_KEY = "unit-test";
  assert.equal((await indexedListings("firecrawl", db, now)).state, "disabled");
  process.env.FIRECRAWL_FREE_ONLY = process.env.TINYFISH_FREE_ONLY = "true";
  assert.equal((await indexedListings("firecrawl", db, now)).state, "already_reserved");
  db.rpc = async () => ({ data: true });
  assert.equal((await indexedListings("firecrawl", db, now)).state, "credit_guard");
  assert.equal(searches, 0);
  credits = 1000;
  assert.equal((await indexedListings("firecrawl", db, now)).requests, 2);
  const tiny = await indexedListings("tinyfish", db, now);
  assert.equal(searches, 9);
  assert.equal(tiny.pages_requested, 1);
  assert.equal(tiny.pages_unavailable, 1);
  assert.equal(tiny.skipped.missing_deadline, 1);
  assert.equal(tiny.skipped.expired, 1);
  assert.equal(tiny.listings.length, 1);
  assert.equal(tiny.listings[0].registration_deadline, "2027-01-08");
  process.env.DISCOVERY_GROQ_FREE_ONLY = "true";
  process.env.GROQ_API_KEY = "unit-test";
  const cached = { ...tiny.listings[0], tags:["Design"] };
  assert.equal(await tagChanges({ from: () => ({ select: () => ({ in: async () => ({ data: [cached] }) }) }) }, tiny.listings), 0);
  assert.deepEqual(tiny.listings[0].tags, ["Design"]);
});

test("hybrid migration is repeatable, locks quotas to service role and closes expired public events only", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema hacktrack_private; create schema cron; create schema net; create schema vault;
      create table vault.decrypted_secrets(name text, decrypted_secret text);
      create function net.http_post(url text, headers jsonb, timeout_milliseconds integer)
        returns bigint language sql as $$select 1::bigint$$;
      create table cron.jobs(name text primary key, expression text);
      create function cron.schedule(n text,e text,c text) returns void language sql as $$
        insert into cron.jobs values(n,e) on conflict(name) do update set expression=e
      $$;
      create table public_hackathons(is_public boolean,status text,platform text,registration_deadline date,start_date date,end_date date);
      insert into public_hackathons values (true,'open','MLH',null,current_date-2,null),
        (true,'open','Hack2Skill',current_date,null,null),(false,'open','MLH',current_date-3,null,null);
    `);
    const migration = readFileSync(resolve(__dirname, "../supabase/migrations/003_hybrid_discovery.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    const scalar = async sql => Object.values((await db.query(sql)).rows[0])[0];
    assert.equal(await scalar("select count(*) from cron.jobs"), 5);
    assert.equal(await scalar("select hacktrack_private.close_expired_events()"),1);
    assert.equal(await scalar("select hacktrack_private.close_expired_events()"),0);
    assert.equal(await scalar("select has_function_privilege('authenticated','public.claim_discovery_interval(text)','execute')"),false);
    await db.exec(`
      alter table public_hackathons add id serial, add name text, add banner_url text,
        add description text, add submission_deadline date, add prize_pool text,
        add tags text[], add source_url text, add scraped_at timestamptz;
      insert into public_hackathons (name,platform,is_public,status,start_date,end_date,registration_deadline)
      values ('Demo','MLH',true,'open',current_date+4,current_date+5,null),
             ('Demo','Devfolio',true,'open',current_date+4,current_date+5,current_date+3),
             ('Demo','MLH',true,'open',current_date+8,current_date+9,null),
             ('Demo','Unstop',false,'open',current_date+8,current_date+9,current_date+7);
    `);
    const view = readFileSync(resolve(__dirname, "../supabase/migrations/004_directory.sql"), "utf8");
    await db.exec(view);
    assert.equal(await scalar("select count(*) from discovery_directory where name='Demo'"), 2);
    assert.equal(await scalar("select count(*) from discovery_directory where name='Demo' and platform='Devfolio'"), 1);
    assert.equal(await scalar("select has_table_privilege('anon','public.discovery_directory','select')"), false);
    const manual = readFileSync(resolve(__dirname, "../supabase/migrations/005_manual_discovery.sql"), "utf8");
    await db.exec(manual);
    assert.equal(await scalar("select has_function_privilege('anon','public.claim_manual_tinyfish()','execute')"), false);
    await db.exec("set role service_role");
    assert.equal(await scalar("select claim_discovery_interval('firecrawl')"),true);
    assert.equal(await scalar("select claim_discovery_interval('firecrawl')"),false);
    assert.equal(await scalar("select claim_discovery_interval('tinyfish')"),true);
    const morning = await scalar("select extract(hour from now() at time zone 'UTC') < 12");
    assert.equal(await scalar("select claim_manual_tinyfish()"),morning);
    assert.equal(await scalar("select claim_manual_tinyfish()"),false);
    assert.equal(await scalar("select claim_discovery_interval('tinyfish')"),false);
    assert.equal(await scalar("select claim_discovery_interval('unknown')"),false);
  } finally { await db.close(); }
});

test("dates must be explicit, possible and unambiguous", () => {
  for (const text of ["Registration ends on 8th January, 2027", "Last date to register: 08-Jan-2027",
    "**Application deadline** | Jan 8th, 2027", "Applications close on 2027-01-08"]) {
    assert.equal(deadline(text), "2027-01-08");
  }
  for (const text of ["Register by Feb 29, 2027", "Apply by Janfoo 8, 2027",
    "Published 2027-01-08", "Register by Jan 8", "Applications open Jan 8, 2027",
    "Register by 2027-01-08. Apply by 2027-01-09."]) assert.equal(deadline(text), undefined);
});

test("TinyFetch shares a seven-URL cap across approved sites and uses only matching pages", async t => {
  process.env.TINYFISH_API_KEY = "unit-test";
  process.env.TINYFISH_FREE_ONLY = "true";
  delete process.env.DISCOVERY_GROQ_FREE_ONLY;
  const db = { rpc: async () => ({ data: true }) };
  let batches = 0;
  t.mock.method(global, "fetch", async (url, opts) => {
    if (new URL(url).hostname === "api.search.tinyfish.ai") {
      if (new URL(url).searchParams.get("include_domains") !== "hackerearth.com") return Response.json({ results: [] });
      return Response.json({ results: ["spring", "summer", "fall", "winter", "one", "two", "three", "four"].map(name => ({
        title: name + " Hackathon", snippet: "Applications welcome",
        url: "https://www.hackerearth.com/challenges/hackathon/" + name + "/?tracking=ref",
      })) });
    }
    assert.equal(url, "https://api.fetch.tinyfish.ai");
    batches++;
    const { urls } = JSON.parse(opts.body);
    assert.equal(urls.length, 7);
    assert.equal(urls[0], "https://www.hackerearth.com/challenges/hackathon/spring/");
    return Response.json({ results: [{ url: urls[0], final_url: urls[0], text: "Registration deadline: 25th March 2027" }] });
  });
  const result = await indexedListings("tinyfish", db, now);
  assert.equal(batches, 1);
  assert.equal(result.requests, 7);
  assert.equal(result.pages_requested, 7);
  assert.equal(result.listings.length, 1);
  assert.equal(result.listings[0].registration_deadline, "2027-03-25");
  assert.equal(result.skipped.missing_deadline, 7);
});

test("manual discovery keeps the seven-search cap, exact university hosts and source counts", async t => {
  process.env.TINYFISH_API_KEY = "unit-test";
  process.env.TINYFISH_FREE_ONLY = "true";
  const db = { rpc: async name => { assert.equal(name,"claim_manual_tinyfish"); return { data:true }; } };
  t.mock.method(global, "fetch", async url => {
    const domain = new URL(url).searchParams.get("include_domains");
    const event = { title: "Autumn Hackathon", snippet: "Apply by 10 January 2027" };
    if (domain === "internshala.com") return Response.json({ results: [
      { ...event, url: "https://internshala.com/competitions/autumn-hack/" },
      { ...event, url: "https://internshala.com/blog/recap" },
      { ...event, url: "https://www.internshala.com/competitions/autumn-hack?tag=test" },
    ] });
    if (domain === "hackthebox.com" || domain === "hackathon.com") return Response.json({ results: [{ ...event, url: "https://" + domain + "/" }] });
    if (domain.includes("hackmit.org")) return Response.json({ results: [
      { ...event, url: "https://hackprinceton.com/" }, { ...event, url:"https://wrong.hackmit.org/" },
    ] });
    return Response.json({ results: [] });
  });
  const report = await indexedListings("tinyfish", db, now, true);
  assert.equal(report.requests,7);
  assert.equal(report.skipped.invalid_event,4);
  assert.equal(report.skipped.duplicate,1);
  assert.equal(report.found.Independent.hits,2);
  assert.equal(report.listings.length,2);
  assert.deepEqual(report.found.Internshala,{ hits:3, valid_links:2, accepted:1 });
  assert.equal(report.found.University.accepted,1);
});
