const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");

test("digest retries provider rejection and skips an accepted delivery on replay", async () => {
  Object.assign(process.env, {
    SUPABASE_URL: "https://db.example.test", SUPABASE_SERVICE_ROLE_KEY: "fixture",
    RESEND_API_KEY: "fixture", CRON_SECRET: "fixture-cron", SCHEDULED_EMAILS_ENABLED: "false",
  });
  const httpFetch = global.fetch;
  const delivered = new Set();
  const keys = [];
  const personalRecipients = [];
  const owner = "8c0b7951-1a52-48eb-81af-5bd7a5691798";
  const today = new Date().toISOString().slice(0, 10);
  const json = (data, status = 200) => Response.json(data, { status });
  global.fetch = async (input, options = {}) => {
    const request = new Request(input, options);
    const url = new URL(request.url);
    if (url.hostname === "api.resend.com") {
      const body = await request.json();
      if (body.subject.startsWith("Reminder:")) {
        personalRecipients.push(body.to);
        return json({ id: "personal" });
      }
      keys.push(request.headers.get("idempotency-key"));
      assert.match(body.html, /Demo &amp; Friends/);
      return keys.length === 1 ? json({ name: "rate_limit_exceeded", message: "Slow down" }, 429) : json({ id: "accepted" });
    }
    assert.equal(url.hostname, "db.example.test");
    if (url.pathname.endsWith("/hackathons")) return json([{ id: "event", user_id: owner, name: "Demo & Friends", registration_deadline: today, submission_deadline: null }]);
    if (url.pathname.endsWith("/team_members")) {
      assert.equal(url.searchParams.get("member_user_id"), "not.is.null");
      return json([{ hackathon_id: "other", email: "member@example.test" }]);
    }
    if (url.pathname.endsWith("/reminders")) return json([{
      id: "personal", user_id: owner, hackathon_id: "other", message: "Private reminder", type: "email",
    }]);
    if (url.pathname.endsWith("/rpc/complete_due_reminder")) return new Response(null, { status: 204 });
    if (url.pathname.endsWith("/admin/users/" + owner)) return json({ id: owner, email: "test@example.test" });
    if (url.pathname.endsWith("/email_deliveries")) {
      if (request.method === "POST") {
        delivered.add((await request.json()).delivery_key);
        return new Response(null, { status: 201 });
      }
      const key = url.searchParams.get("delivery_key").slice(3);
      return json(delivered.has(key) ? [{ delivery_key: key }] : []);
    }
    throw new Error("Unexpected fixture request: " + url.pathname);
  };
  const server = require("../dist/index.js").default.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const endpoint = "http://127.0.0.1:" + server.address().port + "/api/cron/daily-deadlines";
    assert.equal((await httpFetch(endpoint)).status, 401);
    const run = () => httpFetch(endpoint, { headers: { Authorization: "Bearer fixture-cron" } });
    assert.equal((await run()).status, 503);
    assert.equal(keys.length, 0);
    process.env.SCHEDULED_EMAILS_ENABLED = "true";
    assert.equal((await run()).status, 503);
    assert.equal(delivered.size, 0);
    assert.equal((await (await run()).json()).result.sent, 1);
    assert.equal((await (await run()).json()).result.sent, 0);
    assert.equal(keys.length, 2);
    assert.ok(keys[0]);
    assert.equal(keys[0], keys[1]);
    const dispatch = await httpFetch(endpoint.replace("daily-deadlines", "reminder-dispatch"), {
      method: "POST", headers: { Authorization: "Bearer fixture-cron" },
    });
    assert.equal((await dispatch.json()).result.reminders.completed, 1);
    assert.deepEqual(personalRecipients, ["test@example.test"]);
  } finally {
    global.fetch = httpFetch;
    await new Promise(resolve => server.close(resolve));
  }
});
