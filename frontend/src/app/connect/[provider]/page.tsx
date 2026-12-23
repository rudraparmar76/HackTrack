"use client";
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { connection } from "@/lib/connections";

export default function Finish() {
  const { provider } = useParams<{ provider: string }>();
  const started = useRef(false);
  const [message, setMessage] = useState("Finishing authorization…");
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    async function complete() {
      const params = new URL(location.href).searchParams;
      history.replaceState(null, "", location.pathname);
      const state = params.get("state"),
        code = params.get("code");
      const key = "hacktrack.connect." + provider;
      // An installation can return outside the OAuth tab. Never exchange its unbound code.
      if (
        provider === "github" &&
        /^(install|update)$/.test(params.get("setup_action") || "") &&
        /^\d+$/.test(params.get("installation_id") || "") &&
        (!state || state !== sessionStorage.getItem(key))
      ) {
        location.replace("/settings?installed=github#connections");
        return;
      }
      if (
        !["github", "google"].includes(provider) ||
        !state ||
        !code ||
        state !== sessionStorage.getItem(key)
      ) {
        throw Error(
          "Authorization was canceled or started outside this tab. Start the connection from HackTrack Settings.",
        );
      }
      sessionStorage.removeItem(key);
      await connection({ operation: "finish", provider, state, code });
      location.replace("/settings?connected=" + provider + "#connections");
    }
    void complete().catch((e) =>
      setMessage(e instanceof Error ? e.message : "Authorization failed. Please retry."),
    );
  }, [provider]);
  return (
    <main className="mx-auto mt-20 max-w-md space-y-4 rounded-3xl border bg-white p-6">
      <h1 className="text-xl font-bold">Connect to HackTrack</h1>
      <p role="status">{message}</p>
      <Link className="font-bold underline" href="/settings#connections">
        Back to settings
      </Link>
    </main>
  );
}
