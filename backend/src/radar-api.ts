import type { Express, Request } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hash } from "./guardian";
import { active, filtersFor, interpret, matchRadar, prepare, type Filters, type Listing } from "./radar";

type Radar = { user_id: string; filters: Filters; version: string; checked_at: string };
const conflict = { error: "Your saved radar changed. Reload before making more changes." };
const validVersion = (x: unknown) =>
  typeof x === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(x);

async function directory(db: SupabaseClient) {
  const events: Listing[] = [];
  for (;;) {
    const { data, error } = await db
      .from("radar_directory")
      .select("*")
      .order("id")
      .range(events.length, events.length + 199);
    if (error) throw error;
    events.push(...data);
    if (data.length < 200) break;
  }
  return prepare(events);
}
type Matches = ReturnType<typeof matchRadar>;
async function apply(
  db: SupabaseClient,
  user: string,
  version: string | null,
  settings: Filters | null,
  results: Matches,
) {
  const hits = results
    .filter((m) => m.missing.length === 0)
    .map(({ id, revision, url }) => ({ id, revision, url }));
  const { data, error } = await db.rpc("apply_radar", { owner_id: user, expected: version, settings, hits });
  if (error) throw error;
  return data as { version: string; checked_at: string; delivered: number } | null;
}
function response(filters: Filters, results: Matches) {
  return { filters, results: results.map(({ revision, ...rest }) => rest) };
}

export function registerRadar(
  app: Express,
  db: SupabaseClient,
  authenticate: (token?: string) => Promise<{ id: string } | null>,
  authorized: (req: Request) => boolean,
) {
  app.use("/api/radar", async (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    const user = await authenticate(req.headers.authorization);
    if (!user) return res.status(401).json({ error: "Sign in to use Radar." });
    const { data, error } = await db.rpc("guardian_budget", {
      identity_hash: hash("radar:" + user.id),
      max_uses: 60,
    });
    if (error) throw error;
    if (!data) return res.status(429).json({ error: "Radar limit reached. Try again in ten minutes." });
    res.locals.owner = user.id;
    next();
  });
  app.get("/api/radar", async (_req, res) => {
    const { data, error } = await db
      .from("opportunity_radars")
      .select("filters,version,checked_at")
      .eq("user_id", res.locals.owner)
      .maybeSingle();
    if (error) throw error;
    if (!data) return res.json(null);
    res.json({ ...data, ...response(data.filters, matchRadar(await directory(db), data.filters)) });
  });
  app.post("/api/radar/parse", (req, res) => {
    const text = req.body?.text;
    if (typeof text !== "string" || !text.trim() || text.length > 500)
      return res.status(422).json({ error: "Describe your preferences in up to 500 characters." });
    const filters = filtersFor(interpret(text));
    if (!filters || !active(filters))
      return res
        .status(422)
        .json({ error: "Couldn’t identify a valid search. Try the example or edit the filters below." });
    res.json(filters);
  });
  for (const action of ["preview", "save"]) {
    app.post("/api/radar/" + action, async (req, res) => {
      const { version = null, filters: raw } = req.body || {};
      const filters = filtersFor(raw);
      if (!filters || !active(filters))
        return res
          .status(422)
          .json({ error: "Choose at least one filter. Check the date order and team size (1–30)." });
      if (version !== null && !validVersion(version)) return res.status(422).json(conflict);
      const results = matchRadar(await directory(db), filters);
      if (action === "preview") return res.json(response(filters, results));
      const saved = await apply(db, res.locals.owner, version, filters, results);
      if (!saved) return res.status(409).json(conflict);
      res.json({ ...saved, ...response(filters, results) });
    });
  }
  app.delete("/api/radar", async (req, res) => {
    if (!validVersion(req.body?.version)) return res.status(422).json(conflict);
    const { data, error } = await db
      .from("opportunity_radars")
      .delete()
      .eq("user_id", res.locals.owner)
      .eq("version", req.body.version)
      .select("version");
    if (error) throw error;
    if (!data?.length) return res.status(409).json(conflict);
    res.json({ stopped: true });
  });
  app.post("/api/cron/opportunity-radar", async (req, res) => {
    if (!authorized(req)) return res.status(401).json({ error: "Unauthorized cron request" });
    const { data, error } = await db
      .from("opportunity_radars")
      .select("*")
      .lte("checked_at", new Date(Date.now() - 25 * 60000).toISOString())
      .order("checked_at")
      .order("user_id")
      .limit(100);
    if (error) throw error;
    const events = data.length ? await directory(db) : [];
    let delivered = 0,
      checked = 0,
      failed = 0;
    for (let index = 0; index < data.length; index += 5) {
      await Promise.all(
        (data as Radar[]).slice(index, index + 5).map(async (radar) => {
          try {
            const result = await apply(
              db,
              radar.user_id,
              radar.version,
              null,
              matchRadar(events, radar.filters),
            );
            if (result) {
              checked++;
              delivered += result.delivered;
            }
          } catch {
            failed++;
          }
        }),
      );
    }
    res.status(failed ? 503 : 200).json({ checked, delivered, failed });
  });
}
