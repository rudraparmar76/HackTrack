import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  commitActivity,
  makeCalendar,
  renew,
  seal,
  syncDates,
  unseal,
  type Credential,
  type Provider,
} from "./providers";
import type { Dates } from "./calendar";
import type Groq from "groq-sdk";
import type { CommitSubject } from "./providers";
import { analyzeProgress, type RepoLink } from "./progress-analysis";

type Save = (c: Credential) => Promise<void>;
export class Busy extends Error {}
export const purpose = (actor: string, provider: Provider) => "connection:" + actor + ":" + provider;
export const repoKey = (actor: string, id: string) => "activity:" + actor + ":" + id;
const after = (minutes: number) => new Date(Date.now() + minutes * 60000).toISOString();

// Manual actions and background jobs share the same lease, including refresh-token rotation.
export async function withConnection(
  db: SupabaseClient,
  actor: string,
  provider: Provider,
  run: (c: Credential, save: Save, automatic: boolean) => Promise<unknown>,
) {
  const table = () => db.from("provider_connections");
  const selector = { user_id: actor, provider };
  const revision = randomUUID();
  const { data, error } = await table()
    .update({ revision, busy_until: after(3) })
    .match(selector)
    .or("busy_until.is.null,busy_until.lt." + new Date().toISOString())
    .select("credential,automatic")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Busy();
  const match = { ...selector, revision };
  const key = purpose(actor, provider);
  const save: Save = async (c) => {
    const result = await table()
      .update({ credential: seal(c, key) })
      .match(match)
      .select("revision")
      .single();
    if (result.error) throw result.error;
  };
  try {
    const old = unseal<Credential>(data.credential, key);
    const c = await renew(provider, old);
    if (c !== old) await save(c);
    return await run(c, save, data.automatic);
  } finally {
    const release = await table().update({ busy_until: null }).match(match);
    if (release.error) throw release.error;
  }
}
export async function writeDates(c: Credential, save: Save, event: Dates) {
  if (!c.calendarId) {
    c.calendarId = await makeCalendar(c.access);
    await save(c);
  }
  return { count: await syncDates(c, event) };
}
export async function snapshot(
  c: Credential,
  link: RepoLink,
  db: SupabaseClient,
  client: Groq | null,
  actor: string,
  workspace: string,
  enabled = !!link.analysis,
) {
  const subjects: CommitSubject[] = [];
  const now = new Date();
  const activity = await commitActivity(c.access, link.name, now.getTime(), enabled ? subjects : undefined);
  const analysis = enabled
    ? await analyzeProgress(db, client, actor, workspace, subjects, activity.days, link.analysis, now)
    : undefined;
  return {
    activity,
    repository: seal({ name: link.name, analysis }, repoKey(actor, workspace)),
    checked_at: now.toISOString(),
    failures: 0,
    run_at: after(15),
  };
}
type Job = {
  user_id: string;
  provider: Provider;
  hackathon_id: string;
  version: string;
  failures: number;
  repository: string;
};
export async function dispatchSync(
  db: SupabaseClient,
  read: (id: string) => Promise<Dates & { user_id: string }>,
  role: (id: string, user: { id: string }) => Promise<string | null>,
  client: Groq | null = null,
) {
  const { data, error } = await db.rpc("claim_provider_sync");
  if (error) throw error;
  let completed = 0,
    failed = 0,
    skipped = 0;
  const jobs: Job[] = data;
  const groups = new Map<string, Job[]>();
  for (const j of jobs) {
    const key = j.provider + j.user_id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(j);
  }
  const started = Date.now();
  await Promise.all(
    [...groups.values()].map(async (list) => {
      for (const job of list) {
        const { user_id, provider, hackathon_id, version } = job;
        const match = { user_id, provider, hackathon_id, version };
        const table = () => db.from("provider_sync");
        const update = async (values: object | null) => {
          const r = await (values ? table().update(values) : table().delete()).match(match);
          if (r.error) throw r.error;
        };
        try {
          if (Date.now() - started > 150000) throw new Busy();
          await withConnection(db, user_id, provider, async (c, save, automatic) => {
            const fresh = await table().select("version").match(match).maybeSingle();
            if (fresh.error) throw fresh.error;
            if (!fresh.data) {
              skipped++;
              return;
            }
            const access = await role(hackathon_id, { id: user_id });
            if (!access || (provider === "google" && (!automatic || access !== "owner"))) {
              await update(null);
              skipped++;
              return;
            }
            if (provider === "google") {
              const event = await read(hackathon_id);
              if (event.user_id !== user_id) {
                await update(null);
                skipped++;
                return;
              }
              await writeDates(c, save, event);
              await update({ run_at: null, checked_at: new Date().toISOString(), failures: 0 });
            } else {
              const link = unseal<RepoLink>(job.repository, repoKey(user_id, hackathon_id));
              await update(await snapshot(c, link, db, client, user_id, hackathon_id));
            }
            completed++;
          });
        } catch (e) {
          if (e instanceof Busy) {
            await update({ run_at: after(1) });
            skipped++;
            continue;
          }
          failed++;
          await update({
            failures: job.failures + 1,
            run_at: after(Math.min(360, 2 ** Math.min(9, job.failures + 1))),
          });
        }
      }
    }),
  );
  return { completed, skipped, failed };
}
