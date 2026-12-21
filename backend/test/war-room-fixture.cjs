const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const migration = (name) =>
  readFileSync(resolve(__dirname, "../supabase/migrations/" + name + ".sql"), "utf8");
async function roomFixture(db, query, space, users) {
  await db.exec(
    "alter table hackathons add column description text,add column team_size_min int,add column submission_deadline date;alter table team_members add column id uuid primary key default gen_random_uuid(),add column role text default 'DevOps',add column name text default 'Sam';",
  );
  await db.exec(
    migration("001_hacktrack").match(/create table if not exists public\.tasks \([\s\S]*?\);/)[0],
  );
  await db.exec(migration("007_guardian"));
  await db.exec(migration("015_war_room"));
  await db.exec(migration("015_war_room"));
  await query(
    "update hackathons set url=null,status='building',submission_deadline=current_date where id=$1",
    space,
  );
  await query(
    "insert into tasks(hackathon_id,title,status,priority) values($1,'Package source code','building','urgent'),($1,'Polish icons','design','low'),($1,'Prepare slides','submitted','high')",
    space,
  );
  const [{ id }] = await query("select id from team_members where hackathon_id=$1", space);
  const { extractRules } = require("../dist/guardian");
  const { rulesVersion } = require("../dist/guardian-api");
  const rules = "Submission requirements:\nSubmit a live deployment link.\nInclude a demo video.";
  const extracted = extractRules(rules, "", "manual");
  const report = {
    version: rulesVersion(extracted),
    checked: new Date().toISOString(),
    findings: [
      {
        title: "Live deployment",
        state: "blocker",
        message: "The link requires sign-in or is unavailable to visitors.",
      },
      { title: "Organizer rules", state: "review", message: "Verify the rules manually." },
    ],
  };
  await query(
    "insert into guardian_work values($1,$2,$3)",
    space,
    JSON.stringify({ rules, deployment: "https://private.example.org/secret" }),
    JSON.stringify(report),
  );
  return {
    report,
    extracted,
    member: id,
    async route(req, url) {
      const { workspace, actor, expected, plan } = await req.json();
      const user = actor === "fixture" ? users.a : actor === "member" ? users.b : null;
      if (workspace !== "demo" || !user) return Response.json(null);
      const [row] = url.pathname.endsWith("save_war_room")
        ? await query(
            "select save_war_room($1,$2,$3,$4) as data",
            space,
            user,
            expected,
            JSON.stringify(plan),
          )
        : await query("select war_room_snapshot($1,$2) as data", space, user);
      return Response.json(row.data);
    },
  };
}
module.exports = { roomFixture };
