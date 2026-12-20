import type { Express, Request, RequestHandler } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { publicLink } from "./feeds";
import {
  evaluate,
  extractRules,
  hash,
  InvalidSubmission,
  safeLink,
  submission,
  type Rules,
} from "./guardian";
import { markup, providerDetails, canonicalEvent } from "./overviews";
import { publicPage } from "./organizer";

type Event = { url?: string; description?: string; team_size_min?: number; team_size_max?: number };
const token = () => randomBytes(32).toString("hex");
const validToken = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{64}$/.test(value);

async function readRules(source: string) {
  if (
    /^https:\/\/(?:www\.)?(?:unstop\.com|mlh\.com|mlh\.io|hack2skill\.com|internshala\.com)\//.test(source)
  ) {
    const data = await providerDetails(source).catch(() => undefined);
    if (data?.description) return data.description;
  }
  const { html } = await publicPage(source);
  if (!html || /<title>[^<]*(?:access denied|just a moment|sign in|captcha)/i.test(html)) return "";
  return markup(html);
}

async function getRules(db: SupabaseClient, source: string, event: Event, manual: string, refresh: boolean) {
  if (manual) return extractRules(manual, source, "manual");
  if (source) {
    const key = hash(source);
    const { data, error } = await db
      .from("guardian_rules")
      .select("rules")
      .eq("event_hash", key)
      .maybeSingle();
    if (error) throw error;
    const cached: Rules | undefined = data?.rules;
    if (cached && !refresh && Date.now() - Date.parse(cached.checked) < 3600000) return cached;
    const text = await readRules(source).catch(() => "");
    if (text) {
      const rules = extractRules(text, source, "organizer");
      if (rules.items.length) {
        const write = await db
          .from("guardian_rules")
          .upsert({ event_hash: key, rules, checked_at: rules.checked });
        if (write.error) throw write.error;
        return rules;
      }
    }
    if (cached) return { ...cached, origin: "saved" as const };
    if (!event.description) {
      const directory = await db
        .from("public_hackathons")
        .select("description")
        .eq("is_public", true)
        .eq("source_url", canonicalEvent(source) || source)
        .maybeSingle();
      event.description = directory.data?.description;
    }
  }
  return extractRules(
    event.description || "",
    source,
    event.description || event.team_size_min || event.team_size_max ? "saved" : "unavailable",
    event.team_size_min,
    event.team_size_max,
  );
}

function guestIdentity(req: Request) {
  const vercel = process.env.VERCEL === "1" && req.get("x-vercel-forwarded-for");
  return (vercel || req.socket.remoteAddress || "unknown").split(",")[0].trim();
}

// Mount after guardWorkspace so workspace IDs are never taken from a guest request body.
export function registerGuardian(app: Express, db: SupabaseClient) {
  const limit =
    (kind: string, count: number): RequestHandler =>
    async (req, res, next) => {
      const user = res.locals.workspaceUser;
      const identity = user ? "user:" + user.id : "guest:" + guestIdentity(req);
      const { data, error } = await db.rpc("guardian_budget", {
        identity_hash: hash(kind + ":" + identity),
        max_uses: count,
      });
      if (error) throw error;
      if (data !== true)
        return res.status(429).json({ error: "Check limit reached. Try again in ten minutes." });
      next();
    };

  const run: RequestHandler = async (req, res) => {
    try {
      const body = req.body || {};
      const workspace = res.locals.workspaceUser ? req.params.id : undefined;
      const prepare = workspace && body.prepare === true;
      const input = submission(body);
      const manual = typeof body.rules === "string" ? body.rules.trim() : "";
      if (manual.length > 12000) throw new InvalidSubmission("Paste up to 12,000 characters of event rules.");
      let event: Event = {};
      let previous = null;
      if (workspace) {
        const { data, error } = await db
          .from("hackathons")
          .select("url,description,team_size_min,team_size_max")
          .eq("id", workspace)
          .single();
        if (error) throw error;
        event = data;
        if (prepare) {
          const saved = await db
            .from("guardian_work")
            .select("inputs,report")
            .eq("hackathon_id", workspace)
            .maybeSingle();
          if (saved.error) throw saved.error;
          previous = saved.data;
        }
      }
      const source = workspace ? publicLink(event.url) || "" : safeLink(body.event);
      if (!workspace && !source) throw new InvalidSubmission("Enter a public HTTPS event link.");
      const rules = await getRules(db, source, event, manual || previous?.inputs?.rules || "", !prepare);
      let done: string[] = [];
      if (workspace && rules.items.length) {
        const ticks = await db
          .from("guardian_ticks")
          .select("requirement")
          .eq("hackathon_id", workspace)
          .in(
            "requirement",
            rules.items.map((i) => i.id),
          );
        if (ticks.error) throw ticks.error;
        done = (ticks.data || []).map((t) => t.requirement);
      }
      // Never display an old pass against a different event or revised requirements.
      // JSONB may reorder object keys on read, so fingerprint an ordered list.
      const version = hash(JSON.stringify([
        rules.source, rules.origin, rules.min, rules.max, rules.maxSeconds, rules.exclusive,
        rules.items.map(item => item.id)
      ]));
      if (prepare) {
        if (previous && previous.report.version !== version) previous.report = null;
        return res.json({ rules, done, previous });
      }
      const report = await evaluate(rules, input);
      if (workspace) {
        const { error } = await db.from("guardian_work").upsert({
          hackathon_id: workspace,
          inputs: { ...input, rules: manual },
          report: { ...report, version },
        });
        if (error) throw error;
      }
      let share;
      if (body.share === true) {
        // Snapshot contains only fixed messages and numeric comparisons. No inputs, source text or team identifiers.
        const viewer = token(),
          owner = token();
        const { data, error } = await db
          .from("guardian_shares")
          .insert({
            viewer_hash: hash(viewer),
            owner_hash: hash(owner),
            snapshot: report,
          })
          .select("expires_at")
          .single();
        if (error) throw error;
        share = { viewer, owner, expires: data.expires_at };
      }
      res.json({ rules, done, report, share });
    } catch (error) {
      if (error instanceof InvalidSubmission) return res.status(422).json({ error: error.message });
      throw error;
    }
  };

  app.post("/api/guardian/check", limit("check", 6), run);
  app.post("/api/hackathons/:id/guardian", limit("team", 40), run);
  app.patch("/api/hackathons/:id/guardian", limit("tick", 100), async (req, res) => {
    const { id, done } = req.body || {};
    if (!validToken(id) || typeof done !== "boolean")
      return res.status(400).json({ error: "Invalid checklist item." });
    const row = { hackathon_id: req.params.id, requirement: id };
    const table = db.from("guardian_ticks");
    const { error } = done ? await table.upsert(row) : await table.delete().match(row);
    if (error) throw error;
    res.json({ done });
  });
  app.post("/api/guardian/report", limit("read", 60), async (req, res) => {
    const viewer = req.body?.viewer;
    if (!validToken(viewer)) return res.sendStatus(404);
    const { data, error } = await db
      .from("guardian_shares")
      .select("snapshot")
      .eq("viewer_hash", hash(viewer))
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ error: "This report has expired or was revoked." });
    res.json(data.snapshot);
  });
  app.delete("/api/guardian/report", limit("revoke", 30), async (req, res) => {
    const owner = req.body?.owner;
    if (!validToken(owner)) return res.sendStatus(400);
    const { error } = await db.from("guardian_shares").delete().eq("owner_hash", hash(owner));
    if (error) throw error;
    res.sendStatus(204);
  });
}
