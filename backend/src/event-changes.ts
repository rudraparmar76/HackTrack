import type { Express, Request, Response } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { publicLink } from "./feeds";
import { hash } from "./guardian";
import { compare, eventRules, readEvent, snapshot, type Snapshot } from "./event-snapshot";
import { canonicalEvent } from "./overviews";

type Claim = { event_url: string; ticket: string; previous: Snapshot };

// Devpost often blocks signed-out HTML. Use only recent, exact public feed
// records for structured fields. Never infer removals from an empty response.
async function devpostListing(db: SupabaseClient, source: string) {
  const canonical = canonicalEvent(source);
  if (!canonical || !/^https:\/\/[\w-]+\.devpost\.com\/$/.test(canonical)) return;
  const { data, error } = await db
    .from("public_hackathons")
    .select("submission_deadline,end_date,prize_pool,tags,scraped_at")
    .eq("is_public", true)
    .eq("platform", "DevPost")
    .in("source_url", [canonical, canonical.slice(0, -1)])
    .gte("scraped_at", new Date(Date.now() - 4 * 3600000).toISOString())
    .order("scraped_at", { ascending: false })
    .limit(1);
  const row = data?.[0];
  if (error || !row) return;
  return {
    submission: row.submission_deadline,
    ends: row.end_date,
    prize: row.prize_pool,
    tracks: row.tags?.join(", "),
  };
}

export async function scanEvents(db: SupabaseClient, target: string | null = null, force = false) {
  const { data, error } = await db.rpc("claim_event_checks", { target, force_check: force });
  if (error) throw error;
  const claims = (data || []) as Claim[];
  const result = { checked: 0, failed: 0, alerts: 0 };
  async function worker() {
    for (let claim = claims.shift(); claim; claim = claims.shift()) {
      const { event_url: source, ticket, previous } = claim;
      let update = null;
      try {
        if (publicLink(source) !== source) throw new Error("Invalid source");
        const [page, feed] = await Promise.all([
          readEvent(source).catch(() => undefined),
          devpostListing(db, source),
        ]);
        if (!page && !feed) throw new Error("No usable source");
        const data = { text: "", ...feed, ...page };
        const rules = eventRules(source, data);
        const { next, changes } = compare(previous, snapshot(data, rules));
        update = { fresh: next, differences: changes, requirements: rules };
      } catch {
        // Never turn an outage, blocked page or empty extraction into a change.
        result.failed++;
      }
      const finish = await db.rpc("finish_event_check", {
        event_url: source,
        ticket,
        cache_key: hash(source),
        ...(update || { fresh: null, differences: [], requirements: null }),
      });
      if (finish.error) throw finish.error;
      if (update) result.checked++;
      result.alerts += Number(finish.data);
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  return result;
}

// All workspace routes are mounted behind guardWorkspace. The client cannot
// specify a fetch target, the recipient of an alert or the contents of a diff.
export function registerEventChanges(app: Express, db: SupabaseClient, authorized: (r: Request) => boolean) {
  app.post("/api/cron/event-changes", async (req, res) => {
    if (!authorized(req)) return res.status(401).json({ error: "Unauthorized cron request" });
    const result = await scanEvents(db);
    res.json({ job: "event-changes", ...result });
  });

  const path = "/api/hackathons/:id/changes";
  app.route(path).get(handle).post(handle).delete(handle);
  async function handle(req: Request, res: Response) {
    const workspace = req.params.id;
    const viewer = res.locals.workspaceUser.id;
    const { data: event, error } = await db.from("hackathons").select("url").eq("id", workspace).single();
    if (error) throw error;
    const source = publicLink(event.url);
    const match = { hackathon_id: workspace, user_id: viewer };
    if (req.method === "DELETE") {
      const { error } = await db.from("event_followers").delete().match(match);
      if (error) throw error;
    }
    if (!source) return res.json({ source: null, following: false, history: [] });
    let { data: subscription, error: readError } = await db
      .from("event_followers")
      .select("source")
      .match(match)
      .maybeSingle();
    if (readError) throw readError;
    let throttled = false;
    if (req.method === "POST") {
      const action = req.body?.action;
      if (action !== "follow" && action !== "refresh")
        return res.status(400).json({ error: "Choose follow or refresh." });
      const budget = await db.rpc("guardian_budget", {
        identity_hash: hash("changes:" + viewer),
        max_uses: 15,
      });
      if (budget.error) throw budget.error;
      if (!budget.data) return res.status(429).json({ error: "Too many checks. Try again in ten minutes." });
      if (action === "follow") {
        const follow = await db.rpc("follow_event", {
          workspace,
          viewer,
          original_url: event.url,
          event_url: source,
        });
        if (follow.error) throw follow.error;
        subscription = { source };
      }
      if (subscription?.source !== source)
        return res.status(409).json({ error: "Follow this event before refreshing." });
      const result = await scanEvents(db, source, action === "refresh");
      throttled = action === "refresh" && !result.checked && !result.failed;
    }
    const { data: monitor, error: statusError } = await db
      .from("event_monitors")
      .select("last_success,last_attempt,failed,history,snapshot")
      .eq("source", source)
      .maybeSingle();
    if (statusError) throw statusError;
    return res.json({
      source,
      following: subscription?.source === source,
      throttled,
      history: monitor?.history || [],
      lastChecked: monitor?.last_success,
      lastAttempt: monitor?.last_attempt,
      failed: monitor?.failed,
      fields: Object.keys(monitor?.snapshot || {}).length,
    });
  }
}
