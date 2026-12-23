"use client";
import { useState } from "react";
import { Check, ChevronDown, GitCommitHorizontal, Sparkles } from "lucide-react";
import styles from "./workspace.module.css";

export type BoardTask = { id: string; title: string; status: string; priority: string };
export type BoardProps = { tasks: BoardTask[]; complete: (task: BoardTask) => Promise<void> };
type Pick = { id: string; title: string; reason: string };
export type Analysis = {
  generated: string;
  ai: boolean;
  excluded: number;
  moreTasks: boolean;
  days: { date: string; count: number; summary: string; ai: boolean }[];
  suggestions: (Pick & { sha: string })[];
  next: Pick[];
};
type Props = BoardProps & {
  name: string;
  analysis?: Analysis;
  busy: boolean;
  toggle: (enabled: boolean) => void;
  limited: boolean;
};
const rank = ["urgent", "high", "medium", "low"];
export function ProgressAnalysis({ analysis, name, busy, toggle, tasks, complete, limited }: Props) {
  const [date, setDate] = useState("");
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");
  const [skipped, setSkipped] = useState<string[]>([]);
  const heading = (
    <h3 className="flex items-center gap-2 text-lg font-bold">
      <Sparkles size={18} aria-hidden />
      AI progress analysis
    </h3>
  );
  if (!analysis)
    return (
      <div className="space-y-3 rounded-2xl border border-[#eddbcb] bg-[#fffbf5] p-4">
        {heading}
        <p>Get daily summaries, see which tasks may be finished and plan what to tackle next.</p>
        <p className="text-sm leading-6 text-[#506977]">
          Enabling this sends filtered commit subjects and open task titles to Groq for this repository. No
          files, diffs or commit bodies. Your seven-day report stays private. You decide what moves to Done.
        </p>
        <button type="button" className={styles.primary} disabled={busy} onClick={() => toggle(true)}>
          {busy ? "Working…" : "Enable AI analysis"}
        </button>
      </div>
    );
  const open = tasks.filter((t) => t.status !== "submitted");
  const candidates = analysis.suggestions.flatMap((s) => {
    const task = open.find((t) => t.id === s.id && t.title === s.title);
    return task && !skipped.includes(s.id) ? [{ ...s, task }] : [];
  });
  const next = open
    .filter((t) => !candidates.some((c) => c.id === t.id))
    .map((t) => ({ ...t, plan: analysis.next.find((p) => p.id === t.id && p.title === t.title) }))
    .sort(
      (a, b) => Number(!!b.plan) - Number(!!a.plan) || rank.indexOf(a.priority) - rank.indexOf(b.priority),
    );
  const active =
    analysis.days.find((d) => d.date === date) ??
    [...analysis.days].reverse().find((d) => d.count) ??
    analysis.days[6];
  async function approve(task: BoardTask) {
    setSaving(task.id);
    setError("");
    try {
      await complete(task);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update this task.");
    } finally {
      setSaving("");
    }
  }
  return (
    <div className="space-y-4 border-t border-[#eddbcb] pt-4 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {heading}
        <button
          type="button"
          disabled={busy}
          className="min-h-10 font-semibold text-[#85401a] underline"
          onClick={() => toggle(false)}
        >
          Turn off and clear report
        </button>
      </div>
      <div className="rounded-2xl bg-[#193946] p-4 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-semibold text-white">Daily summary</h4>
          <label className="relative inline-flex max-w-full items-center">
            <span className="sr-only">Summary date in UTC</span>
            <select
              className="min-h-10 max-w-full appearance-none rounded-lg border border-white/40 bg-[#193946] py-1 pl-3 pr-9 text-white"
              value={active.date}
              onChange={(e) => setDate(e.target.value)}
            >
              {[...analysis.days].reverse().map((d) => (
                <option value={d.date} key={d.date}>
                  {new Date(d.date).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    timeZone: "UTC",
                  })}{" "}
                  · {d.count} {d.count === 1 ? "commit" : "commits"}
                </option>
              ))}
            </select>
            <ChevronDown size={16} aria-hidden className="pointer-events-none absolute right-2" />
          </label>
        </div>
        <p aria-live="polite" className="my-3 text-base leading-7 text-white">
          {active.summary}
        </p>
        <p className="text-xs text-[#dbebe9]">
          {active.ai ? "AI summary" : "Activity count"} · UTC · Report generated{" "}
          {new Date(analysis.generated).toLocaleString()}
        </p>
      </div>
      {!analysis.ai && analysis.days.some((d) => d.count > 0) && (
        <p role="status">
          Only activity counts are available. Some subjects may have been filtered or AI may be unavailable.
          HackTrack retries automatically.
        </p>
      )}
      {(analysis.excluded > 0 || analysis.moreTasks || limited) && (
        <p className="text-sm text-[#506977]">
          Partial coverage. {limited ? "Only the latest 100 commits are included. " : ""}
          {analysis.excluded > 0 ? analysis.excluded + " commit subjects filtered. " : ""}
          {analysis.moreTasks ? "Only eligible titles from up to 40 open tasks were analyzed." : ""}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="min-w-0 space-y-3 rounded-2xl border border-[#d6e7df] bg-[#f5faf7] p-4">
          <h4 className="font-bold text-[#14523d]">Ready to review ({candidates.length})</h4>
          <p>
            {candidates.length
              ? "Check the commits before updating your shared task board."
              : "No open tasks have a clear completion match yet."}
          </p>
          {candidates.map((c) => (
            <div key={c.id} className="space-y-2 border-t border-[#d6e7df] pt-3">
              <strong>{c.title}</strong>
              <p>{c.reason}</p>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  className="inline-flex min-h-10 items-center gap-1 font-semibold underline"
                  href={"https://github.com/" + name + "/commit/" + c.sha}
                  target="_blank"
                  rel="noreferrer"
                >
                  <GitCommitHorizontal size={16} aria-hidden />
                  Review {c.sha.slice(0, 7)}
                </a>
                <button
                  type="button"
                  className={styles.primary}
                  disabled={!!saving || busy}
                  onClick={() => approve(c.task)}
                >
                  <Check size={16} aria-hidden />
                  {saving === c.id ? "Saving…" : "Mark done"}
                </button>
                <button
                  type="button"
                  className="min-h-10 underline"
                  disabled={!!saving}
                  onClick={() => setSkipped((old) => [...old, c.id])}
                >
                  Keep open
                </button>
              </div>
            </div>
          ))}
          {error && <p role="alert">{error}</p>}
        </section>
        <section className="min-w-0 space-y-3 rounded-2xl border border-[#eddbcb] p-4">
          <h4 className="font-bold">Remaining work ({next.length})</h4>
          {!next.length && (
            <p>
              {!tasks.length
                ? "Add tasks below to compare your plan with the next GitHub update."
                : open.length
                  ? "Review the suggestions before closing these tasks."
                  : "All board tasks are marked done."}
            </p>
          )}
          <ol className="max-h-72 space-y-2 overflow-y-auto">
            {next.map((t) => (
              <li key={t.id} className="space-y-1 border-t border-[#eddbcb] pt-2">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <strong>{t.title}</strong>
                  <span className="rounded-full bg-[#ffeedc] px-2 py-1 text-xs font-bold text-[#85401a]">
                    {t.priority}
                  </span>
                </div>
                <p>{t.plan?.reason || "On the board · " + t.status}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <p className="text-xs text-[#506977]">
        Updated from commit subjects and open tasks during GitHub checks. AI can miss changes. Review
        suggestions before marking tasks done.
      </p>
    </div>
  );
}
