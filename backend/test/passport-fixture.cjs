const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
async function passportFixture(db, query, workspace) {
  const author = "eabc0000-0000-4000-8000-000000000001";
  const member = "eabc0000-0000-4000-8000-000000000002";
  await db.exec(
    "alter table hackathons add column user_id uuid,add column status text,add column private_note text default 'PRIVATE NOTE'; create table team_members(hackathon_id uuid,member_user_id uuid);create table profiles(id uuid,username text,is_public boolean);",
  );
  await query("update hackathons set user_id=$1,status='submitted'", author);
  await query("insert into team_members values($1,$2)", workspace, member);
  await query("insert into profiles values($1,'test',true)", author);
  const sql = readFileSync(resolve(__dirname, "../supabase/migrations/013_passport.sql"), "utf8");
  await db.exec(sql);
  await db.exec(sql);
  const github = { bio: "", merged: true, fail: false };
  return {
    author,
    member,
    github,
    async route(req, url) {
      if (url.hostname === "api.github.com") {
        if (github.fail) return new Response(null, { status: 429 });
        if (url.pathname === "/repos/team/city/pulls/24")
          return Response.json({
            number: 24,
            html_url: "https://github.com/team/city/pull/24",
            merged: github.merged,
            merged_at: "2025-01-01",
            user: { login: "octoteam", id: 45 },
          });
        if (url.pathname === "/users/octoteam") return Response.json({ id: 45, bio: github.bio });
        throw Error("unexpected GitHub URL");
      }
      if (url.pathname.endsWith("/passport_action")) {
        const { space_id, actor, op, expected, body, evidence, target, on_profile } = await req.json();
        if (space_id !== "demo") throw Error("Wrong workspace");
        const [r] = await query(
          "select passport_action($1,$2,$3,$4,$5,$6,$7,$8) as result",
          workspace,
          actor === "fixture" ? author : actor === "member" ? member : null,
          op,
          expected,
          body ? JSON.stringify(body) : null,
          evidence ? JSON.stringify(evidence) : null,
          target,
          on_profile,
        );
        return Response.json(r.result);
      }
      if (url.pathname.endsWith("/passport_public")) {
        const cols = url.searchParams.get("select");
        if (cols === "story,proof,endorsements,published_at") {
          return Response.json(
            (
              await query(
                "select story,proof,endorsements,published_at from passport_public where share=$1",
                url.searchParams.get("share").slice(3),
              )
            )[0] || null,
          );
        }
        if (cols === "share,story" && url.searchParams.get("listed") === "eq.true")
          return Response.json(
            await query(
              "select share,story from passport_public where author=$1 and listed",
              url.searchParams.get("author").slice(3),
            ),
          );
      }
      throw Error("Unexpected passport fixture request");
    },
  };
}
module.exports = { passportFixture };
