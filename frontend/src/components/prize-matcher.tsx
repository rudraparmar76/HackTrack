"use client";

import { useProjectPlan } from "./project-brief";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Award,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  ExternalLink,
  ListPlus,
  LoaderCircle,
  Search,
  Trophy,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import LoadingState from "./loading-state";
import styles from "./workspace.module.css";

const badges = {
  confirmed: { label: "Confirmed", style: "bg-[#e1f4e9] text-[#16583d]", icon: CheckCircle2 },
  potential: { label: "Potential", style: "bg-[#fff0dc] text-[#814112]", icon: Search },
  incompatible: { label: "Incompatible", style: "bg-[#fee9e7] text-[#922520]", icon: CircleAlert },
};
const kinds = {
  requirement: "Requirement",
  exclusion: "Exclusion",
  submission: "Submission step",
  combination: "Prize combinations",
};
const origins = {
  organizer: "Organizer’s page",
  pasted: "Pasted by your team",
  saved: "Saved event description",
};
type Project = { idea: string; stack: string; evidence: string; manual: string };
type Check = {
  id: string;
  state: "unknown" | "met" | "blocked";
  kind: keyof typeof kinds;
  text: string;
  reason: string;
};
type Match = {
  id: string;
  sponsor: string;
  title: string;
  award: string;
  status: keyof typeof badges;
  checks: Check[];
  reasons: string[];
  tasks: string[];
  excerpt: string;
};
type Report = {
  version: string;
  project: Project;
  source: { url: string; origin: keyof typeof origins; checked: string };
  matches: Match[];
};
type Idea = { title: string; tagline: string; tech_stack: string[] };
const initial: Project = { idea: "", stack: "", evidence: "", manual: "" };

async function request<T>(workspace: string, method = "GET", body?: object, suffix = ""): Promise<T> {
  const { data } = await createClient().auth.getSession();
  if (!data.session) throw new Error("Sign in again to view team prizes.");
  const res = await fetch(
    (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000") +
      "/api/hackathons/" +
      workspace +
      "/prizes" +
      suffix,
    {
      method,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + data.session.access_token },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(45000),
    },
  );
  const value = await res.json().catch(() => undefined);
  if (!res.ok || value === undefined)
    throw new Error(value?.error || "Couldn’t load the prize report. Try again.");
  return value;
}

function Card({
  match,
  disabled,
  review,
  add,
  notice,
}: {
  match: Match;
  disabled: boolean;
  review: (id: string, state: string) => void;
  add: () => void;
  notice?: string;
}) {
  const { label, style, icon: Icon } = badges[match.status];
  const [open, setOpen] = useState(false);
  return (
    <article className={styles.panel + " space-y-4"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-[1_1_16rem] items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#fff2e2] text-[#974416]">
            <Award size={23} aria-hidden />
          </span>
          <div>
            {match.sponsor && <p className="mb-1 text-sm font-medium text-[#526672]">{match.sponsor}</p>}
            <h3 className="text-lg font-bold leading-snug">{match.title}</h3>
            {match.award && !match.title.includes(match.award) && (
              <p className="mt-1 font-semibold text-[#8c431d]">{match.award}</p>
            )}
          </div>
        </div>
        <span
          className={"inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold " + style}
        >
          <Icon aria-hidden size={16} />
          {label}
        </span>
      </div>
      <ul className="space-y-1 text-sm text-[#405968]">
        {match.reasons.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      {match.checks.some((c) => c.kind === "combination") && (
        <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
          <strong>Prize combinations</strong>
          {match.checks
            .filter((c) => c.kind === "combination")
            .map((c) => (
              <p key={c.id}>{c.text}</p>
            ))}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className={styles.secondary}
          aria-expanded={open}
          aria-controls={"rules-" + match.id}
          onClick={() => setOpen(!open)}
        >
          {match.checks.length
            ? match.checks.filter((c) => c.state === "met").length +
              " of " +
              match.checks.length +
              " conditions met"
            : "Prize details"}
          <ChevronDown size={16} aria-hidden className={open ? "rotate-180" : ""} />
        </button>
        {match.tasks.length > 0 && (
          <button type="button" className={styles.primary} disabled={disabled} onClick={add}>
            <ListPlus aria-hidden size={17} />
            Add {match.tasks.length} {match.tasks.length === 1 ? "task" : "tasks"} to checklist
          </button>
        )}
      </div>
      <p role="status" className="text-sm font-semibold text-[#265943] empty:hidden">
        {notice}
      </p>
      <div id={"rules-" + match.id} hidden={!open} className="space-y-3">
        {match.checks.map((check) => (
          <div
            key={check.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ebdaca] p-4"
          >
            <div className="min-w-0 flex-[1_1_18rem]">
              <p className="text-xs font-bold uppercase tracking-wide text-[#86461c]">{kinds[check.kind]}</p>
              <p className="my-1 text-sm font-semibold">{check.text}</p>
              <p className="text-sm text-[#526672]">{check.reason}</p>
            </div>
            <select
              aria-label={"Review " + check.text}
              disabled={disabled}
              value={check.state}
              className="min-h-11 max-w-full rounded-xl border border-[#c9d2d4] bg-white px-3 text-sm font-bold"
              onChange={(e) => review(check.id, e.target.value)}
            >
              <option value="unknown">Needs review</option>
              <option value="met">{check.kind === "exclusion" ? "Doesn’t apply" : "Met"}</option>
              <option value="blocked">Conflict</option>
            </select>
          </div>
        ))}
        {match.excerpt ? (
          <details>
            <summary className="cursor-pointer py-2 text-sm font-bold">Source excerpt</summary>
            <p className="whitespace-pre-wrap rounded-xl bg-[#fff8f1] p-4 text-sm leading-relaxed">
              {match.excerpt}
            </p>
          </details>
        ) : (
          <p className="text-sm">Check the prize listing for the complete terms.</p>
        )}
      </div>
    </article>
  );
}

export default function PrizeMatcher({ workspace, ideas }: { workspace: string; ideas: Idea[] }) {
  const plan = useProjectPlan();
  const [stored, setProject] = useState<Project>(initial);
  const defaults = plan ? {...initial,idea:plan.idea, stack:plan.brief.stack} : initial;
  const project = stored === initial ? defaults : stored;
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState<"loading" | "matching" | "saving" | null>("loading");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ id: string; text: string }>();
  const [manual, setManual] = useState(false);
  const [revision, setRevision] = useState(0);
  const results = useRef<HTMLElement>(null);
  useEffect(() => {
    let active = true;
    request<Report | null>(workspace)
      .then((data) => {
        if (!active) return;
        setReport(data);
        setProject(data?.project || initial);
        setManual(!!data?.project.manual);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setBusy(null);
      });
    return () => {
      active = false;
    };
  }, [workspace, revision]);
  const dirty =
    report &&
    Object.keys(project).some((k) => project[k as keyof Project] !== report.project[k as keyof Project]);
  const disabled = !!busy || !!dirty;
  function update(key: keyof Project, value: string) {
    setProject({ ...project, [key]: value });
    setError("");
    setNotice(undefined);
  }
  async function save(method: "POST" | "PATCH", body: object) {
    setBusy(method === "POST" ? "matching" : "saving");
    setError("");
    setNotice(undefined);
    try {
      const next = await request<Report>(workspace, method, { version: report?.version, ...body });
      setProject(next.project);
      setReport(next);
      if (method === "POST")
        requestAnimationFrame(() => {
          results.current?.focus({ preventScroll: true });
          results.current?.scrollIntoView({ block: "start" });
        });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t save the report.");
      if (method === "POST") setManual(true);
    } finally {
      setBusy(null);
    }
  }
  async function add(id: string) {
    setBusy("saving");
    setError("");
    setNotice(undefined);
    try {
      const { added } = await request<{ added: number }>(
        workspace,
        "POST",
        { prize: id, version: report?.version },
        "/tasks",
      );
      setNotice({
        id,
        text: added
          ? added + (added === 1 ? " task" : " tasks") + " added to Checklist → Team tasks."
          : "These tasks are already on your checklist.",
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t add tasks.");
    } finally {
      setBusy(null);
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!busy) void save("POST", project);
  }
  if (busy === "loading") return <LoadingState label="Loading prize matcher" />;
  return (
    <div className="space-y-5">
      <section className={styles.panel + " space-y-5"}>
        <header className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#ffebdb] text-[#904014]">
            <Trophy aria-hidden size={22} />
          </span>
          <div>
            <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">Prize &amp; Sponsor Matcher</h2>
            <p className="mt-1 text-sm leading-relaxed text-[#486171]">
              Compare your project with this event’s prizes and turn missing requirements into team tasks.
            </p>
          </div>
        </header>
        <form onSubmit={submit}>
          {plan && (stored !== initial ? <button type="button" className={styles.secondary} disabled={!!busy} onClick={()=>setProject({...defaults,manual:project.manual})}>Use saved project and reset evidence</button> : <p className="text-sm">Filled from your shared project. Confirm your stack before matching.</p>)}
          <fieldset disabled={!!busy} className="grid min-w-0 gap-4 text-sm sm:grid-cols-2">
            {ideas.length > 0 && (
              <label className="grid gap-1.5 font-semibold sm:col-span-2">
                Start with an AI project idea
                <select
                  className={styles.field}
                  value=""
                  onChange={(e) => {
                    const idea = ideas[Number(e.target.value)];
                    if (idea && e.target.value !== "")
                      setProject((p) => ({
                        ...p,
                        idea: idea.title + " — " + idea.tagline,
                        stack: (idea.tech_stack || []).join(", "),
                        evidence: "",
                      }));
                  }}
                >
                  <option value="">Choose an idea to fill in the project and stack</option>
                  {ideas.map((i, n) => (
                    <option key={n} value={n}>
                      {i.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="grid gap-1.5 font-semibold sm:col-span-2">
              Project idea
              <textarea
                required
                rows={2}
                maxLength={2000}
                className={styles.field}
                placeholder="A live map that helps students find quiet places to study"
                value={project.idea}
                onChange={(e) => update("idea", e.target.value)}
              />
            </label>
            <label className="grid gap-1.5 font-semibold">
              Tech stack
              <textarea
                rows={3}
                maxLength={500}
                className={styles.field}
                placeholder="Next.js, Supabase, Gemini API"
                value={project.stack}
                onChange={(e) => update("stack", e.target.value)}
              />
            </label>
            <label className="grid gap-1.5 font-semibold">
              Implementation evidence
              <textarea
                rows={3}
                maxLength={4000}
                className={styles.field}
                placeholder="We integrated the Gemini API to summarize noise reports. See the demo at 0:42."
                value={project.evidence}
                onChange={(e) => update("evidence", e.target.value)}
              />
            </label>
            <div className="space-y-2 sm:col-span-2">
              <label className="flex cursor-pointer items-center gap-2 font-semibold">
                <input
                  className="size-5 shrink-0 accent-[#28684e]"
                  type="checkbox"
                  checked={manual}
                  onChange={(e) => {
                    setManual(e.target.checked);
                    if (!e.target.checked) update("manual", "");
                  }}
                />
                Use pasted prize rules instead of the event page
              </label>
              {manual && (
                <>
                  <p className="text-[#486171]">
                    Copy the organizer’s instructions. Start each prize with ## and its title. Put shared
                    restrictions under “General rules”.
                  </p>
                  <textarea
                    className={styles.field}
                    required
                    rows={7}
                    aria-label="Prize rules"
                    maxLength={16000}
                    value={project.manual}
                    onChange={(e) => update("manual", e.target.value)}
                    placeholder={
                      "## Best use of Gemini — $500\nMust use Gemini API.\nSubmit a separate sponsor form.\n\n## Accessibility award\nMust support keyboard navigation."
                    }
                  />
                </>
              )}
            </div>
            <p className="self-center text-xs leading-relaxed text-[#486171]">
              Your workspace shares the latest report. Editing the project resets team confirmations. Leave
              out secrets and private credentials.
            </p>
            <button
              type="submit"
              className={styles.primary}
              disabled={!project.idea.trim() || !!busy || (manual && !project.manual.trim())}
            >
              {busy === "matching" ? (
                <LoaderCircle aria-hidden size={18} className="motion-safe:animate-spin" />
              ) : (
                <Search size={18} aria-hidden />
              )}
              {busy === "matching"
                ? "Reading prize rules…"
                : report
                  ? "Refresh matches"
                  : "Find prize matches"}
            </button>
          </fieldset>
        </form>
        {error && (
          <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-900">
            {error}
            <button
              className="ml-2 font-bold underline"
              type="button"
              onClick={() => {
                setError("");
                setBusy("loading");
                setRevision((v) => v + 1);
              }}
            >
              Reload saved report
            </button>
          </div>
        )}
        {dirty && (
          <p role="status" className="text-sm text-[#824117]">
            Showing the previous report. Refresh matches to apply your changes.
          </p>
        )}
      </section>
      {report && (
        <section
          className="scroll-mt-20 space-y-4 rounded-2xl"
          ref={results}
          tabIndex={-1}
          aria-label="Prize matches"
        >
          <div className="space-y-2 px-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold">
                {report.matches.length} {report.matches.length === 1 ? "prize" : "prizes"} reviewed
              </h2>
              {report.source.url && (
                <a
                  className="inline-flex min-h-10 items-center gap-1 text-sm font-bold text-[#783715] underline"
                  target="_blank"
                  rel="noopener noreferrer"
                  href={report.source.url}
                >
                  {report.source.origin === "organizer" ? "Official source" : "Event page"}
                  <ExternalLink size={15} aria-hidden />
                </a>
              )}
            </div>
            <p className="text-sm text-[#405968]">
              {origins[report.source.origin]} · Checked {new Date(report.source.checked).toLocaleString()}
            </p>
            <p className="text-sm">
              Confirmed matches rely on your evidence and team review. Verify eligibility, prize amounts and
              whether awards can be combined with the organizer.
            </p>
          </div>
          {report.matches.map((m) => (
            <Card
              key={m.id}
              match={m}
              disabled={disabled}
              add={() => add(m.id)}
              notice={notice?.id === m.id ? notice.text : undefined}
              review={(clause, answer) => save("PATCH", { clause, answer })}
            />
          ))}
        </section>
      )}
    </div>
  );
}
