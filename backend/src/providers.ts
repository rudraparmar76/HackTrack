import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { milestones, type Dates } from "./calendar";

export type Provider = "github" | "google";
export type Credential = {
  access: string;
  refresh?: string;
  expires?: number;
  calendarId?: string;
  login?: string;
  token?: boolean;
};
export class ProviderError extends Error {}
export const digest = (text: string) => createHash("sha256").update(text).digest("base64url");
export const random = () => randomBytes(32).toString("base64url");
function key() {
  const secret = process.env.HACKTRACK_CONNECTION_KEY?.trim() || "";
  if (!/^[a-f0-9]{64}$/i.test(secret))
    throw new ProviderError("Connections are awaiting server configuration.");
  return Buffer.from(secret, "hex");
}
export function seal(data: object, purpose: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(purpose));
  return Buffer.concat([
    iv,
    cipher.update(JSON.stringify(data)),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64url");
}
export function unseal<T>(value: string, purpose: string): T {
  const bytes = Buffer.from(value, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key(), bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(purpose));
  decipher.setAuthTag(bytes.subarray(-16));
  return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()]).toString());
}
const scope = "https://www.googleapis.com/auth/calendar.app.created";
const googleApi = "https://www.googleapis.com/calendar/v3/calendars";
const githubApi = "https://api.github.com";
export function config(provider: Provider) {
  const github = provider === "github";
  const prefix = github ? "GITHUB_APP_" : "GOOGLE_CALENDAR_";
  const id = process.env[prefix + "CLIENT_ID"]?.trim();
  const secret = process.env[prefix + "CLIENT_SECRET"]?.trim();
  if (!id || !secret) return;
  const origin =
    process.env.VERCEL_ENV === "production"
      ? "https://www.hack-track.tech"
      : process.env.CONNECTION_ORIGIN || "http://localhost:3000";
  return {
    id,
    secret,
    redirect: origin + "/connect/" + provider,
    authorize: github
      ? "https://github.com/login/oauth/authorize"
      : "https://accounts.google.com/o/oauth2/v2/auth",
    token: github ? "https://github.com/login/oauth/access_token" : "https://oauth2.googleapis.com/token",
  };
}
export function begin(provider: Provider, actor: string) {
  const settings = config(provider);
  if (!settings) throw new ProviderError("OAuth setup is pending.");
  const verifier = random();
  const state = seal({ verifier, until: Date.now() + 600000 }, "oauth:" + actor + ":" + provider);
  const url = new URL(settings.authorize);
  url.search = new URLSearchParams({
    client_id: settings.id,
    redirect_uri: settings.redirect,
    state,
    response_type: "code",
    code_challenge_method: "S256",
    code_challenge: digest(verifier),
    ...(provider === "google" ? { scope, access_type: "offline", prompt: "consent" } : {}),
  }).toString();
  return { url: url.href, state };
}
type ProviderResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  id?: string;
  login?: string;
  items?: Array<{
    id: string;
    summary: string;
    start?: { date: string };
    end?: { date: string };
    extendedProperties?: { private?: { hacktrack: string; milestone: string } };
  }>;
  nextPageToken?: string;
};
async function send(url: string, options: RequestInit): Promise<ProviderResponse> {
  const r = await fetch(url, { ...options, redirect: "error", signal: AbortSignal.timeout(10000) });
  if (r.status === 429 || (r.status === 403 && r.headers.get("x-ratelimit-remaining") === "0"))
    throw new ProviderError("Provider rate limit reached. Try later.");
  if (r.status === 401) throw new ProviderError("Access expired or revoked. Reconnect in Settings.");
  if (r.status === 403)
    throw new ProviderError("Permission denied. Check your provider permissions in Settings.");
  if (!r.ok) throw new ProviderError("Provider request failed. Check access and try again.");
  return r.status === 204 ? {} : ((await r.json()) as ProviderResponse);
}
async function exchange(
  provider: Provider,
  params: Record<string, string>,
  previous?: Credential,
): Promise<Credential> {
  const settings = config(provider);
  if (!settings) throw new ProviderError("OAuth configuration is missing.");
  const data = await send(settings.token, {
    method: "POST",
    headers: { Accept: "application/json" },
    body: new URLSearchParams({ client_id: settings.id, client_secret: settings.secret, ...params }),
  });
  if (!data.access_token || (provider === "google" && !data.scope?.split(" ").includes(scope)))
    throw new ProviderError(
      "Authorization failed. Reconnect in Settings and grant the requested permissions.",
    );
  return {
    ...previous,
    access: data.access_token,
    refresh: data.refresh_token || previous?.refresh,
    expires: data.expires_in ? Date.now() + Number(data.expires_in) * 1000 : undefined,
  };
}
export async function finish(provider: Provider, actor: string, state: string, code: string) {
  const { verifier, until } = unseal<{ verifier: string; until: number }>(
    state,
    "oauth:" + actor + ":" + provider,
  );
  if (until < Date.now() || !code || code.length > 1024)
    throw new ProviderError("Authorization expired. Start again in Settings.");
  return exchange(provider, {
    grant_type: "authorization_code",
    code,
    code_verifier: verifier,
    redirect_uri: config(provider)!.redirect,
  });
}
export async function renew(provider: Provider, c: Credential) {
  if (!c.expires || c.expires > Date.now() + 60000) return c;
  if (!c.refresh) throw new ProviderError("Access expired. Reconnect in Settings.");
  return exchange(provider, { grant_type: "refresh_token", refresh_token: c.refresh }, c);
}
function api(access: string, url: string, method = "GET", body?: object) {
  return send(url, {
    method,
    headers: {
      Authorization: "Bearer " + access,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}
export async function login(access: string) {
  const { login } = await api(access, githubApi + "/user");
  if (typeof login !== "string" || !login) throw new ProviderError("GitHub could not identify this account.");
  return login;
}
export async function repos(access: string, page: number) {
  const data = await api(
    access,
    githubApi + "/user/repos?sort=pushed&direction=desc&per_page=50&page=" + page,
  );
  if (!Array.isArray(data)) throw Error();
  return {
    more: data.length === 50,
    items: data.map((repo) => {
      const visible = repo.private === false && repo.visibility === "public";
      return {
        name: repo.full_name,
        private: !visible,
        title: repo.name.replace(/[-_]/g, " "),
        stack: repo.language || "",
        solution: repo.description?.slice(0, 900) || "",
        repository: visible ? "https://github.com/" + repo.full_name : "",
        pushed: repo.pushed_at,
        branch: repo.default_branch,
      };
    }),
  };
}
export async function languages(access: string, name: string) {
  if (!/^[a-z\d-]{1,39}\/[a-z\d_.-]{1,100}$/i.test(name) || /\/(?:\.|\.\.)$/.test(name))
    throw new ProviderError("Select a valid repository.");
  const result = await api(access, githubApi + "/repos/" + name + "/languages");
  return Object.entries(result)
    .filter(([, bytes]) => typeof bytes === "number" && bytes > 0)
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .slice(0, 8)
    .map(([language]) => language);
}
export async function canReuseCalendar(access: string, id: string) {
  const response = await fetch(googleApi + "/" + encodeURIComponent(id), {
    headers: { Authorization: "Bearer " + access },
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (response.status === 403 || response.status === 404 || response.status === 410) return false;
  if (!response.ok) throw new ProviderError("Unable to confirm the previous calendar. Please retry.");
  return true;
}
export async function makeCalendar(access: string): Promise<string> {
  const calendar = await api(access, googleApi, "POST", {
    summary: "HackTrack",
    description: "Hackathon milestones saved from HackTrack",
  });
  if (!calendar.id) throw Error();
  return calendar.id;
}
export async function syncDates(c: Credential, event: Dates) {
  if (!c.calendarId) throw Error();
  const endpoint = googleApi + "/" + encodeURIComponent(c.calendarId) + "/events";
  const query = new URLSearchParams({ privateExtendedProperty: "hacktrack=" + event.id });
  const existing = await api(c.access, endpoint + "?" + query.toString());
  if (!Array.isArray(existing.items) || existing.nextPageToken) throw Error();
  const dates = milestones(event);
  const pending = new Map(dates.map((row) => [row.key as string, row]));
  const fields = (row: (typeof dates)[number]) => ({
    summary: event.name + " · " + row.label,
    start: { date: row.date },
    end: { date: new Date(Date.parse(row.date) + 86400000).toISOString().slice(0, 10) },
    transparency: "transparent",
    extendedProperties: { private: { hacktrack: event.id, milestone: row.key } },
  });
  for (const item of existing.items) {
    const tags = item.extendedProperties?.private;
    if (tags?.hacktrack !== event.id || !tags.milestone || !item.id) continue;
    const row = pending.get(tags.milestone);
    const url = endpoint + "/" + encodeURIComponent(item.id);
    if (!row) await api(c.access, url, "DELETE");
    else {
      const desired = fields(row);
      if (
        item.summary !== desired.summary ||
        item.start?.date !== row.date ||
        item.end?.date !== desired.end.date
      )
        await api(c.access, url, "PATCH", desired);
      pending.delete(row.key);
    }
  }
  for (const row of pending.values()) await api(c.access, endpoint, "POST", fields(row));
  return dates.length;
}
