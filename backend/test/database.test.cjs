const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { PGlite } = require("@electric-sql/pglite");

test("migration supports repeat installs, private workspaces and atomic reminder completion", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth;
      create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb, email_confirmed_at timestamptz default now());
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as
        $$ select jsonb_build_object('email',current_setting('test.email',true)) $$;
      grant usage on schema auth to authenticated;
    `);
    const migration = readFileSync(resolve(__dirname, "../supabase/migrations/001_hacktrack.sql"), "utf8");
    await db.exec(migration);
    await db.exec("alter table profiles drop column updated_at");
    await db.exec(`
      create function public.legacy_profile() returns trigger language plpgsql as $$
      begin
        insert into public.profiles(id,email,username,is_public)
        values(new.id,new.email,split_part(new.email,'@',1),true);
        return new;
      end $$;
      create trigger on_auth_user_created after insert on auth.users
        for each row execute function public.legacy_profile();
    `);
    await db.exec(migration);
    const users = ["owner", "member", "visitor"];
    const ids = {};
    for (const name of users) {
      const { rows } = await db.query("insert into auth.users values(gen_random_uuid(), $1, '{}') returning id", [name + "@example.test"]);
      ids[name] = rows[0].id;
    }
    assert.deepEqual((await db.query("select username,is_public from profiles where id=$1", [ids.owner])).rows,
      [{ username: "owner", is_public: false }]);
    const { rows: [workspace] } = await db.query("insert into hackathons(name,user_id) values('Demo',$1) returning id", [ids.owner]);
    await db.query("insert into team_members(name,email,hackathon_id) values('Member','member@example.test',$1)", [workspace.id]);
    await db.query(`insert into team_invites(hackathon_id,email,token,status,invited_by,accepted_user_id)
      values($1,'member@example.test','previous','accepted',$2,$3)`, [workspace.id, ids.owner, ids.member]);
    const security = readFileSync(resolve(__dirname, "../supabase/migrations/003_workspace_security.sql"), "utf8");
    await db.exec(security);
    await db.exec(security);
    await db.query("update auth.users set email='new@example.test' where id=$1", [ids.member]);
    assert.deepEqual((await db.query("select email from team_members")).rows, [{ email: "new@example.test" }]);
    const { rows: [reminder] } = await db.query("insert into reminders(user_id,hackathon_id,message,type,remind_at) values($1,$2,'Due','in-app',now()) returning id", [ids.owner, workspace.id]);
    for (const name of users) {
      await db.exec("set role authenticated");
      await db.query("select set_config('test.uid',$1,false), set_config('test.email',$2,false)", [ids[name], name + "@example.test"]);
      const { rows } = await db.query("select id from hackathons");
      assert.equal(rows.length, name === "visitor" ? 0 : 1);
      if (name === "owner") {
        await assert.rejects(db.query("insert into team_members(name,member_user_id,hackathon_id) values('New',$1,$2)", [ids.visitor,workspace.id]), /row-level security/);
        await assert.rejects(db.query("select accept_team_invite('test',$1)", [ids.visitor]), /permission denied/);
        const { rows: [created] } = await db.query("insert into hackathons(user_id,name) values($1,'Browser import') returning id,name", [ids.owner]);
        assert.equal(created.name, "Browser import");
        await db.query("delete from hackathons where id=$1", [created.id]);
      }
      if (name === "member") {
        await db.query("insert into tasks(hackathon_id,title) values($1,'Build')", [workspace.id]);
        await assert.rejects(db.query("update hackathons set user_id=$1", [ids.member]), /permission denied/);
      }
      if (name === "visitor") assert.deepEqual((await db.query("select title from tasks")).rows, []);
      await db.exec("reset role");
    }
    await db.exec("set role service_role");
    await db.query("select complete_due_reminder($1)", [reminder.id]);
    await db.query("select complete_due_reminder($1)", [reminder.id]);
    assert.deepEqual((await db.query("select message from notifications")).rows, [{ message: "Due" }]);
    for (let request = 1; request <= 21; request++) {
      const result = await db.query("select consume_request_budget($1,'import') as allowed", [ids.owner]);
      assert.equal(result.rows[0].allowed, request <= 20);
    }
    assert.equal((await db.query("select sent from reminders")).rows[0].sent, true);
    await db.exec("reset role");
    await db.query(`insert into team_invites(hackathon_id,email,token,invited_by,expires_at)
      values($1,'visitor@example.test','next',$2,now()+interval '1 day')`, [workspace.id,ids.owner]);
    const accept = async id => (await db.query("select accept_team_invite('next',$1) as result", [id])).rows[0].result;
    assert.equal(await accept(ids.owner), null);
    assert.equal(await accept(ids.visitor), workspace.id);
    assert.equal(await accept(ids.visitor), null);
    assert.equal((await db.query("select count(*)::int as n from team_members")).rows[0].n, 2);
    // Simulate the three Supabase extension interfaces without a clock or external network.
    await db.exec(`
      create schema vault; create schema cron; create schema net;
      create table vault.decrypted_secrets(name text primary key, decrypted_secret text);
      create table cron.jobs(name text primary key, expression text, command text);
      create view cron.job as select name as jobname, name as jobid from cron.jobs;
      create function cron.unschedule(id text) returns void language sql as $$
        delete from cron.jobs where name=id
      $$;
      insert into cron.jobs values ('scrape-hackathons-every-6-hours','0 */6 * * *','legacy');
      create function cron.schedule(n text,e text,c text) returns void language sql as $$
        insert into cron.jobs values(n,e,c) on conflict(name) do update set expression=excluded.expression
      $$;
      create function net.http_post(url text, headers jsonb, timeout_milliseconds int) returns bigint
        language sql as $$ select 1::bigint $$;
      insert into vault.decrypted_secrets values ('hacktrack_api_origin','https://api.example.test'),
        ('hacktrack_cron_secret','fixture-long-enough-for-the-test');
    `);
    const schedule = readFileSync(resolve(__dirname, "../supabase/migrations/002_schedule.sql"), "utf8")
      .replace(/^create extension .*?;$/gm, "");
    await db.exec(schedule);
    await db.exec(schedule);
    const jobs = await db.query("select command from cron.jobs");
    assert.equal(jobs.rows.length, 3);
    for (const job of jobs.rows) assert.equal(Number((await db.query(job.command)).rows[0].enqueue_job), 1);
    const teammateSql = readFileSync(resolve(__dirname, "../supabase/migrations/006_teammate_invites.sql"), "utf8");
    await db.exec(teammateSql);
    await db.exec(teammateSql);
    await db.query("update hackathons set url='https://example.test/demo' where id=$1", [workspace.id]);
    const { rows: [copy] } = await db.query("insert into hackathons(name,url,user_id) values('Other title','https://example.test/demo/',$1) returning id", [ids.visitor]);
    const { rows: [post] } = await db.query("insert into lft_posts(hackathon_id,user_id) values($1,$2) returning id", [copy.id, ids.visitor]);
    const posts = async (viewer, target = null) => (await db.query(
      "select * from teammate_posts($1,$2,$3)", [workspace.id, viewer, target])).rows;
    assert.equal((await posts(ids.owner))[0].card.invite_status, "member");
    await db.query("delete from team_members where member_user_id=$1", [ids.visitor]);
    const [visible] = await posts(ids.owner);
    assert.equal(visible.card.invite_status, "available");
    assert.equal(visible.recipient, null);
    assert.ok(!JSON.stringify(visible).includes("visitor@example.test"));
    assert.equal((await posts(ids.owner, post.id))[0].recipient, "visitor@example.test");
    assert.equal((await posts(ids.member))[0].card.invite_status, "owner_only");
    assert.deepEqual(await posts(ids.member, post.id), []);
    assert.deepEqual(await posts(ids.visitor), []);
    const { rows: [pending] } = await db.query(`insert into team_invites(hackathon_id,invited_by,via_post,email,token,name,expires_at)
      values($1,$2,true,'visitor@example.test','pending-post','Visitor',now()+interval '1 day') returning id`, [workspace.id, ids.owner]);
    assert.equal((await posts(ids.owner))[0].card.invite_status, "available");
    const key = require("node:crypto").createHash("sha256").update("invite/" + pending.id + "/visitor@example.test").digest("hex");
    await db.query("insert into email_deliveries(delivery_key) values($1)", [key]);
    assert.equal((await posts(ids.owner))[0].card.invite_status, "pending");
    await db.exec("set role authenticated");
    await db.query("select set_config('test.uid',$1,false)", [ids.owner]);
    await assert.rejects(posts(ids.owner, post.id), /permission denied/);
    assert.deepEqual((await db.query("select email from team_invites where id=$1", [pending.id])).rows, []);
    const list = async () => (await db.query("select name,email from pending_team_invites($1) where id=$2", [workspace.id,pending.id])).rows;
    assert.deepEqual(await list(), [{ name: "Visitor", email: null }]);
    await db.query("select set_config('test.uid',$1,false)", [ids.member]);
    assert.deepEqual(await list(), []);
    await db.exec("reset role");
    await db.query("update hackathons set url='https://example.test/other',name='Demo' where id=$1", [copy.id]);
    assert.deepEqual(await posts(ids.owner, post.id), []);
    await db.query("update lft_posts set is_active=false where id=$1", [post.id]);
    await db.query("update hackathons set url=null where id=$1", [copy.id]);
    assert.deepEqual(await posts(ids.owner, post.id), []);
  } finally {
    await db.close();
  }
});
