import type { Express } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hash, safeLink } from "./guardian";

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const limits = { title: 100, event: 120, credit: 64, problem: 550, solution: 900, contribution: 650 };
const actions = ["read", "save", "verify", "publish", "hide", "delete", "endorse", "withdraw"];
const conflicts: Record<string, string> = {
  stale: "This entry changed. Reload before continuing.",
  stage: "Mark the hackathon as submitted or record a win or loss before publishing.",
  profile: "Enable your public profile first or publish without listing it.",
};

export function passportStory(input: unknown) {
  if (!input || typeof input !== "object") return;
  const fields = input as Record<string, unknown>;
  const result: Record<string, string> = {};
  for (const [key, max] of Object.entries(limits)) {
    const value = fields[key];
    if (typeof value !== "string" || !value.trim() || value.length > max || value.includes("\0")) return;
    result[key] = value.trim();
  }
  try {
    const link = safeLink(fields.link, true);
    if (!link || /^(?:localhost|.*\.localhost|.*\.local)$/.test(new URL(link).hostname)) return;
    if (
      /(^|\.)hack-track\.tech$/.test(new URL(link).hostname) &&
      !/^\/u\/[\w-]+\/?$/.test(new URL(link).pathname)
    )
      return;
    return { ...result, link };
  } catch {
    return;
  }
}
const pull =
  /^https:\/\/github\.com\/([a-z0-9][a-z0-9-]{0,38})\/([a-z0-9_.-]{1,100})\/pull\/([1-9]\d{0,9})\/?$/i;
const challenge = (revision: string) => "hacktrack-" + hash("passport:" + revision).slice(0, 18);

async function github<T>(path: string): Promise<T> {
  const response = await fetch("https://api.github.com" + path, {
    signal: AbortSignal.timeout(5500),
    redirect: "error",
    headers: { Accept: "application/vnd.github+json", "User-Agent": "HackTrack-Passport" },
  });
  if (!response.ok) throw Error("GitHub unavailable");
  return response.json() as Promise<T>;
}

// A merged pull request is a verifiable fact about an artifact. It does
// not prove who controls the author account or validate the case study.
export async function checkPull(link: string, revision: string) {
  const match = link.match(pull);
  if (!match) return null;
  const [, owner, repo, number] = match;
  const pr = await github<{
    html_url: string;
    number: number;
    merged: boolean;
    merged_at: string | null;
    user: { id: number; login: string };
  }>("/repos/" + owner + "/" + repo + "/pulls/" + number);
  if (
    pr?.html_url?.toLowerCase() !== link.replace(/\/$/, "").toLowerCase() ||
    pr.number !== Number(number) ||
    pr.merged !== true ||
    !pr.merged_at ||
    !Number.isFinite(Date.parse(pr.merged_at)) ||
    !/^[a-z0-9][a-z0-9-]{0,38}$/i.test(pr.user?.login || "") ||
    !Number.isSafeInteger(pr.user?.id)
  )
    return null;
  const login = pr.user.login;
  const profile = await github<{ id: number; bio: string | null }>("/users/" + login).catch(() => null);
  const controlled =
    profile?.id === pr.user.id &&
    typeof profile.bio === "string" &&
    profile.bio.includes(challenge(revision));
  return { login, controlled, mergedAt: pr.merged_at, checkedAt: new Date().toISOString() };
}

export async function listedPassports(db: SupabaseClient, author: string) {
  const { data, error } = await db
    .from("passport_public")
    .select("share,story")
    .eq("author", author)
    .eq("listed", true)
    .order("published_at", { ascending: false });
  if (error) throw error;
  return data.map(({ share, story }) => ({ share, title: story.title, event: story.event }));
}

export function registerPassport(app: Express, db: SupabaseClient) {
  app.get("/api/public/passport/:share", async (req, res) => {
    res.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    if (!uuid.test(req.params.share)) return res.status(404).json({ error: "Entry unavailable" });
    const { data, error } = await db
      .from("passport_public")
      .select("story,proof,endorsements,published_at")
      .eq("share", req.params.share)
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: "Entry unavailable" });
    res.json(data);
  });
  app.post("/api/hackathons/:id/passport", async (req, res) => {
    const { op, revision = null, target = null, listed = false } = req.body || {};
    if (
      !actions.includes(op) ||
      typeof listed !== "boolean" ||
      (revision !== null && (typeof revision !== "string" || !uuid.test(revision))) ||
      (target !== null && (typeof target !== "string" || !uuid.test(target))) ||
      (["endorse", "withdraw"].includes(op) && !target)
    )
      return res.status(422).json({ error: "Check the requested action." });
    const actor = res.locals.workspaceUser.id;
    const story = op === "save" ? passportStory(req.body.story) : null;
    if (op === "save" && !story)
      return res
        .status(422)
        .json({
          error:
            "Complete every field and use a public HTTPS evidence link without credentials or signed parameters.",
        });
    async function run(action: string, proof: unknown = null) {
      const { data, error } = await db.rpc("passport_action", {
        space_id: req.params.id,
        actor,
        op: action,
        expected: revision,
        body: story,
        evidence: proof,
        target,
        on_profile: listed,
      });
      if (error) throw error;
      return data;
    }
    let proof = null;
    if (op === "verify") {
      const { mine } = await run("read");
      if (!mine || mine.revision !== revision || mine.share)
        return res.status(409).json({ error: conflicts.stale });
      if (!pull.test(mine.story.link))
        return res.status(422).json({ error: "Use a public GitHub pull request URL." });
      const budget = await db.rpc("guardian_budget", {
        identity_hash: hash("passport:" + actor),
        max_uses: 6,
      });
      if (budget.error) throw budget.error;
      if (!budget.data)
        return res.status(429).json({ error: "Verification limit reached. Try again in ten minutes." });
      try {
        proof = await checkPull(mine.story.link, revision);
      } catch {
        return res
          .status(503)
          .json({ error: "GitHub is unavailable or the request is private. Try again later." });
      }
      if (!proof)
        return res
          .status(422)
          .json({ error: "GitHub did not confirm a merged pull request at this exact URL." });
    }
    const state = await run(op, proof);
    if (state.error === "denied") return res.status(404).json({ error: "Entry unavailable" });
    if (state.error) return res.status(409).json({ error: conflicts[state.error] || conflicts.stale });
    if (state.mine && !state.mine.share && pull.test(state.mine.story.link))
      state.mine.challenge = challenge(state.mine.revision);
    res.json(state);
  });
}
