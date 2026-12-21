// Use the real views and delivery function. Only Supabase's HTTP transport is replaced.
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
async function radarFixture(db, query) {
  const a = "eabc0000-0000-4000-8000-000000000001";
  const b = "eabc0000-0000-4000-8000-000000000002";
  const owner = (user) => (user === "fixture" ? a : user === "other" ? b : user);
  await db.exec(
    "create schema auth; create table auth.users(id uuid primary key);create table notifications(user_id uuid references auth.users,message text,read boolean);create table public_hackathons(id uuid primary key default gen_random_uuid(),name text,platform text default 'Test',source_url text,description text,tags text[],start_date timestamptz,end_date timestamptz,registration_deadline timestamptz,submission_deadline timestamptz,prize_pool text,banner_url text,status text default 'open',is_public boolean default true,scraped_at timestamptz default now());",
  );
  await query("insert into auth.users values ($1),($2)", a, b);
  const migrate = (file) =>
    db.exec(readFileSync(resolve(__dirname, "../supabase/migrations/" + file + ".sql"), "utf8"));
  await migrate("004_directory");
  await migrate("011_opportunity_radar");
  await migrate("011_opportunity_radar");
  const details = "Free registration. Online hackathon. Open to all students. Team size: 2-4. ";
  const insert = (name, text) =>
    query(
      "insert into public_hackathons(name,source_url,description,start_date) values($1,$2,$3,'2090-01-20')",
      name,
      "https://example.org/" + name,
      details + text,
    );
  await insert("CloudCamp", "Travel reimbursement is available.");
  await insert("MysteryCamp", "Travel policy pending.");
  await insert("SkipCamp", "No travel reimbursement.");
  return {
    a,
    b,
    insert,
    async route(path, req, url) {
      if (path.endsWith("/radar_directory")) {
        const first = Number(url.searchParams.get("offset") || 0);
        return Response.json(
          await query("select * from radar_directory order by id limit 200 offset $1", first),
        );
      }
      if (path.endsWith("/opportunity_radars")) {
        const id = url.searchParams.get("user_id")?.slice(3);
        if (!id)
          return Response.json(
            await query(
              "select * from opportunity_radars where checked_at <= $1",
              url.searchParams.get("checked_at").slice(4),
            ),
          );
        if (req.method === "DELETE")
          return Response.json(
            await query(
              "delete from opportunity_radars where user_id=$1 and version=$2 returning version",
              owner(id),
              url.searchParams.get("version").slice(3),
            ),
          );
        return Response.json(
          await query(
            "select filters,checked_at,version from opportunity_radars where user_id=$1",
            owner(id),
          ),
        );
      }
      if (path.endsWith("/apply_radar")) {
        const { owner_id, expected, settings, hits } = await req.json();
        const [row] = await query(
          "select apply_radar($1,$2,$3,$4) as result",
          owner(owner_id),
          expected,
          settings ? JSON.stringify(settings) : null,
          JSON.stringify(hits),
        );
        return Response.json(row.result);
      }
      throw Error("Unknown fixture route");
    },
  };
}
module.exports = { radarFixture };
