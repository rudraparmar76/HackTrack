"use client";

import { useProjectPlan } from "./project-brief";

import { PageBanner } from "./page-banner";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  CircleAlert,
  CircleCheck,
  ClipboardList,
  ExternalLink,
  Info,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import styles from "./workspace.module.css";

const api = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
const states = {
  blocker: ["Blocker", TriangleAlert, "bg-red-50 text-red-900"],
  review: ["Needs confirmation", CircleAlert, "bg-amber-50 text-amber-950"],
  pass: ["Passed", CircleCheck, "bg-emerald-50 text-emerald-900"],
  suggestion: ["Suggestion", Info, "bg-slate-50 text-slate-800"],
} as const;
type Report = { checked: string; findings: { title: string; state: keyof typeof states; message: string }[] };
type Rules = {
  source: string;
  checked: string;
  origin: "manual" | "organizer" | "saved" | "unavailable";
  items: { id: string; title: string; evidence: string }[];
};
type Share = { owner: string; viewer: string; expires: string };
type Values = {
  event: string;
  repository: string;
  deployment: string;
  video: string;
  seconds: string;
  team: string;
  rules: string;
};
const empty: Values = {
  event: "",
  repository: "",
  deployment: "",
  video: "",
  seconds: "",
  team: "",
  rules: "",
};
const fields = [
  ["event", "Event or official rules URL", "https://…"],
  ["repository", "Repository", "https://github.com/…"],
  ["deployment", "Live deployment", "https://…"],
  ["video", "Demo video", "https://youtu.be/…"],
  ["seconds", "Video length in seconds", "150"],
  ["team", "Team size including you", "3"],
] as const;

async function request<T>(path: string, body: object, method = "POST", auth = false): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (auth) {
    const { data } = await createClient().auth.getSession();
    if (!data.session) throw new Error("Please sign in again.");
    headers.Authorization = "Bearer " + data.session.access_token;
  }
  const response = await fetch(api + path, {
    method,
    headers,
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(45000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || "Could not complete this request. Please try again.");
  return data;
}

const stamp = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const message = (e: unknown) => (e instanceof Error ? e.message : "Could not check this submission.");

function Results({ report }: { report: Report }) {
  const count = (state: string) => report.findings.filter((f) => f.state === state).length;
  return (
    <section className="space-y-3" aria-label="Check results">
      <h2 className="text-lg font-bold">
        {count("blocker")} {count("blocker") === 1 ? "blocker" : "blockers"} · {count("review")} to confirm
      </h2>
      <p className="text-sm text-[#486171]">
        Checked {stamp(report.checked)}. A passing check covers only the stated test. The organizer makes the
        final decision.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {(Object.keys(states) as (keyof typeof states)[])
          .flatMap((key) => report.findings.filter((f) => f.state === key))
          .map((finding, index) => {
            const [label, Icon, color] = states[finding.state];
            return (
              <li key={index} className={"rounded-2xl p-4 text-sm " + color}>
                <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
                  <Icon size={17} aria-hidden />
                  {label}
                </span>
                <h3 className="mb-1 mt-2 text-base font-bold">{finding.title}</h3>
                <p className="leading-relaxed">{finding.message}</p>
              </li>
            );
          })}
      </ul>
    </section>
  );
}

function Shares({ links, update }: { links: Share[]; update: (s: Share[]) => void }) {
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  if (!links.length) return null;
  async function revoke(s: Share) {
    setBusy(true);
    try {
      await request("/api/guardian/report", { owner: s.owner }, "DELETE");
      update(links.filter((l) => l.owner !== s.owner));
      setNotice("Link revoked.");
    } catch (e) {
      setNotice(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <aside className="space-y-3 rounded-2xl border border-[#ecd4bd] p-4 text-sm">
      <h3 className="font-bold">Shared snapshots on this browser</h3>
      {links.map((s) => {
        const url = window.location.origin + "/check#report=" + s.viewer;
        return (
          <div key={s.viewer} className="flex flex-wrap items-center gap-2">
            <label className="min-w-0 flex-[1_1_12rem]">
              Expires {stamp(s.expires)}
              <input className={styles.field} readOnly onFocus={(e) => e.target.select()} value={url} />
            </label>
            <button
              type="button"
              className={styles.secondary}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  setNotice("Link copied.");
                } catch {
                  setNotice("Select the link and copy it manually.");
                }
              }}
            >
              Copy link
            </button>
            <button type="button" className={styles.secondary} disabled={busy} onClick={() => revoke(s)}>
              Revoke
            </button>
          </div>
        );
      })}
      <span role="status">{notice}</span>
    </aside>
  );
}

export default function Guardian({ workspace }: { workspace?: string }) {
  const path = workspace ? "/api/hackathons/" + workspace + "/guardian" : "/api/guardian/check";
  const storage = "guardian.links." + (workspace || "guest");
  const brief = useProjectPlan()?.brief;
  const [entered, setValues] = useState(empty);
  const saved = brief && workspace ? {repository:brief.repository, deployment:brief.deployment, video:brief.video, team:String(brief.people)} : null;
  const values = entered===empty && saved ? {...empty,...saved} : entered;
  const [rules, setRules] = useState<Rules>();
  const [report, setReport] = useState<Report>();
  const [done, setDone] = useState<string[]>([]);
  const [share, setShare] = useState(false);
  const [links, setLinks] = useState<Share[]>([]);
  const [view, setView] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [ticking, setTicking] = useState(false);
  const [error, setError] = useState("");
  const results = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const viewer = !workspace && new URLSearchParams(window.location.hash.slice(1)).get("report");
      if (viewer) {
        setView(true);
        const snapshot = await request<Report>("/api/guardian/report", { viewer });
        if (active) setReport(snapshot);
        return;
      }
      try {
        const saved: Share[] = JSON.parse(localStorage.getItem(storage) || "[]");
        setLinks(saved.filter((s) => Date.parse(s.expires) > Date.now()));
      } catch {
        /* Private browsing may disable storage. */
      }
      if (!workspace) return;
      const data = await request<{
        rules: Rules;
        done: string[];
        previous?: { inputs: Values; report: Report | null };
      }>(path, { prepare: true }, "POST", true);
      if (!active) return;
      setRules(data.rules);
      setDone(data.done);
      if (data.previous) {
        setValues({ ...empty, ...data.previous.inputs });
        setReport(data.previous.report || undefined);
      }
    }
    void load()
      .catch((e) => {
        if (active) setError(message(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [storage, path, workspace]);

  function updateLinks(next: Share[]) {
    setLinks(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
    } catch {
      setError("Storage is unavailable. Revoke any shared links before leaving this page.");
    }
  }

  async function toggle(id: string, checked: boolean) {
    setTicking(true);
    setError("");
    const before = done;
    setDone((prev) => (checked ? [...prev, id] : prev.filter((d) => d !== id)));
    try {
      if (workspace) await request(path, { id, done: checked }, "PATCH", true);
    } catch (e) {
      setDone(before);
      setError(message(e));
    } finally {
      setTicking(false);
    }
  }

  async function run(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setReport(undefined);
    try {
      const data = await request<{ rules: Rules; done: string[]; report: Report; share?: Share }>(
        path,
        {
          ...values,
          team: Number(values.team) || null,
          seconds: Number(values.seconds) || null,
          share,
        },
        "POST",
        Boolean(workspace),
      );
      setRules(data.rules);
      setDone((prev) =>
        workspace ? data.done : prev.filter((id) => data.rules.items.some((r) => r.id === id)),
      );
      setReport(data.report);
      if (data.share) {
        updateLinks([data.share, ...links]);
        setShare(false);
      }
      requestAnimationFrame(() => {
        results.current?.focus({ preventScroll: true });
        results.current?.scrollIntoView({ block: "start" });
      });
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy(false);
    }
  }

  const heading = view ? "Shared submission report" : "Submission Guardian";
  const description = view ? "Read-only snapshot. Rechecks won’t change this report."
    : "Catch broken links, check video length and review event rules before you submit.";
  return (
    <section className={styles.panel + " space-y-5"} aria-label="Submission Guardian">
      {workspace ? <header className="flex items-start gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#ffebdb] text-[#904014]">
          <ShieldCheck aria-hidden />
        </div>
        <div>
          <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">{heading}</h2>
          <p className="mt-1 text-sm leading-relaxed text-[#486171]">
            {description}
          </p>
        </div>
      </header> : <PageBanner title={heading} subtitle={description} scene="medal" />}
      {loading && (
        <p role="status" className="flex items-center gap-2">
          <LoaderCircle aria-hidden className="motion-safe:animate-spin" /> Loading checks…
        </p>
      )}
      {!loading && !view && (
        <>
          {rules && (
            <div className="space-y-3 rounded-2xl bg-[#fff8f1] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-bold">
                  <ClipboardList size={19} aria-hidden />
                  Event requirements
                </h3>
                {rules.source && (
                  <a
                    href={rules.source}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sm font-bold text-[#834119] underline"
                  >
                    Event source <ExternalLink size={15} aria-hidden />
                  </a>
                )}
              </div>
              <p className="text-sm text-[#486171]">
                {
                  {
                    organizer: "From the event page",
                    manual: "Pasted rules · verify with the organizer",
                    saved: "Saved details · verify with the organizer",
                    unavailable: "Couldn’t verify the event page",
                  }[rules.origin]
                }{" "}
                · Analyzed {stamp(rules.checked)}
              </p>
              {rules.items.length ? (
                <ul className="divide-y divide-[#efdcca]">
                  {rules.items.map((r) => (
                    <li key={r.id}>
                      <label className="flex cursor-pointer items-start gap-3 py-3 text-sm">
                        <input
                          type="checkbox"
                          disabled={ticking || busy}
                          className="mt-0.5 size-5 shrink-0 accent-[#28684e]"
                          checked={done.includes(r.id)}
                          onChange={(e) => toggle(r.id, e.target.checked)}
                        />
                        <span>
                          <strong className="block">{r.title}</strong>
                          {r.evidence}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm">
                  No clear requirements found. Paste the official submission instructions below to check them.
                </p>
              )}
              <p className="text-xs text-[#486171]">
                Ticks record your review. Check the original rules for anything missed.
              </p>
            </div>
          )}
          <form onSubmit={run} className="space-y-4">
            {saved && (entered!==empty ? <button type="button" disabled={loading} className={styles.secondary} onClick={()=>{
              setValues({...values,...saved});
              setReport(undefined);
            }}>Use project links and team size</button> : <p className="text-sm">Review the links and team size from your shared project.</p>)}
            <fieldset disabled={busy || ticking} className="grid min-w-0 gap-4 sm:grid-cols-2">
              {fields.map(([key, label, example]) => {
                if (key === "event" && workspace) return null;
                const numeric = key === "seconds" || key === "team";
                return (
                  <label
                    key={key}
                    className={
                      "grid min-w-0 gap-1.5 text-sm font-semibold " +
                      (workspace && key === "repository" ? "sm:col-span-2" : "")
                    }
                  >
                    {label}
                    <input
                      type={numeric ? "number" : "url"}
                      min={1}
                      max={key === "team" ? 1000 : 86400}
                      required={key === "event"}
                      maxLength={1024}
                      className={styles.field + " font-normal"}
                      placeholder={example}
                      value={values[key]}
                      onChange={(e) => {
                        setValues({ ...values, [key]: e.target.value });
                        setReport(undefined);
                        if (key === "event") setRules(undefined);
                      }}
                    />
                  </label>
                );
              })}
              <details
                className="text-sm sm:col-span-2"
                open={!!values.rules || (!!rules && !rules.items.length)}
              >
                <summary className="cursor-pointer py-2 font-bold text-[#834119]">
                  Use pasted rules instead of the event page
                </summary>
                <textarea
                  aria-label="Pasted event rules"
                  className={styles.field}
                  rows={5}
                  maxLength={12000}
                  placeholder="Paste public submission requirements. Clear to use the event page again."
                  value={values.rules}
                  onChange={(e) => {
                    setValues({ ...values, rules: e.target.value });
                    setReport(undefined);
                    setRules(undefined);
                  }}
                />
              </details>
              <p className="text-sm leading-relaxed text-[#486171] sm:col-span-2">
                Public HTTPS links only. Omit access tokens and private information.{" "}
                {workspace
                  ? "Your team can see your latest inputs and results."
                  : "No sign-in required. Six checks per ten minutes."}{" "}
                Video metadata takes priority over entered seconds.
              </p>
              <label className="flex items-start gap-3 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-[#28684e]"
                  checked={share}
                  onChange={(e) => setShare(e.target.checked)}
                />
                <span>
                  Create a share link with this check. Anyone with the link can read findings for 24 hours.
                  Project links and rule text stay hidden. Revoke from this browser.
                </span>
              </label>
              <button className={styles.primary + " sm:col-span-2"} type="submit">
                {busy ? (
                  <LoaderCircle className="motion-safe:animate-spin" size={18} aria-hidden />
                ) : (
                  <ShieldCheck size={18} aria-hidden />
                )}
                {busy ? "Checking signed-out access…" : report ? "Recheck submission" : "Check submission"}
              </button>
            </fieldset>
          </form>
        </>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-900">
          {error}
        </p>
      )}
      <div role="status" className="sr-only">
        {busy
          ? "Checking links"
          : report
            ? "Report ready. " + report.findings.filter((f) => f.state === "blocker").length + " blockers."
            : ""}
      </div>
      <div ref={results} tabIndex={-1} className="scroll-mt-20 space-y-4 rounded-xl empty:hidden">
        {!view && <Shares links={links} update={updateLinks} />}
        {report && <Results report={report} />}
      </div>
      {view && (
        <a className={styles.primary} href="/check?new=1">
          Check your submission
        </a>
      )}
      {!view && !workspace && (
        <p className="flex gap-2 text-xs text-[#486171]">
          <LockKeyhole size={16} aria-hidden />
          Guest checkmarks last until you leave. Track the event to keep a team checklist.
        </p>
      )}
    </section>
  );
}
