import { createClient } from "@/lib/supabase/client";

export type Provider = "github" | "google";
export type Connections = {
  github: string | null;
  google: boolean;
  automatic: boolean;
  githubEnabled: boolean;
  googleEnabled: boolean;
  install: string | null;
};
export async function connection<T>(body: object, eventId?: string): Promise<T> {
  const { data } = await createClient().auth.getSession();
  if (!data.session) throw Error("Sign in again to manage connections.");
  const path = eventId ? "/hackathons/" + encodeURIComponent(eventId) + "/calendar" : "/connections";
  const r = await fetch((process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000") + "/api" + path, {
    method: "POST",
    headers: { Authorization: "Bearer " + data.session.access_token, "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(120000),
  });
  if (!r.ok)
    throw Error((await r.json().catch(() => null))?.error || "Could not reach the connection. Try again.");
  return r.json();
}
export async function authorize(provider: Provider) {
  const { url, state } = await connection<{ url: string; state: string }>({ provider, operation: "start" });
  if (new URL(url).origin !== (provider === "github" ? "https://github.com" : "https://accounts.google.com"))
    throw Error("Invalid authorization link.");
  sessionStorage.setItem("hacktrack.connect." + provider, state);
  location.assign(url);
}
