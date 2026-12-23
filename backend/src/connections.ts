import type { Express } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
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
  makeCalendar,
  ProviderError,
  random,
  renew,
  repos,
  seal,
  syncDates,
  unseal,
  type Credential,
  type Provider,
} from "./providers";

type Actor = { id: string };
const fields = "id,name,status,start_date,end_date,registration_deadline,submission_deadline,result_date";
export function registerConnections(
  app: Express,
  db: SupabaseClient,
  authenticate: (header: string | undefined) => Promise<Actor | null>,
  role: (id: string, user: Actor) => Promise<string | null>,
) {
  async function readEvent(id: string) {
    const { data, error } = await db.from("hackathons").select(fields).eq("id", id).single();
    if (error) throw error;
    return data;
  }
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
        const { data, error } = await table().select("provider,credential").eq("user_id", actor);
        if (error) throw error;
        const github = data.find((row) => row.provider === "github");
        const account = github ? unseal<Credential>(github.credential, purpose("github")) : null;
        return res.json({
          github: account?.login || null,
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
        if (!["repos", "languages"].includes(operation) || !Number.isInteger(page) || page < 1 || page > 1000)
          return res.sendStatus(422);
      } else if (operation !== "sync" || typeof eventId !== "string" || !(await role(eventId, user)))
        return res.sendStatus(404);
      // Serialize refresh and synchronization per connection, including concurrent serverless instances.
      const revision = randomUUID();
      const { data, error } = await table()
        .update({ revision, busy_until: new Date(Date.now() + 180000).toISOString() })
        .match(selector)
        .or("busy_until.is.null,busy_until.lt." + new Date().toISOString())
        .select("credential")
        .maybeSingle();
      if (error) throw error;
      if (!data)
        return res
          .status(409)
          .json({ error: "Connection missing or busy. Check Settings or retry shortly." });
      const match = { ...selector, revision };
      async function save(c: Credential) {
        const result = await table()
          .update({ credential: seal(c, purpose(provider)) })
          .match(match)
          .select("revision")
          .single();
        if (result.error) throw result.error;
      }
      let response;
      try {
        const old = unseal<Credential>(data.credential, purpose(provider));
        const c = await renew(provider, old);
        if (c !== old) await save(c);
        if (provider === "github" && operation === "languages")
          response = { languages: await languages(c.access, String(req.body.name || "")) };
        else if (provider === "github")
          response =
            req.body.privateOnly === true ? await privateRepos(c, page) : await repos(c.access, page);
        else {
          const event = await readEvent(eventId);
          if (!c.calendarId) {
            c.calendarId = await makeCalendar(c.access);
            await save(c);
          }
          response = { count: await syncDates(c, event) };
        }
      } finally {
        const released = await table().update({ busy_until: null }).match(match);
        if (released.error) throw released.error;
      }
      return res.json(response);
    } catch (e) {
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
