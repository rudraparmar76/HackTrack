const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");

test("post invitations resolve the recipient server-side and never return the address or token", async () => {
  Object.assign(process.env, {
    SUPABASE_URL: "https://db.example.test", SUPABASE_SERVICE_ROLE_KEY: "fixture", RESEND_API_KEY: "fixture",
  });
  const httpFetch = global.fetch;
  const postId = "c9309ecf-3fe9-4bc7-9cdc-a39c46cce37a";
  const recipient = "poster@example.test";
  let state = "available";
  let inserted;
  const mail = [];
  const json = data => Response.json(data);
  global.fetch = async (input, options = {}) => {
    const req = new Request(input, options);
    const url = new URL(req.url);
    if (url.hostname === "api.resend.com") {
      mail.push(await req.json());
      return json({ id: "accepted" });
    }
    assert.equal(url.hostname, "db.example.test");
    switch (url.pathname) {
      case "/auth/v1/user": return json({ id: "owner", email: "owner@example.test", email_confirmed_at: "2026-01-01" });
      case "/rest/v1/hackathons": {
        const event = { id: "demo", user_id: "owner", name: "Demo" };
        return json(url.searchParams.has("user_id") ? event : [event]);
      }
      case "/rest/v1/rpc/teammate_posts": {
        const { target_post, workspace, viewer } = await req.json();
        assert.equal(workspace, "demo");
        assert.equal(viewer, "owner");
        const row = { card: { id: postId, invite_status: state, display_name: "Builder" }, recipient };
        return json(target_post ? row : [row]);
      }
      case "/rest/v1/team_members": return json([]);
      case "/rest/v1/rpc/consume_request_budget": return json(true);
      case "/rest/v1/team_invites":
        if (req.method !== "POST") return json([]);
        inserted = await req.json();
        return json({ ...inserted, id: "invite-id" });
      case "/rest/v1/email_deliveries": return json([]);
      default: throw new Error("Unexpected fixture request: " + url.pathname);
    }
  };
  const server = require("../dist/index.js").default.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const url = "http://127.0.0.1:" + server.address().port + "/api/hackathons/demo";
    const headers = { Authorization: "Bearer fixture", "Content-Type": "application/json" };
    const invite = (extra = {}) => httpFetch(url + "/invites", {
      headers, method: "POST", body: JSON.stringify({ post_id: postId, role: "Designer", ...extra }),
    });
    const list = await httpFetch(url + "/lft", { headers });
    assert.deepEqual(await list.json(), [{ id: postId, invite_status: state, display_name: "Builder" }]);
    assert.equal((await invite({ email: recipient })).status, 400);
    state = "own";
    assert.equal((await invite()).status, 409);
    assert.equal(mail.length, 0);
    state = "available";
    const response = await invite();
    assert.equal(response.status, 200);
    assert.deepEqual(Object.keys(await response.json()).sort(), ["expires_at", "id", "status"]);
    assert.equal(inserted.via_post, true);
    assert.equal(inserted.name, "Builder");
    assert.equal(inserted.email, recipient);
    assert.equal(mail[0].to, recipient);
    assert.match(mail[0].html, /Designer/);
    state = "pending";
    assert.equal((await (await invite()).json()).already_invited, true);
    assert.equal(mail.length, 1);
  } finally {
    global.fetch = httpFetch;
    await new Promise(resolve => server.close(resolve));
  }
});
