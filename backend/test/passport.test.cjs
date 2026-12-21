const test = require("node:test");
const assert = require("node:assert/strict");
const { startFixture } = require("./prize-fixture.cjs");
const { passportStory } = require("../dist/passport");
const story = {
  title: "Quiet campus",
  event: "Campus Jam",
  credit: "Aria",
  problem: "Finding a quiet room",
  solution: "A crowd map",
  contribution: "I built the map.",
  link: "https://github.com/team/city/pull/24",
};
test("case study only accepts explicit fields and public evidence links", () => {
  for (const link of [
    "http://example.org",
    "https://example.org/?token=oops",
    "https://user:pass@example.org/",
    "https://127.0.0.1",
    "javascript:alert(1)",
    "https://www.hack-track.tech/hackathon/private",
  ])
    assert.equal(passportStory({ ...story, link }), undefined);
  assert.deepEqual(passportStory({ ...story, private: "hidden", proof: true }), story);
  assert.equal(passportStory({ ...story, credit: " " }), undefined);
});
test("private drafts, immutable publications, membership and evidence lifecycle", async (t) => {
  const f = await startFixture(true);
  const { github, author, member } = f.passport;
  const call = async (user, op, params = {}, status = 200) => {
    const res = await f.original(f.origin + "/api/hackathons/demo/passport", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(user ? { Authorization: "Bearer " + user } : {}) },
      body: JSON.stringify({ op, ...params }),
    });
    const data = await res.json();
    assert.equal(res.status, status, op + " " + JSON.stringify(data));
    return data;
  };
  const view = async (share, status = 200) => {
    const res = await f.original(f.origin + "/api/public/passport/" + share);
    assert.equal(res.status, status);
    assert.match(res.headers.get("cache-control"), /no-store/);
    return res.json();
  };
  async function profile(status = 200) {
    const result = await f.original(f.origin + "/api/public/profile/test");
    assert.equal(result.status, status);
    return (await result.json()).passports;
  }
  let mine, share;
  try {
    await t.test(
      "database denies client bypass, API excludes outsiders and teammates cannot read drafts",
      async () => {
        const [access] = await f.query(
          "select has_table_privilege('anon','passport_public','select') as a,has_table_privilege('authenticated','passport_entries','select') as b,has_function_privilege('authenticated','public.passport_action(uuid,uuid,text,uuid,jsonb,jsonb,uuid,boolean)','execute') as c",
        );
        assert.deepEqual(access, { a: false, b: false, c: false });
        await call(null, "read", {}, 401);
        await call("other", "read", {}, 404);
        await call("fixture", "save", { story: { ...story, link: "javascript:hi" } }, 422);
        mine = (
          await call("fixture", "save", {
            story: { ...story, notes: "secret" },
            proof: { controlled: true },
            listed: true,
          })
        ).mine;
        assert.equal(mine.share, null);
        assert.equal(mine.proof, null);
        const other = await call("member", "read");
        assert.equal(other.mine, null);
        assert.deepEqual(other.peers, []);
        await view(mine.revision, 404);
        await call("member", "publish", { revision: mine.revision }, 409);
        await call("fixture", "save", { story }, 409);
      },
    );
    await t.test(
      "independent checks require a merged PR and separately prove author account control",
      async () => {
        const verify = (status) => call("fixture", "verify", { revision: mine.revision }, status);
        github.merged = false;
        await verify(422);
        github.merged = true;
        github.fail = true;
        await verify(503);
        github.fail = false;
        f.budget(false);
        await verify(429);
        f.budget(true);
        mine = (await verify()).mine;
        assert.equal(mine.proof.controlled, false);
        github.bio = "Temporary code " + mine.challenge;
        mine = (await verify()).mine;
        assert.equal(mine.proof.controlled, true);
      },
    );
    await t.test("publish requires submission and profile listing requires consent", async () => {
      await f.query("update hackathons set status='building'");
      await call("fixture", "publish", { revision: mine.revision }, 409);
      await f.query("update hackathons set status='won'");
      await call("member", "save", { story });
      const peer = (await call("member", "read")).mine;
      await call("member", "publish", { revision: peer.revision, listed: true }, 409);
      mine = (await call("fixture", "publish", { revision: mine.revision, listed: true })).mine;
      share = mine.share;
      assert.deepEqual(await profile(), [{ share, title: story.title, event: story.event }]);
      await f.query("update profiles set is_public=false");
      await profile(404);
      await f.query("update profiles set is_public=true");
      const pub = await view(share);
      assert.deepEqual(pub.story, story);
      assert.equal(pub.proof.controlled, true);
      assert.doesNotMatch(JSON.stringify(pub), /PRIVATE NOTE|revision|challenge|secret|workspace|@example/);
      assert.equal(
        (await f.query("select share from passport_public where author=$1 and listed", author)).length,
        1,
      );
      await call("fixture", "save", { story, revision: mine.revision }, 409);
    });
    await t.test(
      "one endorsement per active account, no self-endorsement, anonymous withdrawal and departure",
      async () => {
        await call("fixture", "endorse", { target: share }, 404);
        await call("member", "hide", { revision: mine.revision }, 409);
        for (let i = 0; i < 2; i++) await call("member", "endorse", { target: share });
        assert.equal((await view(share)).endorsements, 1);
        assert.equal((await call("member", "read")).peers[0].endorsed, true);
        await call("member", "withdraw", { target: share });
        assert.equal((await view(share)).endorsements, 0);
        await call("member", "endorse", { target: share });
        await f.query("delete from team_members");
        assert.equal((await view(share)).endorsements, 0);
        await call("member", "read", {}, 404);
        await f.query("insert into team_members values ($1,$2)", f.id, member);
      },
    );
    await t.test("hide retires the URL and reviews, edits clear proof, stale publication fails", async () => {
      await call("member", "endorse", { target: share });
      const old = mine.revision;
      mine = (await call("fixture", "hide", { revision: old })).mine;
      await view(share, 404);
      await call("fixture", "publish", { revision: old }, 409);
      mine = (
        await call("fixture", "save", {
          revision: mine.revision,
          story: { ...story, contribution: "A different claim" },
        })
      ).mine;
      assert.equal(mine.proof, null);
      mine = (await call("fixture", "publish", { revision: mine.revision })).mine;
      assert.notEqual(mine.share, share);
      assert.equal(mine.endorsements, 0);
      assert.equal(mine.listed, false);
      assert.deepEqual(await profile(), []);
      await view(share, 404);
      await call("member", "endorse", { target: share }, 404);
    });
    await t.test("departures and withdrawal retire publications even on rejoin or resubmission", async () => {
      const peer = (await call("member", "read")).mine;
      const other = (await call("member", "publish", { revision: peer.revision })).mine;
      await call("fixture", "endorse", { target: other.share });
      await f.query("delete from team_members");
      await f.query("insert into team_members values ($1,$2)", f.id, member);
      await view(other.share, 404);
      await f.query("update hackathons set status='withdrew'");
      await f.query("update hackathons set status='submitted'");
      await view(mine.share, 404);
      mine = (await call("fixture", "read")).mine;
      assert.equal((await call("fixture", "delete", { revision: mine.revision })).mine, null);
      await f.query("delete from hackathons");
      assert.equal((await f.query("select * from passport_entries")).length, 0);
    });
  } finally {
    await f.close();
  }
});
