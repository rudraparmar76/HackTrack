"use client";

import { useEffect, useState } from "react";
import { Bell, BellRing, ExternalLink, LoaderCircle, RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import styles from "./workspace.module.css";

type Update = { detected: string; changes: { label: string; before: string | null; after: string }[] };
type Monitor = {
  following: boolean;
  source: string | null;
  fields: number;
  failed?: boolean;
  lastChecked?: string;
  lastAttempt?: string;
  throttled?: boolean;
  history: Update[];
};
type Action = "load" | "follow" | "refresh" | "stop";
const when = (value: string) =>
  new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

async function load(workspace: string, action: Action): Promise<Monitor> {
  const { data } = await createClient().auth.getSession();
  if (!data.session) throw new Error("Please sign in again.");
  const method = action === "load" ? "GET" : action === "stop" ? "DELETE" : "POST";
  const response = await fetch(
    (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000") +
      "/api/hackathons/" +
      workspace +
      "/changes",
    {
      method,
      headers: { Authorization: "Bearer " + data.session.access_token, "Content-Type": "application/json" },
      body: method === "POST" ? JSON.stringify({ action }) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(40000),
    },
  );
  const result = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(result?.history))
    throw new Error(result?.error || "Couldn’t load event changes. Try again.");
  return result;
}

function Entry({ item }: { item: Update }) {
  return (
    <article className="space-y-3 rounded-2xl border border-[#ede0d5] p-4">
      <h4 className="text-sm font-bold">
        Detected <time dateTime={item.detected}>{when(item.detected)}</time>
      </h4>
      {item.changes.map((change) => (
        <div key={change.label}>
          <h5 className="mb-1 text-sm font-semibold">{change.label}</h5>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div className="rounded-xl bg-[#f6f2ef] p-3 text-[#574b44]">
              <dt className="mb-1 text-xs font-bold uppercase tracking-wide">Before</dt>
              <dd className="whitespace-pre-line">
                {change.before?.replaceAll(" • ", "\n") || "Previously unlisted"}
              </dd>
            </div>
            <div className="rounded-xl bg-[#ebf7ef] p-3 text-[#195c43]">
              <dt className="mb-1 text-xs font-bold uppercase tracking-wide">Now</dt>
              <dd className="whitespace-pre-line">{change.after.replaceAll(" • ", "\n")}</dd>
            </div>
          </dl>
        </div>
      ))}
    </article>
  );
}

export default function EventChanges({ workspace }: { workspace: string }) {
  const [monitor, setMonitor] = useState<Monitor>();
  const [busy, setBusy] = useState<Action | null>("load");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let active = true;
    load(workspace, "load")
      .then((data) => {
        if (active) setMonitor(data);
      })
      .catch(() => {
        if (active) setError("Couldn’t load event changes.");
      })
      .finally(() => {
        if (active) setBusy(null);
      });
    return () => {
      active = false;
    };
  }, [workspace]);

  async function act(action: Action) {
    setBusy(action);
    setNotice("");
    setError("");
    try {
      const next = await load(workspace, action);
      setMonitor(next);
      if (next.throttled) setNotice("Checks are shared across teams. Wait five minutes between refreshes.");
      else if (action === "stop") setNotice("You won’t receive new alerts for this event.");
      else if (action === "refresh" && !next.failed)
        setNotice(
          next.history[0]?.detected === monitor?.history[0]?.detected
            ? "No new changes found."
            : "New changes detected.",
        );
      else if (action === "follow" && !next.failed)
        setNotice("You’ll get in-app alerts when the organizer makes a change.");
      window.dispatchEvent(new Event("hacktrack-notifications"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t save. Try again.");
    } finally {
      setBusy(null);
    }
  }

  const active = monitor?.following;
  const Icon = active ? BellRing : Bell;
  const [latest, ...rest] = monitor?.history || [];
  return (
    <section
      id="event-changes"
      aria-labelledby="event-changes-heading"
      className={styles.panel + " scroll-mt-20 space-y-3"}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-[1_1_18rem] items-start gap-3">
          <div
            className={
              "grid size-11 shrink-0 place-items-center rounded-2xl " +
              (active ? "bg-[#e3f2ea] text-[#206549]" : "bg-[#ffebdb] text-[#904014]")
            }
          >
            <Icon size={21} aria-hidden />
          </div>
          <div>
            <h2 id="event-changes-heading" className="font-display text-lg font-bold">
              Event changes
            </h2>
            <p className="mt-1 text-sm text-[#486171]">
              {busy === "load"
                ? "Checking alert preferences…"
                : monitor && !monitor.source
                  ? "Add a public HTTPS event URL to follow updates."
                  : active
                    ? "Following · We check about every three hours and alert you in Notifications."
                    : "Get in-app alerts for new deadlines, rule changes and organizer updates."}
            </p>
          </div>
        </div>
        {monitor?.source && (
          <div className="flex flex-wrap gap-2">
            {active && (
              <button
                type="button"
                className={styles.secondary}
                onClick={() => act("refresh")}
                disabled={!!busy}
              >
                <RefreshCw
                  aria-hidden
                  size={16}
                  className={busy === "refresh" ? "motion-safe:animate-spin" : ""}
                />
                Check now
              </button>
            )}
            <button
              type="button"
              disabled={!!busy}
              className={active ? styles.secondary : styles.primary}
              onClick={() => act(active ? "stop" : "follow")}
            >
              {(busy === "follow" || busy === "stop") && (
                <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden />
              )}
              {busy === "follow" ? "Checking event…" : active ? "Unfollow" : "Follow changes"}
            </button>
          </div>
        )}
      </div>
      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-800">
          {error}
          <button disabled={!!busy} className={styles.secondary} onClick={() => act("load")}>
            Reload
          </button>
        </div>
      )}
      <p role="status" className="text-sm font-medium text-[#245f49] empty:hidden">
        {notice}
      </p>
      {monitor?.source && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#486171]">
          <span>
            {monitor.lastChecked
              ? "Last successful check " +
                when(monitor.lastChecked) +
                " · " +
                monitor.fields +
                " fields tracked"
              : active
                ? "Waiting for the first successful check."
                : "The first successful check sets a baseline."}
          </span>
          <a
            href={monitor.source}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1 font-bold text-[#834119] underline"
          >
            Official source <ExternalLink size={15} aria-hidden />
          </a>
        </div>
      )}
      {monitor?.failed && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
          The latest check couldn’t confirm the event details. No alerts were sent.
          {active ? " We’ll retry automatically." : ""}
        </p>
      )}
      {latest && (
        <>
          <Entry item={latest} />
          <p className="text-sm text-[#486171]">
            Check the official source before updating your team’s saved dates or reminders. Submission
            Guardian uses the latest detected rules unless you pasted your own.
          </p>
          {rest.length > 0 && (
            <details>
              <summary className="cursor-pointer py-2 text-sm font-bold">
                Earlier updates ({rest.length})
              </summary>
              <div className="space-y-3">
                {rest.map((item) => (
                  <Entry key={item.detected} item={item} />
                ))}
              </div>
            </details>
          )}
        </>
      )}
    </section>
  );
}
