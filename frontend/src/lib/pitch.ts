import { createClient } from "@/lib/supabase/client";

export async function pitchRequest<T>(
  workspace: string,
  path: "" | "/voice" | "/rubric",
  body: object,
  signal?: AbortSignal,
): Promise<T> {
  const { data } = await createClient().auth.getSession();
  if (!data.session) throw Error("Sign in again to continue practice.");
  const timeout = AbortSignal.timeout(32000);
  const res = await fetch(
    (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000") +
      "/api/hackathons/" +
      encodeURIComponent(workspace) +
      "/pitch" +
      path,
    {
      method: "POST",
      cache: "no-store",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      headers: {
        "Content-Type": body instanceof Blob ? "application/octet-stream" : "application/json",
        Authorization: "Bearer " + data.session.access_token,
      },
      body: body instanceof Blob ? body : JSON.stringify(body),
    },
  );
  if (!res.ok) {
    const failure = await res.json().catch(() => null);
    throw Error(failure?.error || "Practice is unavailable. Try again shortly.");
  }
  return res.json();
}
