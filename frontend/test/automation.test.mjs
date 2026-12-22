import test from "node:test";
import assert from "node:assert/strict";
import { calendar, milestones } from "../src/lib/calendar.ts";
import { parseEventText } from "../src/lib/event-import.ts";
import { readRepository } from "../src/lib/github-import.ts";

test("all-day calendar has stable IDs, correct boundary dates and folded, escaped titles", () => {
  const event = {
    name: "Hello, welcome;\nATTENDEE:fake " + "🎉".repeat(50),
    id: "test",
    start_date: "2028-02-29",
    submission_deadline: "2028-12-31T12:30:00Z",
  };
  const text = calendar(event);
  assert.ok(text.includes("DTEND;VALUE=DATE:20280301"));
  assert.ok(text.includes("DTEND;VALUE=DATE:20290101"));
  assert.ok(!text.includes("\nATTENDEE:"));
  assert.equal(milestones(event).length, 2);
  assert.match(text, /UID:test-start_date@hack-track.tech/);
  assert.ok(text.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
});
test("organizer import separates fields and ignores ambiguous, invalid dates and signed URLs", () => {
  const data = parseEventText(
    "Subject: Campus sprint\nWebsite: https://example.org?token=private\nStart date: 2027-02-29\nRegistration deadline: 03/04/2027\nSubmit by July 12th, 2027\nResults: 14 Jul 2027\nTeam size: 2–4\nPrize pool: ₹10,000",
  );
  assert.deepEqual(data, {
    name: "Campus sprint",
    submission_deadline: "2027-07-12",
    result_date: "2027-07-14",
    team_size_min: "2",
    team_size_max: "4",
    prize_pool: "₹10,000",
  });
});
test("GitHub public and private imports only use the API host and never retain private repository links", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "https://api.github.com/repos/demo/app-kit");
    assert.equal(opts.redirect, "error");
    assert.equal(opts.credentials, "omit");
    const hidden = !!opts.headers.Authorization;
    calls++;
    return Response.json({
      full_name: "demo/app-kit",
      description: "A helpful app",
      language: "Python",
      private: hidden,
      visibility: hidden ? "private" : "public",
    });
  });
  const load = (raw, token = "") => readRepository(raw, token, new AbortController().signal);
  await assert.rejects(load("https://github.com.example.org/demo/app-kit"));
  await assert.rejects(load("demo/.."));
  await assert.rejects(load("demo/app-kit", "bad"));
  const publicRepo = await load("https://github.com/demo/app-kit.git");
  assert.equal(publicRepo.repository, "https://github.com/demo/app-kit");
  const privateRepo = await load("demo/app-kit", "github_pat_" + "x".repeat(23));
  assert.equal(privateRepo.private, true);
  assert.equal(privateRepo.repository, "");
  assert.equal(privateRepo.stack, "Python");
  assert.equal(calls, 2);
});
