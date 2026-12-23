import type { Express, Request } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import type Groq from "groq-sdk";
import type { RepoLink } from "./progress-analysis";
import { hash } from "./guardian";
import { randomUUID } from "node:crypto";
import { calendar } from "./calendar";
import {
  begin,
  privateRepos,
  appInstallUrl,
  config,
  canReuseCalendar,
  digest,
  finish,
  login,
  languages,
  ProviderError,
  random,
  repos,
  seal,
  unseal,
  type Credential,
  type Provider,
} from "./providers";

import { Busy, withConnection, dispatchSync, writeDates, snapshot, repoKey } from "./provider-sync";

type Actor = { id: string };
const fields =
  "id,user_id,name,status,start_date,end_date,registration_deadline,submission_deadline,result_date";
export function registerConnections(
  app: Express,
  db: SupabaseClient,
  authenticate: (header: string | undefined) => Promise<Actor | null>,
  role: (id: string, user: Actor) => Promise<string | null>,
  cron: (req: Request) => boolean = () => false,
  client: Groq | null = null,
) {
  async function readEvent(id: string) {
    const { data, error } = await db.from("hackathons").select(fields).eq("id", id).single();
    if (error) throw error;
    return data;
  }
  app.post("/api/cron/provider-sync", async (req, res) => {
    if (!cron(req)) return res.sendStatus(401);
    try {
      const result = await dispatchSync(db, readEvent, role, client);
      return res.status(result.failed ? 503 : 200).json(result);
    } catch {
      return res.sendStatus(503);
    }
  });

  app.get("/api/calendar/:file", async (req, res) => {
    const token = /^([A-Za-z0-9_-]{43})\.ics$/.exec(req.params.file)?.[1];
    if (!token) return res.sendStatus(404);
    const { data, error } = await db
      .from("calendar_feeds")
      .select("user_id,hackathon_id")
      .eq("token_hash", digest(token))
      .maybeSingle();
    if (error) throw error;
    if (!data || !(await role(data.hackathon_id, { id: data.user_id }))) return res.sendStatus(404);
    res
      .set("X-Robots-Tag", "noindex")
      .type("text/calendar")
      .send(calendar(await readEvent(data.hackathon_id)));
  });
  app.post("/api/hackathons/:id/calendar", async (req, res) => {
    const user_id = res.locals.workspaceUser.id,
      hackathon_id = req.params.id;
    const table = () => db.from("calendar_feeds");
    const { operation } = req.body || {};
    if (operation === "subscribe") {
      const token = random();
      const { error } = await table().upsert({ user_id, hackathon_id, token_hash: digest(token) });
      if (error) throw error;
      return res.json({ token });
    }
    if (operation === "revoke") {
      const { error } = await table().delete().match({ user_id, hackathon_id });
      if (error) throw error;
      return res.json({ active: false });
    }
    if (operation !== "status") return res.sendStatus(422);
    const { data, error } = await table()
      .select("hackathon_id")
      .match({ user_id, hackathon_id })
      .maybeSingle();
    if (error) throw error;
    res.json({ active: !!data });
  });

  app.post("/api/connections", async (req, res) => {
    const user = await authenticate(req.headers.authorization);
    if (!user) return res.status(401).json({ error: "Please sign in again." });
    const actor = user.id;
    const { operation, provider, code, state, token, eventId, page = 1 } = req.body || {};
    const table = () => db.from("provider_connections");
    const selector = { user_id: actor, provider };
    const purpose = (p: Provider) => "connection:" + actor + ":" + p;
    try {
      if (operation === "status") {
        const { data, error } = await table().select("provider,credential,automatic").eq("user_id", actor);
        if (error) throw error;
        const github = data.find((row) => row.provider === "github");
        const account = github ? unseal<Credential>(github.credential, purpose("github")) : null;
        return res.json({
          github: account?.login || null,
          automatic: data.find((row) => row.provider === "google")?.automatic ?? true,
          google: data.some((row) => row.provider === "google"),
          githubEnabled: !!config("github"),
          googleEnabled: !!config("google"),
          install: account?.token ? "https://github.com/settings/personal-access-tokens" : appInstallUrl(),
        });
      }
      if (provider !== "github" && provider !== "google") return res.sendStatus(422);
      if (operation === "disconnect") {
        const { error } = await table().delete().match(selector);
        if (error) throw error;
        return res.json({ ok: true });
      }
      if (operation === "automatic" && provider === "google") {
        const automatic = req.body.automatic;
        if (typeof automatic !== "boolean") return res.sendStatus(422);
        const result = await table().update({ automatic }).match(selector).select("automatic").maybeSingle();
        if (result.error) throw result.error;
        if (!result.data) return res.sendStatus(404);
        return res.json({ automatic });
      }
      const jobs = () => db.from("provider_sync");
      const target = { ...selector, hackathon_id: eventId };
      if (provider === "github" && ["activity", "stop", "track", "analysis"].includes(operation)) {
        if (typeof eventId !== "string" || !(await role(eventId, user))) return res.sendStatus(404);
        if (operation === "stop") {
          const removed = await jobs().delete().match(target);
          if (removed.error) throw removed.error;
          return res.json({ linked: false });
        }
        if (operation === "analysis" && typeof req.body.enabled !== "boolean") return res.sendStatus(422);
        if (operation === "activity" || (operation === "analysis" && !req.body.enabled)) {
          const { data, error } = await jobs()
            .select("repository,activity,checked_at,failures,version")
            .match(target)
            .maybeSingle();
          if (error) throw error;
          if (!data) return res.json({ linked: false });
          const key = repoKey(actor, eventId);
          const { name, analysis } = unseal<RepoLink>(data.repository, key);
          if (operation === "analysis") {
            const cleared = await jobs()
              .update({
                repository: seal({ name }, key),
                version: randomUUID(),
                run_at: new Date().toISOString(),
              })
              .match({ ...target, version: data.version })
              .select("version")
              .maybeSingle();
            if (cleared.error) throw cleared.error;
            if (!cleared.data) throw new Busy();
            return res.json({ enabled: false });
          }
          return res.json({
            linked: true,
            name,
            analysis,
            activity: data.activity,
            checked: data.checked_at,
            retrying: data.failures > 0,
          });
        }
      }
      const budget = await db.rpc("guardian_budget", {
        identity_hash: hash("connections:" + actor),
        max_uses: 60,
      });
      if (budget.error) throw budget.error;
      if (!budget.data)
        return res.status(429).json({ error: "Too many connection requests. Try again in ten minutes." });
      if (operation === "start") return res.json(begin(provider, actor));
      if (operation === "finish" || operation === "token") {
        let c: Credential;
        if (operation === "token") {
          if (
            provider !== "github" ||
            typeof token !== "string" ||
            !/^github_pat_[A-Za-z0-9_]{20,200}$/.test(token)
          )
            return res
              .status(422)
              .json({ error: "Use a fine-grained GitHub token with read-only Metadata." });
          c = { access: token, token: true };
        } else {
          if (typeof state !== "string" || typeof code !== "string") return res.sendStatus(422);
          c = await finish(provider, actor, state, code);
        }
        if (provider === "github") c.login = await login(c.access);
        else {
          const existing = await table().select("credential").match(selector).maybeSingle();
          if (existing.error) throw existing.error;
          if (existing.data) {
            const prior = unseal<Credential>(existing.data.credential, purpose(provider));
            if (prior.calendarId && (await canReuseCalendar(c.access, prior.calendarId)))
              c.calendarId = prior.calendarId;
          }
        }
        const { error } = await table().upsert({
          ...selector,
          credential: seal(c, purpose(provider)),
          revision: randomUUID(),
          busy_until: null,
        });
        if (error) throw error;
        return res.json({ ok: true });
      }
      if (provider === "github") {
        if (
          !["repos", "languages", "track", "analysis"].includes(operation) ||
          !Number.isInteger(page) ||
          page < 1 ||
          page > 1000
        )
          return res.sendStatus(422);
      } else if (operation !== "sync" || typeof eventId !== "string" || !(await role(eventId, user)))
        return res.sendStatus(404);
      const result = await withConnection(db, actor, provider, async (c, save) => {
        if (provider === "google") return writeDates(c, save, await readEvent(eventId));
        const name = String(req.body.name || "");
        if (operation === "languages") return { languages: await languages(c.access, name) };
        if (operation === "track" || operation === "analysis") {
          const current = await jobs().select("repository,version").match(target).maybeSingle();
          if (current.error) throw current.error;
          const previous = current.data
            ? unseal<RepoLink>(current.data.repository, repoKey(actor, eventId))
            : null;
          if (operation === "analysis" && previous?.name !== name)
            throw new ProviderError("Repository changed. Refresh and try again.");
          const link = previous?.name === name ? previous : { name };
          const stats = await snapshot(
            c,
            link,
            db,
            client,
            actor,
            eventId,
            operation === "analysis" || !!link.analysis,
          );
          const values = { ...stats, version: randomUUID() };
          if (current.data) {
            const updated = await jobs()
              .update(values)
              .match({ ...target, version: current.data.version })
              .select("version")
              .maybeSingle();
            if (updated.error) throw updated.error;
            if (!updated.data) throw new Busy();
          } else {
            const created = await jobs().upsert({ ...target, ...values });
            if (created.error) throw created.error;
          }
          return { linked: true, name, activity: stats.activity, checked: stats.checked_at, retrying: false };
        }
        return req.body.privateOnly === true ? privateRepos(c, page) : repos(c.access, page);
      });
      return res.json(result);
    } catch (e) {
      if (e instanceof Busy)
        return res
          .status(409)
          .json({ error: "Connection missing or busy. Check Settings or retry shortly." });
      if (!res.headersSent)
        res.status(e instanceof ProviderError ? 400 : 503).json({
          error:
            e instanceof ProviderError
              ? e.message
              : "Could not complete the connection. Retry or reconnect in Settings.",
        });
    }
  });
}
