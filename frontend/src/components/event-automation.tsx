"use client";
import { CalendarConnection } from "./connections";
import { useEffect, useState } from "react";
import { CalendarDays, ChevronDown, RefreshCw, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { calendar, milestones, type Dates } from "@/lib/calendar";
import type { ToolKey } from "@/lib/feature-guide";
import styles from "./workspace.module.css";

type Counts = { total: number; done: number };
type State = {
  report: {
    next: string;
    route: ToolKey;
    closed: boolean;
    blockers: number;
    required: number;
    fresh: boolean;
    tasks: Counts;
    list: Counts;
  };
  alerts: null | { channel: string; pending: { kind: string; at: string }[] };
};
async function request<T>(id: string, body: object, signal?: AbortSignal): Promise<T> {
  const { data } = await createClient().auth.getSession();
  if (!data.session) throw Error("Sign in again to check readiness.");
  const res = await fetch(
    (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000") +
      "/api/hackathons/" +
      encodeURIComponent(id) +
      "/automation",
    {
      method: "POST",
      cache: "no-store",
      signal,
      headers: { Authorization: "Bearer " + data.session.access_token, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  const value = await res.json();
  if (!res.ok) throw Error(value.error || "Unable to load automation.");
  return value;
}

export function EventAutomation({ event, open }: { event: Dates; open: (key: ToolKey) => void }) {
  const [state, setState] = useState<State>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, update] = useState(0);
  const [answer, setAnswer] = useState<{
    answer: string;
    ai: boolean;
    steps?: string[];
    restricted?: boolean;
  }>();
  const [question, setQuestion] = useState("");
  const [notice, setNotice] = useState("");
  const dates = milestones(event);
  const { id, status, submission_deadline, registration_deadline, result_date } = event;
  useEffect(() => {
    if (busy) return;
    const controller = new AbortController();
    async function check() {
      if (document.hidden) return;
      try {
        const data = await request<State>(id, { operation: "check" }, controller.signal);
        if (!controller.signal.aborted) {
          setState(data);
          setError("");
        }
      } catch {
        if (!controller.signal.aborted) setError("Readiness unavailable. Refresh to try again.");
      }
    }
    void check();
    const timer = setInterval(check, 300000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      controller.abort();
      document.removeEventListener("visibilitychange", check);
    };
  }, [id, status, submission_deadline, registration_deadline, result_date, refresh, busy]);
  async function run(channel?: string) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (channel) {
        setState(await request<State>(id, { operation: "settings", channel }));
        setNotice("Automatic reminders updated.");
      } else {
        setAnswer(undefined);
        setAnswer(await request(id, { operation: "ask", question }));
      }
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }
  const report = state?.report;
  const alerts = state?.alerts;
  function download() {
    const href = URL.createObjectURL(new Blob([calendar(event)], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = href;
    a.download = "hacktrack-dates.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  return (
    <details id="event-automation" className={styles.panel + " group"}>
      <summary className="flex cursor-pointer list-none items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">Automation &amp; AI Copilot</h2>
          <p className="text-sm text-[#506977]" role="status">
            {error ||
              (report
                ? (report.closed
                    ? "Event closed"
                    : report.blockers + (report.blockers === 1 ? " blocker" : " blockers") +
                      " · " + report.required + (report.required === 1 ? " required step left" : " required steps left")) +
                  (alerts ? " · " + alerts.pending.length + (alerts.pending.length === 1 ? " reminder scheduled" : " reminders scheduled") : "")
                : "Checking readiness…")}
          </p>
        </div>
        <ChevronDown className="shrink-0 transition-transform group-open:rotate-180" size={18} />
      </summary>
      <div className={styles.split + " mt-5 border-t pt-4 text-sm leading-6"}>
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base">Readiness</h3>
            <button
              className="inline-flex min-h-10 items-center gap-1 font-bold underline"
              disabled={busy}
              onClick={() => update((n) => n + 1)}
            >
              <RefreshCw size={14} />
              Check again
            </button>
          </div>
          {report && (
            <>
              <p>
                Tasks {report.tasks.done}/{report.tasks.total} · Checklist {report.list.done}/
                {report.list.total} ·{" "}
                {report.fresh ? "Recent Guardian report" : "Guardian needs a fresh check"}
              </p>
              <p className="rounded-xl bg-[#edf6f1] p-3">
                <strong>Next step</strong> · {report.next}
              </p>
              <button className={styles.secondary} onClick={() => open(report.route)}>
                Open {report.route}
              </button>
              <p className="text-[#506977]">
                Uses the team board and last Guardian report. Open Checklist to retest links. Only the
                organizer can confirm submission.
              </p>
            </>
          )}
          <h3 className="text-base">Calendar</h3>
          <CalendarConnection key={id} id={id} hasDates={!!dates.length} />
          {dates.length ? (
            <>
              <p>
                Export {dates.length} saved dates as all-day events. Import the file again if a date changes.
              </p>
              <button className={styles.secondary} onClick={download}>
                <CalendarDays size={16} />
                Download calendar
              </button>
            </>
          ) : (
            <p>Add event dates to export a calendar.</p>
          )}
        </section>
        <section className="space-y-3">
          {alerts && (
            <>
              <label className="block font-bold">
                My automatic reminders
                <select
                  disabled={busy}
                  className={styles.field + " mt-2"}
                  value={alerts.channel}
                  onChange={(e) => run(e.target.value)}
                >
                  <option value="both">Email and in-app</option>
                  <option value="in-app">In-app only</option>
                  <option value="off">Off</option>
                </select>
              </label>
              <p>
                Registration a week before, submission readiness a day before and results on the saved date.
                Manual reminders and digests stay separate.
              </p>
              {alerts.pending.map((item) => (
                <p className="capitalize" key={item.kind}>
                  {item.kind} · {new Date(item.at).toLocaleString()}
                </p>
              ))}
              {!alerts.pending.length && alerts.channel !== "off" && (
                <p>No eligible future reminders for this stage and dates.</p>
              )}
            </>
          )}
          <form
            id="event-copilot"
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              void run();
            }}
          >
            <label className="block text-base font-bold">
              Ask AI Copilot
              <textarea
                required
                maxLength={700}
                rows={3}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                className={styles.field + " mt-2 font-normal"}
                placeholder="What should we prioritize before submitting?"
              />
            </label>
            <p className="text-[#506977]">
              Sends your question, stage, deadline and readiness counts to Groq. Keep sensitive information
              out. Copilot can only advise.
            </p>
            <button disabled={busy || !question.trim()} className={styles.primary}>
              <Send size={16} />
              {busy ? "Working…" : "Ask Copilot"}
            </button>
          </form>
          {answer && (
            <div
              role="status"
              className="space-y-3 rounded-2xl border border-[#e3d8ef] bg-[#faf7ff] p-4 [overflow-wrap:anywhere]"
            >
              <h3 className="flex items-center gap-2 font-bold text-[#654785]">
                {answer.restricted
                  ? "Hackathon questions only"
                  : answer.ai
                    ? "Suggested plan"
                    : "AI unavailable · Local readiness summary"}
              </h3>
              <p className="whitespace-pre-line text-base leading-6">{answer.answer}</p>
              {answer.steps?.length ? (
                <ol className="list-decimal space-y-2 border-t border-[#e3d8ef] pl-5 pt-3 marker:font-bold marker:text-[#654785]">
                  {answer.steps.map((step, i) => (
                    <li key={i} className="pl-1">
                      {step}
                    </li>
                  ))}
                </ol>
              ) : null}
            </div>
          )}
          {notice && <p role="status">{notice}</p>}
        </section>
      </div>
    </details>
  );
}
