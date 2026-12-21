const test = require("node:test");
const assert = require("node:assert/strict");
const { overlap, preferences, recommend } = require("../dist/compatibility");
const { startFixture } = require("./prize-fixture.cjs");
const settings = {
  days: [0],
  start: 600,
  end: 720,
  offset: 0,
  style: "pair",
  goal: "ship",
  needs: ["React"],
  history: false,
};
const person = (post, overrides = {}) => ({
  post,
  account: post,
  settings: { ...settings, needs: ["Figma"] },
  skills: ["React.js"],
  ...overrides,
});
const pool = { post: "me", settings, skills: ["Figma"], covered: [], full: false };
test("settings validate quarter hours, offsets, needs and explicit history consent", () => {
  for (const bad of [
    { start: 700 },
    { start: 720 },
    { end: 615 },
    { days: [] },
    { days: [7] },
    { offset: 900 },
    { offset: 1 },
    { needs: ["  "] },
    { needs: ["a".repeat(51)] },
    { style: "fake" },
    { history: 1 },
    { goal: "private" },
  ]) {
    assert.equal(preferences({ ...settings, ...bad }), null);
  }
  assert.deepEqual(
    preferences({ ...settings, needs: ["React.js", "React"], days: [0, 0], secret: "x" }),
    settings,
  );
});
test("weekly windows use fixed offsets, wrap on Sunday, and require 30 consecutive minutes", () => {
  const night = { ...settings, days: [6], start: 1410, end: 90, offset: 330 };
  assert.deepEqual(overlap(night, { ...settings, days: [6], start: 1080, end: 1200 }), {
    total: 120,
    longest: 120,
    begin: 10050,
  });
  assert.equal(overlap(night, { ...night, days: [0], start: 30, end: 120 }).total, 60);
  assert.equal(overlap(settings, { ...settings, start: 705, end: 750 }).total, 0);
  assert.equal(overlap(settings, { ...settings, start: 690, end: 750 }).total, 30);
  assert.equal(overlap({ ...settings, days: [0, 1] }, { ...settings, days: [0, 1] }).total, 240);
});
test("rank by gaps then preferences, time and optional related work, without excluding newcomers", () => {
  const project = { title: "Public example", share: "id", contribution: "Built React components" };
  const relevant = person("z", {
    settings: { ...settings, needs: ["Figma"], history: true },
    history: [project],
  });
  const candidates = [
    person("a"),
    relevant,
    person("b", { settings: { ...settings, style: "async", goal: "learn" } }),
    person("duplicate", { account: "a" }),
    person("no-skills", { skills: ["React Native"] }),
    person("opt-out", { settings: null }),
    person("away", { settings: { ...settings, days: [1] } }),
  ];
  const r = recommend({ ...pool, candidates });
  assert.deepEqual(
    r.matches.map((m) => m.id),
    ["z", "a", "b"],
  );
  assert.equal(r.matches[0].project.title, project.title);
  assert.equal(r.matches[1].project, null);
  assert.deepEqual(r.matches[1].mutual, ["Figma"]);
  assert.equal(r.matches[2].style, "different");
  assert.equal(recommend({ ...pool, covered: ["reactjs"], candidates }).matches.length, 0);
  assert.equal(recommend({ ...pool, full: true, candidates }).matches.length, 0);
  assert.equal(recommend({ ...pool, settings: null, candidates }).matches.length, 0);
  assert.deepEqual(
    recommend({
      ...pool,
      settings: { ...settings, needs: ["React", "Python"] },
      candidates: [...candidates, person("new", { skills: ["React", "Python"] })],
    }).matches[0].fills,
    ["React", "Python"],
  );
});
test("actual event membership, opt-out and invitations with isolated PostgreSQL", async (t) => {
  const f = await startFixture(true, true);
  const { candidate, source, post, sent } = f.matching;
  const base = f.origin + "/api/hackathons/demo/";
  async function request(path, body, user = "fixture", status = 200) {
    const res = await f.original(base + path, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", ...(user ? { Authorization: "Bearer " + user } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    assert.equal(res.status, status, path + " " + JSON.stringify(json));
    return json;
  }
  const state = async () => (await request("lft")).find((p) => p.is_own).matching;
  const enable = { enabled: true, settings };
  const invite = { post_id: post, from_match: true, role: "Developer" };
  try {
    await t.test(
      "private preferences stay scoped to the post owner and matching is off by default",
      async () => {
        await request("compatibility", enable, null, 401);
        await request("compatibility", enable, "stranger", 404);
        await request("compatibility", enable, "member", 409);
        await request(
          "compatibility",
          { enabled: true, settings: { ...settings, days: [] } },
          "fixture",
          422,
        );
        const [priv] = await f.query(
          "select has_function_privilege('authenticated','public.compatibility_pool(uuid,uuid)','execute') as rpc,has_table_privilege('anon','public.lft_posts','select') as access",
        );
        assert.deepEqual(priv, { rpc: false, access: false });
        assert.equal((await state()).settings, null);
        await request("compatibility", enable);
        const list = await request("lft");
        assert.equal(list.find((p) => p.id === post).matching, undefined);
        const result = await state();
        assert.equal(result.matches.length, 1);
        assert.equal(result.matches[0].project, null);
        assert.doesNotMatch(JSON.stringify(list), /private@example|1425|abc10000|recipient/);
      },
    );
    await t.test("backend role matches for both owners and members without reading auth.users", async () => {
      await f.db.exec("grant select on hackathons,team_members,profiles to service_role");
      await f.query(
        "insert into lft_posts(hackathon_id,user_id,skills,compatibility) values ($1,$2,'{Figma}',$3)",
        f.id,
        f.radar.b,
        JSON.stringify(settings),
      );
      await f.db.exec("set role service_role");
      try {
        for (const viewer of [f.radar.a, f.radar.b]) {
          const [row] = await f.query("select compatibility_pool($1,$2) as pool", f.id, viewer);
          assert.deepEqual(
            row.pool.candidates.map((c) => c.post),
            [post],
          );
          assert.doesNotMatch(JSON.stringify(row.pool), /private@example/);
        }
        const [outside] = await f.query("select compatibility_pool($1,$2) as pool", f.id, candidate);
        assert.equal(outside.pool, null);
      } finally {
        await f.db.exec("reset role");
        await f.query("delete from lft_posts where user_id=$1", f.radar.b);
      }
    });
    await t.test("no cross-event matches, existing teammates, full teams or removed posts", async () => {
      await f.query("update hackathons set url='https://example.org/elsewhere' where id=$1", source);
      assert.equal((await state()).matches.length, 0);
      await f.query("update hackathons set url='https://example.org/jam/' where id=$1", source);
      await f.query("insert into team_members(hackathon_id,member_user_id) values($1,$2)", f.id, candidate);
      assert.equal((await state()).matches.length, 0);
      await f.query("delete from team_members where member_user_id=$1", candidate);
      await f.query("update hackathons set team_size_max=1 where id=$1", f.id);
      assert.equal((await state()).full, true);
      await f.query("update hackathons set team_size_max=4 where id=$1", f.id);
      await f.query("update lft_posts set is_active=false where id=$1", post);
      await f.query("update lft_posts set is_active=true where id=$1", post);
      assert.equal((await state()).matches.length, 0);
    });
    await t.test("history requires matching consent, listing and a currently public profile", async () => {
      await f.query("update hackathons set status='submitted' where id=$1", source);
      await f.query("insert into profiles values($1,'sam',true)", candidate);
      await f.query(
        "insert into passport_entries(workspace,author,story,share,published_at,listed) values($1,$2,$3,gen_random_uuid(),now(),true)",
        source,
        candidate,
        JSON.stringify({ title: "My project", contribution: "I wrote React components", private: "hidden" }),
      );
      const opt = async (history) =>
        f.query(
          "update lft_posts set compatibility=$1 where id=$2",
          JSON.stringify({ ...f.matching.settings, history }),
          post,
        );
      await opt(false);
      assert.equal((await state()).matches[0].project, null);
      await opt(true);
      assert.equal((await state()).matches[0].project.title, "My project");
      assert.doesNotMatch(JSON.stringify(await state()), /hidden|I wrote/);
      await f.query("update profiles set is_public=false where id=$1", candidate);
      assert.equal((await state()).matches[0].project, null);
      await f.query("update profiles set is_public=true where id=$1", candidate);
      await f.query("update passport_entries set listed=false where author=$1", candidate);
      assert.equal((await state()).matches[0].project, null);
    });
    await t.test(
      "opt-out clears the schedule, preserves ordinary posts and blocks stale match invitations",
      async () => {
        await request("compatibility", { enabled: false });
        assert.equal((await state()).settings, null);
        assert.equal((await request("lft")).length, 2);
        await request("invites", invite, "fixture", 409);
        await request("compatibility", enable);
        await f.query("update lft_posts set compatibility=null where id=$1", post);
        assert.equal((await state()).matches.length, 0);
        await request("invites", invite, "fixture", 409);
        await request("invites", invite, "member", 403);
        assert.equal(sent.length, 0);
      },
    );
    await t.test(
      "owner can invite a newcomer, pending invites disappear and retries send only once",
      async () => {
        await f.query(
          "update lft_posts set compatibility=$1 where id=$2",
          JSON.stringify(f.matching.settings),
          post,
        );
        const result = await request("invites", invite);
        assert.equal(result.status, "pending");
        assert.doesNotMatch(JSON.stringify(result), /token|email|private@example/);
        assert.equal((await state()).matches.length, 0);
        assert.equal((await request("invites", invite)).already_invited, true);
        assert.equal(sent.length, 1);
        assert.equal(sent[0].to, "private@example.test");
      },
    );
  } finally {
    await f.close();
  }
});
