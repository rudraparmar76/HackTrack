import type { Express } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";

type Preferences = {
  needs: string[];
  days: number[];
  start: number;
  end: number;
  offset: number;
  style: "pair" | "async" | "either";
  goal: "learn" | "ship" | "compete" | "either";
  history: boolean;
};
type Candidate = {
  post: string;
  account: string;
  skills: string[];
  settings: Preferences;
  history?: { share: string; title: string; contribution: string }[] | null;
};
type Pool = {
  post: string;
  skills: string[];
  settings: Preferences | null;
  full: boolean;
  covered: string[] | null;
  candidates: Candidate[] | null;
};
const day = 1440,
  week = 7 * day;
const duration = (s: Preferences) => (s.end - s.start + day) % day;
const aliases = new Map([
  ["reactjs", "react"],
  ["react.js", "react"],
  ["nodejs", "node.js"],
  ["nextjs", "next.js"],
  ["js", "javascript"],
  ["ts", "typescript"],
  ["ml", "machine learning"],
  ["postgres", "postgresql"],
  ["golang", "go"],
  ["vue.js", "vue"],
]);
function key(text: string) {
  const s = text.trim().normalize("NFKC").toLowerCase().replace(/\s+/g, " ");
  return aliases.get(s) || s;
}
const keys = (items: string[]) => new Set(items.filter((s) => typeof s === "string").map(key));

export function preferences(input: unknown): Preferences | null {
  if (!input || typeof input !== "object") return null;
  const { needs, days, start, end, offset, style, goal, history } = input as Preferences;
  if (
    !Array.isArray(needs) ||
    !needs.length ||
    needs.length > 8 ||
    needs.some((s) => typeof s !== "string" || !s.trim() || s.length > 50 || /[\u0000-\u001f]/.test(s)) ||
    !Array.isArray(days) ||
    !days.length ||
    days.length > 7 ||
    days.some((n) => !Number.isInteger(n) || n < 0 || n > 6) ||
    ![start, end].every((x) => Number.isInteger(x) && x >= 0 && x < day && x % 15 === 0) ||
    !Number.isInteger(offset) ||
    offset % 15 !== 0 ||
    offset < -720 ||
    offset > 840 ||
    !["pair", "async", "either"].includes(style) ||
    !["learn", "ship", "compete", "either"].includes(goal) ||
    typeof history !== "boolean"
  )
    return null;
  const result = {
    needs: [...new Map(needs.map((s) => [key(s), s.trim()])).values()],
    days: [...new Set(days)].sort((a, b) => a - b),
    start,
    end,
    offset,
    style,
    goal,
    history,
  };
  return duration(result) >= 30 ? result : null;
}

// Start days belong to the person who selected them. Translate to the viewer's
// local week, with adjacent copies for overnight and Sunday/Monday crossings.
export function overlap(a: Preferences, b: Preferences) {
  let total = 0,
    longest = 0,
    begin = 0;
  for (const d of a.days) {
    const left = d * day + a.start;
    for (const other of b.days) {
      const local = (other * day + b.start - b.offset + a.offset + week) % week;
      for (const right of [local - week, local, local + week]) {
        const start = Math.max(left, right);
        const minutes = Math.min(left + duration(a), right + duration(b)) - start;
        if (minutes < 30) continue;
        total += minutes;
        if (minutes > longest) {
          begin = start % week;
          longest = minutes;
        }
      }
    }
  }
  return { total, begin, longest };
}

function reference(person: Candidate, skills: string[]) {
  if (!person.settings.history) return null;
  for (const project of person.history || []) {
    const text = project.contribution.normalize("NFKC").toLowerCase();
    const skill = skills.find((s) => {
      const needle = s.normalize("NFKC").toLowerCase();
      const pos = text.indexOf(needle);
      return (
        needle.length >= 3 &&
        pos >= 0 &&
        !/[\p{L}\d+#]/u.test(text[pos - 1] || "") &&
        !/[\p{L}\d+#]/u.test(text[pos + needle.length] || "")
      );
    });
    if (skill) return { share: project.share, title: project.title, skill };
  }
  return null;
}
function alignment(a: string, b: string) {
  return a === "either" || b === "either" ? "flexible" : a === b ? "same" : "different";
}
export function recommend(pool: Pool) {
  const settings = preferences(pool.settings);
  if (!settings) return { settings: null, gaps: [], matches: [], full: pool.full };
  const ours = keys(pool.skills || []);
  const covered = keys([...(pool.covered || []), ...(pool.skills || [])]);
  const gaps = settings.needs.filter((name) => !covered.has(key(name)));
  const seen = new Set<string>();
  const matches = [];
  for (const p of pool.full ? [] : pool.candidates || []) {
    if (seen.has(p.account) || p.post === pool.post) continue;
    seen.add(p.account);
    const other = preferences(p.settings);
    if (!other) continue;
    const candidate = keys(p.skills || []);
    const fills = gaps.filter((s) => candidate.has(key(s)));
    if (!fills.length) continue;
    const time = overlap(settings, other);
    if (!time.total) continue;
    const mutual = other.needs.filter((s) => ours.has(key(s)) && !candidate.has(key(s)));
    const style = alignment(settings.style, other.style),
      goal = alignment(settings.goal, other.goal);
    const fit =
      [style, goal].reduce((n, x) => n + (x === "same" ? 2 : x === "flexible" ? 1 : 0), 0) +
      (mutual.length ? 1 : 0);
    matches.push({ id: p.post, fills, mutual, time, style, goal, fit, project: reference(p, fills) });
  }
  matches.sort(
    (a, b) =>
      b.fills.length - a.fills.length ||
      b.fit - a.fit ||
      b.time.total - a.time.total ||
      Number(!!b.project) - Number(!!a.project) ||
      a.id.localeCompare(b.id),
  );
  return {
    settings,
    gaps,
    full: pool.full,
    matches: matches.map(({ id, fills, mutual, time, style, goal, project }) => ({
      id,
      fills,
      mutual,
      time,
      style,
      goal,
      project,
    })),
  };
}

export async function compatibility(db: SupabaseClient, workspace: string, viewer: string) {
  const { data, error } = await db.rpc("compatibility_pool", { workspace, viewer });
  if (error) throw error;
  if (!data) return null;
  return { post: data.post, ...recommend(data) };
}

export function registerCompatibility(app: Express, db: SupabaseClient) {
  app.post("/api/hackathons/:id/compatibility", async (req, res) => {
    const settings = req.body?.enabled === true ? preferences(req.body.settings) : null;
    if (req.body?.enabled !== false && !settings)
      return res
        .status(422)
        .json({
          error:
            "Choose 1–8 skills, at least one day and a window of 30 minutes or more in 15-minute increments.",
        });
    const { data, error } = await db
      .from("lft_posts")
      .update({ compatibility: settings })
      .eq("user_id", res.locals.workspaceUser.id)
      .eq("hackathon_id", req.params.id)
      .eq("is_active", true)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(409).json({ error: "Publish a teammate post in this workspace first." });
    res.json({ enabled: !!settings });
  });
}
