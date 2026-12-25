import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { entries, findTool, groups, matches, suggestion } from "../src/lib/feature-guide.ts";

test("every tool is reachable by goal, name and a fixed destination", () => {
  const found = groups.flatMap((_, n) => matches("", n));
  const page = readFileSync(
    new URL("../src/app/(dashboard)/hackathon/[id]/page.tsx", import.meta.url),
    "utf8",
  );
  const tabs = [...page.matchAll(/<TabsContent value="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(found.length, 31);
  assert.equal(matches("autofill", 0)[0][1].section, "project-brief");
  assert.deepEqual(new Set(found.map(([, tool]) => tool.tab).filter(Boolean)), new Set(tabs));
  assert.equal(found.length, entries.length);
  for (const [id, tool] of entries) {
    assert.ok(matches(tool.title, 0).some(([key]) => key === id));
    assert.equal(Number(!!tool.path) + Number(!!tool.tab), 1);
    if (tool.tab) assert.equal(findTool(tool.tab)?.tab, tool.tab);
    if (tool.path) {
      assert.match(tool.path, /^\/[a-z/-]+$/);
      assert.ok(
        ["", "/(dashboard)"].some((group) =>
          existsSync(new URL("../src/app" + group + tool.path + "/page.tsx", import.meta.url)),
        ),
        tool.path,
      );
    }
  }
  for (const name of ["__proto__", "constructor", "//invalid", "invalid", null])
    assert.equal(findTool(name), undefined);
});
test("topic search covers the ten roadmap features without needing exact names", () => {
  for (const [q, key] of Object.entries({
    repository: "checklist",
    "follow changes": "changes",
    sponsor: "prizes",
    feasibility: "idea-check",
    opportunities: "radar",
    "past winners": "intelligence",
    portfolio: "passport",
    "matching hours": "teammates",
    pitch: "pitch",
    emergency: "war-room",
    "github activity": "github",
    "google calendar": "calendar",
    "daily summary": "analysis",
    "ai copilot": "copilot",
    "automatic reminders": "automation",
    "connected apps": "connections",
    "pdf": "track",
  }))
    assert.ok(
      matches(q, 0).some(([id]) => id === key),
      q,
    );
  assert.deepEqual(matches("zzzz", 1), []);
});
test("one suggestion adapts to stage, deadlines and solo teams", () => {
  const next = (stage, solo = false, team = false, tracks = false, date = null) =>
    suggestion(stage, solo, team, tracks, date);
  assert.equal(next("interested"), "intelligence");
  assert.equal(next("registered"), "teammates");
  assert.equal(next("registered", true), "prizes");
  assert.equal(next("registered", false, true, true), "ideas");
  assert.equal(next("ideating"), "idea-check");
  assert.equal(next("building"), "checklist");
  const soon = new Date(Date.now() + 3600000).toISOString();
  assert.equal(next("building", false, false, false, soon), "war-room");
  assert.equal(next("submitted", false, false, false, soon), "passport");
  assert.equal(next("withdrew"), "overview");
});
