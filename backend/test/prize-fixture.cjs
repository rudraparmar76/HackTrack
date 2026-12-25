// Isolated Supabase REST fixture. Exercise the real app and the actual SQL
// function against an ephemeral Postgres database without production access.
const { PGlite } = require("@electric-sql/pglite");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { once } = require("node:events");

async function startFixture(withRadar = false,withMatching = false,withRoom = false) {
  const db = new PGlite();
  const id = "10000000-0000-4000-8000-000000000001";
  const query = async (sql, ...args) => (await db.query(sql, args)).rows;
  await db.exec(
    "create role anon; create role authenticated; create role service_role bypassrls; create table hackathons(id uuid primary key); create table checklist_items(id uuid primary key default gen_random_uuid(),hackathon_id uuid,label text,checked boolean,order_index integer)",
  );
  await query("insert into hackathons values($1)", id);
  await query(
    "insert into checklist_items(hackathon_id,label,checked,order_index) values($1,'Team-owned task',true,3)",
    id,
  );
  const sql = readFileSync(resolve(__dirname, "../supabase/migrations/010_prize_matcher.sql"), "utf8");
  await db.exec(sql);
  await db.exec(sql);
  const manual = "## Best use of Gemini\nMust use Gemini API.\nSubmit a separate sponsor form.";
  const event = { id: "demo", user_id: "fixture", url: null, description: manual, name: "Sample 2027", start_date: "2027-03-01" };
  const original = global.fetch;
  const radar = withRadar ? await require("./radar-fixture.cjs").radarFixture(db,query) : null;
  const passport = radar ? await require("./passport-fixture.cjs").passportFixture(db,query,id) : null;
  const matching = withMatching ? await require("./compatibility-fixture.cjs").compatibilityFixture(db,query,id,radar.a,radar.b) : null;
  const room = withRoom === true ? await require("./war-room-fixture.cjs").roomFixture(db,query,id,radar) : null;
  if (withRoom) {
    const migration = readFileSync(resolve(__dirname,"../supabase/migrations/016_project_brief.sql"),"utf8");
    await db.exec(migration);
    await db.exec(migration);
  }
  let browserRoom;
  if (matching) process.env.RESEND_API_KEY = "fixture";
  if (radar) process.env.CRON_SECRET = "test-job";
  Object.assign(process.env, {
    SUPABASE_URL: "https://db.example.test",
    SUPABASE_SERVICE_ROLE_KEY: "fixture",
    VERCEL_ENV: "test",
    GROQ_API_KEY: "fixture",
  });
  let allowed = true;
  const copilot = { success:false, body:null };
  let voiceAttempts = 0;
  global.fetch = async (input, options) => {
    const req = new Request(input, options),
      url = new URL(req.url);
    if (withRoom && url.hostname === "db.example.test" && /\/(war_room_snapshot|save_war_room)$/.test(url.pathname)) {
      // Seed the active-event scenario after the browser finishes the submitted Passport scenario.
      browserRoom ??= room || require("./war-room-fixture.cjs").roomFixture(db,query,id,radar);
      return (await browserRoom).route(req,url);
    }
    if (passport && (url.hostname === "api.github.com" || (url.hostname === "db.example.test" && /\/passport_(action|public)$/.test(url.pathname)))) return passport.route(req,url);
    if (matching && (url.hostname === "api.resend.com" || (url.hostname === "db.example.test" && /\/(teammate_posts|compatibility_pool|lft_posts|consume_request_budget|team_invites|email_deliveries)$/.test(url.pathname)))) return matching.route(req,url);
    if (url.hostname === "api.groq.com" && url.pathname.endsWith("/audio/transcriptions") && ++voiceAttempts > 1)
      return Response.json({text:"Students can tap a building to preview the path."});
    if (url.hostname === "api.groq.com" && copilot.success && url.pathname.endsWith("/chat/completions")) {
      copilot.body=await req.json();
      return Response.json({choices:[{finish_reason:"stop",message:{role:"assistant",content:JSON.stringify({relevant:true,summary:"Review submission readiness.",steps:["Open Checklist and rerun Guardian."]})}}]});
    }
    if (url.hostname === "api.groq.com") return Response.json({error:{message:"quota",type:"rate_limit_error"}},{status:429});
    if (url.hostname !== "db.example.test") throw Error("Non-fixture hostname");
    const path = url.pathname;
    if (withRoom && path.endsWith("/event_alerts")) {
      const {workspace,actor,preference}=await req.json();
      const [row]=await query("select event_alerts($1,$2,$3) as data",workspace==="demo"?id:null,
        actor==="fixture"?radar.a:actor==="member"?radar.b:null,preference);
      return Response.json(row.data);
    }
    if (withRoom && path.endsWith("/project_brief_action")) {
      const {workspace,actor,operation,expected,payload}=await req.json();
      const [row]=await query("select project_brief_action($1,$2,$3,$4,$5) as data",
        workspace==="demo"?id:null,actor==="fixture"?radar.a:actor==="member"?radar.b:null,operation,expected,JSON.stringify(payload));
      return Response.json(row.data);
    }
    const user = req.headers.get("authorization")?.slice(7);
    if (path === "/auth/v1/user") return Response.json({ id: user, email: "owner@example.test", email_confirmed_at:"2026-01-01" });
    if (path.endsWith("/profiles") && url.searchParams.get("id") === "eq.fixture") {
      return Response.json({id: "fixture", display_name: "Test Builder", username: "builder",
        is_public: false, created_at: "2026-01-01", bio: "Building tools for students."});
    }
    if (passport && path.endsWith("/profiles") && url.searchParams.get("is_public") === "eq.true") {
      const [profile] = await query("select id, username, is_public from profiles where username=$1 and is_public",url.searchParams.get("username").slice(3));
      return Response.json(profile || null);
    }
    if (passport && path.endsWith("/hackathons") && url.searchParams.get("is_public") === "eq.true") return Response.json([]);
    if (path.endsWith("/hackathons"))
      return Response.json(req.headers.get("accept")?.includes("object") ? event : [event]);
    if (path.endsWith("/public_hackathons") && url.searchParams.get("name") === "ilike.%sample%") {
      if (url.searchParams.get("is_public") !== "eq.true" || !url.searchParams.get("end_date")?.startsWith("lt."))
        throw Error("Public past editions only");
      const old = {
        name:"Sample 2025", source_url:"https://example.org/sample-2025", end_date:"2025-02-23",
        description:"Winner: City Compass | https://example.org/compass | Built with: React, Flask\nProject: Trail Map | https://example.org/trail | Stack: React\nJudging criteria: Practical impact, Accessibility",
      };
      return Response.json([old, {...old,source_url:old.source_url+"?ref=repeat"}]);
    }
    if (path.endsWith("/team_members"))
      return Response.json(url.searchParams.get("member_user_id") === "eq.member" ? [{ id: "member" }] : []);
    if (path.endsWith("/guardian_budget")) return Response.json(allowed);
    if (path.endsWith("/checklist_items"))
      return Response.json(await query("select * from checklist_items order by order_index"));
    if (path.endsWith("/prize_reports")) {
      if (req.method === "GET")
        return Response.json(
          await query("select report,version from prize_reports where hackathon_id=$1", id),
        );
      const row = await req.json();
      const data =
        req.method === "POST"
          ? await query(
              "insert into prize_reports(hackathon_id,report,version) values($1,$2,$3) returning version",
              id,
              JSON.stringify(row.report),
              row.version,
            )
          : await query(
              "update prize_reports set report=$2,version=$3 where hackathon_id=$1 and version=$4 returning version",
              id,
              JSON.stringify(row.report),
              row.version,
              url.searchParams.get("version").slice(3),
            );
      return Response.json(data);
    }
    if (path.endsWith("/add_prize_tasks")) {
      const { expected, prize_id, workspace } = await req.json();
      if (workspace !== "demo") throw Error("Wrong workspace");
      const [row] = await query("select add_prize_tasks($1,$2,$3) as n", id, expected, prize_id);
      return Response.json(row.n);
    }
    if (radar) return radar.route(path,req,url);
    throw Error("Unknown test route");
  };
  const app = require("../dist/index").default;
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  return {
    db,
    radar,
    passport,
    matching,
    room,
    query,
    original,
    origin,
    id,
    manual,
    event,
    budget: (value) => (allowed = value),
    copilot,
    close: async () => {
      global.fetch = original;
      server.close();
      await db.close();
    },
  };
}
module.exports = { startFixture };
if (require.main === module) startFixture(true,true,"lazy").then((f) => console.log(f.origin));
