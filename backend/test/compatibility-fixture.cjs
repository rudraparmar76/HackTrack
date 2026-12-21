const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const migration = (name) =>
  readFileSync(resolve(__dirname, "../supabase/migrations/" + name + ".sql"), "utf8");
async function compatibilityFixture(db, query, space, owner, member) {
  const candidate = "abc10000-0000-4000-b000-000000000001";
  const source = "abc10000-0000-4000-b000-000000000002";
  const user = (id) => (id === "fixture" ? owner : id === "member" ? member : candidate);
  await db.exec(
    "create schema hacktrack_private; create function auth.uid() returns uuid language sql as $$select null::uuid$$; alter table auth.users add column raw_user_meta_data jsonb,add column email text,add column email_confirmed_at timestamptz default now(); alter table hackathons add column name text default 'Team Jam',add column url text default 'https://example.org/jam',add column team_size_max int default 4;alter table team_members add column email text;create table team_invites(id uuid primary key default gen_random_uuid(),hackathon_id uuid,email text,name text,role text,status text,expires_at timestamptz,created_at timestamptz default now());create table email_deliveries(delivery_key text primary key);",
  );
  await db.exec(
    migration("001_hacktrack").match(/create table if not exists public\.lft_posts \([\s\S]*?\);/)[0],
  );
  await db.exec(migration("006_teammate_invites"));
  await db.exec(migration("014_teammate_compatibility"));
  await db.exec(migration("014_teammate_compatibility"));
  await query(
    "insert into auth.users(id,email,raw_user_meta_data) values ($1,'private@example.test',$2)",
    candidate,
    JSON.stringify({ name: "Sam" }),
  );
  await query("update auth.users set email='owner@example.test' where id=$1", owner);
  await query("insert into hackathons(id,user_id,status) values($1,$2,'building')", source, candidate);
  const settings = {
    needs: ["Figma"],
    days: [0, 1, 2, 3, 4, 5, 6],
    start: 0,
    end: 1425,
    offset: 330,
    goal: "ship",
    style: "pair",
    history: false,
  };
  const [post] = await query(
    "insert into lft_posts(hackathon_id,user_id,skills,looking_for,message,compatibility) values ($1,$2,'{React,TypeScript}','{Designer}','Building an accessible map.',$3) returning id",
    source,
    candidate,
    JSON.stringify(settings),
  );
  await query(
    "insert into lft_posts(hackathon_id,user_id,skills,looking_for,message) values ($1,$2,'{Figma}','{Frontend Dev}','Looking for a developer')",
    space,
    owner,
  );
  const sent = [];
  return {
    candidate,
    source,
    post: post.id,
    settings,
    sent,
    async route(req, url) {
      const path = url.pathname;
      const data = req.method === "GET" ? {} : await req.json();
      if (url.hostname === "api.resend.com") {
        sent.push(data);
        return Response.json({ id: "accepted" });
      }
      if (path.endsWith("/teammate_posts")) {
        const rows = await query(
          "select * from teammate_posts($1,$2,$3)",
          space,
          user(data.viewer),
          data.target_post || null,
        );
        return Response.json(data.target_post ? rows[0] || null : rows);
      }
      if (path.endsWith("/compatibility_pool")) {
        const [row] = await query("select compatibility_pool($1,$2) as result", space, user(data.viewer));
        return Response.json(row.result);
      }
      if (path.endsWith("/lft_posts") && req.method === "PATCH") {
        const params = url.searchParams;
        if (params.get("hackathon_id") !== "eq.demo" || params.get("is_active") !== "eq.true")
          throw Error("Missing settings scope");
        const [row] = await query(
          "update lft_posts set compatibility=$1 where hackathon_id=$2 and user_id=$3 and is_active returning id",
          data.compatibility ? JSON.stringify(data.compatibility) : null,
          space,
          user(params.get("user_id").slice(3)),
        );
        return Response.json(row || null);
      }
      if (path.endsWith("/consume_request_budget")) return Response.json(true);
      if (path.endsWith("/team_invites")) {
        if (req.method === "GET") return Response.json([]);
        const [row] = await query(
          "insert into team_invites(hackathon_id,email,name,role,status,expires_at,via_post) values($1,$2,$3,$4,$5,$6,$7) returning id",
          space,
          data.email,
          data.name,
          data.role,
          data.status,
          data.expires_at,
          data.via_post,
        );
        return Response.json({ ...data, ...row });
      }
      if (path.endsWith("/email_deliveries")) {
        if (req.method === "POST") await query("insert into email_deliveries values($1)", data.delivery_key);
        return Response.json([]);
      }
      throw Error("Unexpected test request");
    },
  };
}
module.exports = { compatibilityFixture };
