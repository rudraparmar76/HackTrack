"use client";
import { useEffect, useRef, useState } from "react";
import { GitCommitHorizontal } from "lucide-react";
import { connection } from "@/lib/connections";
import GithubImport from "./github-import";
import { ProgressAnalysis, type Analysis, type BoardProps } from "./progress-analysis";
import styles from "./workspace.module.css";

export type ActivitySummary =
  | { linked: false }
  | {
      linked: true;
      name: string;
      checked: string;
      retrying: boolean;
      analysis?: Analysis;
      activity: { days: number[]; count: number; limited: boolean; latest: string | null };
    };

export function GithubProgress({ workspace, tasks, complete }: { workspace: string } & BoardProps) {
  const [summary, setSummary] = useState<ActivitySummary>();
  const analysis = useRef<HTMLDivElement>(null);
  const linked = summary?.linked;
  useEffect(() => {
    // Only follow the deep link if the user hasn't moved on while GitHub was loading.
    if (linked === undefined) return;
    const focus = document.activeElement;
    if (linked && analysis.current === focus) {
      analysis.current?.scrollIntoView({ block: "start" });
    } else if (!linked && (focus?.id === "github-activity" || analysis.current === focus)) {
      const picker = document.querySelector<HTMLDetailsElement>("#repository-picker");
      if (picker) picker.open = true;
    }
  }, [linked]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let stale = false;
    const load = async () => {
      try {
        const result = await connection<ActivitySummary>({
          operation: "activity",
          provider: "github",
          eventId: workspace,
        });
        if (!stale) {
          setSummary(result);
          setNotice("");
        }
      } catch (e) {
        if (!stale) setNotice(e instanceof Error ? e.message : "Could not check GitHub.");
      }
    };
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 60000);
    return () => {
      stale = true;
      clearInterval(timer);
    };
  }, [workspace, revision]);
  async function change(operation: "stop" | "track" | "analysis", enabled?: boolean) {
    if (!summary?.linked) return;
    setBusy(true);
    try {
      await connection({ operation, provider: "github", eventId: workspace, name: summary.name, enabled });
      setSummary(undefined);
      setRevision((r) => r + 1);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="github-activity" className={styles.panel + " space-y-3 text-sm"} aria-label="GitHub activity"
      onFocus={event => {
        if (linked !== false || !["github-activity", "progress-analysis"].includes(event.target.id)) return;
        const picker = event.currentTarget.querySelector<HTMLDetailsElement>("#repository-picker");
        if (picker) picker.open = true;
      }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-xl font-bold">
          <GitCommitHorizontal aria-hidden />
          GitHub activity
        </h2>
        <span className="rounded-full bg-[#fdf1e3] px-3 py-1 font-semibold text-[#84401b]">Only you</span>
      </div>
      <p>Track commits on the default branch every 15 minutes. Task completion stays in your hands.</p>
      {!summary && !notice && <p role="status">Checking for a linked repository…</p>}
      {summary?.linked && (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl bg-[#f4f8f6] p-4">
            <div className="min-w-0 space-y-1">
              <p className="font-bold [overflow-wrap:anywhere]">{summary.name}</p>
              <p>
                <strong className="text-3xl">
                  {summary.activity.count}
                  {summary.activity.limited ? "+" : ""}
                </strong>{" "}
                {summary.activity.count === 1 ? "commit" : "commits"} · last 7 days
              </p>
              <p>
                {summary.activity.latest
                  ? "Latest commit " + new Date(summary.activity.latest).toLocaleString()
                  : "No commits in this window"}
              </p>
            </div>
            <div className="flex gap-2" aria-label="Daily commits in UTC">
              {summary.activity.days.map((n, i) => {
                const date = new Date(summary.checked);
                date.setUTCDate(date.getUTCDate() + i - 6);
                const label = date.toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                });
                return (
                  <div
                    key={i}
                    className="flex w-6 flex-col items-center justify-end gap-1 text-xs"
                    title={label + " UTC · " + n}
                    aria-label={label + " UTC, " + n + " commits"}
                  >
                    <span>{n}</span>
                    <span
                      className="w-4 rounded-md bg-[#216652]"
                      style={{
                        height: Math.max(3, (45 * n) / Math.max(1, ...summary.activity.days)),
                        opacity: n ? 1 : 0.25,
                      }}
                    />
                    <span>{date.getUTCDate()}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <p>
            Checked {new Date(summary.checked).toLocaleString()} · Days in UTC
            {summary.activity.limited ? " · Showing the latest 100 commits" : ""}
          </p>
          {summary.retrying && (
            <p role="status">
              Showing the last successful check. We’ll retry automatically. Check GitHub access in Settings.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button className={styles.secondary} disabled={busy} onClick={() => change("track")}>
              Refresh commits
            </button>
            <button className={styles.secondary} disabled={busy} onClick={() => change("stop")}>
              Stop tracking
            </button>
          </div>
        </>
      )}
      <div id="progress-analysis" ref={analysis} className="scroll-mt-20">
        {summary?.linked ? (
          <ProgressAnalysis
            key={summary.name + summary.analysis?.generated}
            analysis={summary.analysis}
            name={summary.name}
            busy={busy}
            limited={summary.activity.limited}
            tasks={tasks}
            complete={complete}
            toggle={(enabled) => change("analysis", enabled)}
          />
        ) : summary ? (
          <p>Choose a repository below to start tracking commits. You can then opt in to private AI progress analysis.</p>
        ) : null}
      </div>
      {notice && <p role="status">{notice}</p>}
      <GithubImport key={revision} workspace={workspace} onTrack={() => setRevision((r) => r + 1)} />
    </section>
  );
}
