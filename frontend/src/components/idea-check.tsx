"use client";

import { useProjectPlan } from "./project-brief";

import { useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BookOpenCheck,
  Clock3,
  Compass,
  ExternalLink,
  FilePenLine,
  GitCompare,
  Lightbulb,
  LoaderCircle,
  Target,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import styles from "./workspace.module.css";

type Effort = { hours: number; work: { name: string; gap: boolean; hours: number }[] };
type Report = {
  rubric: { origin: "saved" | "pasted" | "organizer" | "missing"; url?: string };
  criteria: { criterion: string; evidence: string | null; action: string }[];
  examples: { repo: string; description: string; overlap: string; origin: "library" | "search" }[];
  search: "off" | "checked" | "unavailable";
  size: number;
  differentiator: string;
  experiment: string;
  plan: {
    level: "fits" | "reduce" | "prototype";
    total: number;
    budget: number;
    reserve: number;
    full: number;
    core: Effort;
    extras: (Effort & { label: string; keep: boolean })[];
    warnings: string[];
    main: string;
    mvp: string;
  };
};
type Props = {
  workspace: string;
  members: number;
  ideas: { title: string; tagline: string; wow_factor: string }[];
  append: (text: string) => void;
};
const verdicts = { fits: "Fits the estimate", reduce: "Trim the scope", prototype: "Prototype first" };
const sources = {
  saved: "Saved event description",
  pasted: "Your pasted criteria",
  organizer: "Organizer’s page",
  missing: "No judging rubric found",
};
const field = "grid min-w-0 content-start gap-1.5 text-sm font-bold";
const hint = "text-sm font-normal leading-relaxed text-[#506575]";
const title = "flex items-center gap-2.5 text-lg font-bold";
const panel = styles.panel + " space-y-4";

function toNotes(idea: string, report: Report) {
  const { plan: p, criteria, rubric } = report;
  return [
    "Idea Reality Check",
    idea,
    verdicts[p.level] +
      " · " +
      p.budget +
      " build hours + " +
      p.reserve +
      " testing and demo hours (estimated person-hours)",
    ...p.warnings,
    p.mvp,
    p.main,
    ...p.extras.map((e) => (e.keep ? "Include " : "Defer ") + e.label + " (~" + e.hours + "h)"),
    "Proposed differentiator",
    report.differentiator,
    report.experiment,
    sources[rubric.origin],
    ...(rubric.url ? [rubric.url] : []),
    ...criteria.map(
      (c) =>
        c.criterion +
        " — " +
        (c.evidence ? "Possible signal “" + c.evidence + "”" : "Evidence needed") +
        ". " +
        c.action,
    ),
    "Public references",
    ...(report.examples.length
      ? report.examples.map((e) => "https://github.com/" + e.repo)
      : ["No reliable matches found in the sources checked. Originality is unverified."]),
  ].join("\n");
}

function Estimate({ data }: { data: Effort }) {
  return (
    <span className="block text-sm leading-relaxed text-[#4b6270]">
      {data.work.map((w) => (
        <span key={w.name} className="block">
          {w.name} · {w.hours}h{w.gap ? " + 2h to learn or verify" : ""}
        </span>
      ))}
    </span>
  );
}

function Results({ report, save, added }: { report: Report; save: () => void; added: boolean }) {
  const { plan: p, criteria, rubric, examples } = report;
  const signals = criteria.filter((c) => c.evidence).length;
  const included = p.extras.filter((e) => e.keep);
  return (
    <div className="space-y-5">
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#526572]">
              <Clock3 size={16} aria-hidden />
              Team capacity · Estimate
            </p>
            <h3 className="text-2xl font-extrabold tracking-tight">{verdicts[p.level]}</h3>
          </div>
          <span
            className={
              "rounded-xl px-3 py-2 text-sm font-bold " +
              (p.level === "fits" ? "bg-[#e2f4ea] text-[#1b573e]" : "bg-[#fff0df] text-[#803d17]")
            }
          >
            {p.full}h planned · {p.budget}h available to build
          </span>
        </div>
        <div className="space-y-2">
          <div aria-hidden className="flex h-2.5 overflow-hidden rounded-full bg-[#e6eeee]">
            <div
              className="bg-[#296455]"
              style={{ width: (Math.min(p.budget, p.full) / Math.max(p.budget, p.full)) * 100 + "%" }}
            />
            {p.full > p.budget && <div className="flex-1 bg-[#f4a573]" />}
          </div>
          <p className="text-sm font-bold">
            {p.full > p.budget
              ? p.full - p.budget + "h over budget"
              : p.budget - p.full + "h left after the planned build"}
          </p>
          <p className={hint}>
            {p.total} person-hours in total. Set aside {p.reserve}h for testing, the demo and submission.
          </p>
        </div>
        {p.warnings.map((w) => (
          <p key={w} className="rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-950">
            {w}
          </p>
        ))}
        <div className="rounded-2xl border border-[#e7d9ca] bg-[#fffaf5] p-4">
          <h4 className="font-bold">{p.level === "prototype" ? "Smallest demo" : "Recommended MVP"}</h4>
          <p className="mt-1 text-sm leading-relaxed">
            {p.mvp} {p.main}
          </p>
        </div>
        <ul className="divide-y divide-[#efe2d8] text-sm">
          <li className="flex items-start justify-between gap-3 pb-3">
            <div>
              <strong>Core build</strong>
              <Estimate data={p.core} />
            </div>
            <span className="shrink-0 font-bold">~{p.core.hours}h</span>
          </li>
          {p.extras.map((e) => (
            <li key={e.label} className="flex items-start justify-between gap-3 py-3">
              <div>
                <span className={"mr-2 font-bold " + (e.keep ? "text-[#1d5b42]" : "text-[#924219]")}>
                  {e.keep ? "Build" : "Defer"}
                </span>
                {e.label}
                <Estimate data={e} />
              </div>
              <span className="shrink-0 font-bold">~{e.hours}h</span>
            </li>
          ))}
        </ul>
        <details className={hint}>
          <summary className="cursor-pointer font-semibold text-[#294959]">How the estimate works</summary>
          <p className="mt-2">
            Allow 4h for a single working flow, 2h per extra and more for recognized integrations. Each
            integration without a matching skill gets 2h of learning time. We reserve at least 25% of total
            hours, then fit extras in order. Keep core and extra features separate to avoid counting work
            twice. These estimates assume work can be split across the team.
          </p>
          {p.level !== "prototype" && (
            <p className="mt-2">
              The recommended build uses about {p.core.hours + included.reduce((n, e) => n + e.hours, 0)}h of
              your {p.budget}h build budget.
            </p>
          )}
        </details>
      </section>
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={title}>
            <Target size={20} aria-hidden />
            Judging criteria
          </h3>
          {rubric.url && (
            <a
              href={rubric.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1 text-sm font-bold text-[#7f3d19] underline"
            >
              Event page
              <ExternalLink size={14} aria-hidden />
            </a>
          )}
        </div>
        <p className={hint}>
          {sources[rubric.origin]}
          {criteria.length
            ? " · " +
              signals +
              " of " +
              criteria.length +
              " criteria have possible signals in the pitch. Check each one against the official rules."
            : " in the available event text. Paste the official criteria above and check again. No score was assumed."}
        </p>
        <ul className="space-y-3">
          {criteria.map((c) => (
            <li key={c.criterion} className="space-y-2 rounded-xl border border-[#e9dbd0] p-4">
              <h4 className="font-bold">{c.criterion}</h4>
              <p className={"text-sm font-semibold " + (c.evidence ? "text-[#215943]" : "text-[#893e14]")}>
                {c.evidence ? "Possible signal · “" + c.evidence + "”" : "Evidence needed"}
              </p>
              <p className={hint}>{c.action}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className={panel}>
        <h3 className={title}>
          <GitCompare size={20} aria-hidden />
          Similar public projects
        </h3>
        <p className={hint}>
          Compared with {report.size} curated GitHub projects
          {report.search === "checked" ? " and a live repository search" : ""}. Overlap suggests a similar use
          case. It cannot establish originality.
        </p>
        {report.search === "unavailable" && (
          <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
            GitHub search was unavailable. Only the curated collection was checked.
          </p>
        )}
        {examples.length ? (
          <ul className="grid gap-3 lg:grid-cols-2">
            {examples.map((e) => (
              <li key={e.repo} className="min-w-0 rounded-xl border border-[#e9dbd0] p-4">
                <a
                  href={"https://github.com/" + e.repo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 max-w-full items-center gap-2 font-bold text-[#783715] underline underline-offset-4"
                >
                  {e.repo}
                  <ExternalLink size={15} aria-hidden className="shrink-0" />
                </a>
                <p className={hint}>{e.description}</p>
                <p className="mt-2 text-xs font-bold text-[#445d6e]">
                  {e.origin === "search" ? "GitHub search" : "Curated"} · Shared terms “{e.overlap}”
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-[#f6f7f7] p-4 text-sm">
            <strong>No reliable matches found.</strong> Try different public search terms or look for
            alternatives with your intended users.
          </p>
        )}
      </section>
      <section className={panel}>
        <h3 className={title}>
          <Lightbulb size={20} aria-hidden />A differentiator to test
        </h3>
        <p className="text-base leading-relaxed">{report.differentiator}</p>
        <p className={hint}>{report.experiment}</p>
        <button type="button" onClick={save} disabled={added} className={styles.secondary}>
          <FilePenLine size={17} aria-hidden />
          {added ? "Added to draft" : "Add plan to Notes draft"}
        </button>
        <p role="status" className={hint}>
          {added
            ? "Open Notes to review and save the plan with your team."
            : "The draft stays on this page until you save it in Notes."}
        </p>
      </section>
    </div>
  );
}

export default function IdeaCheck({ workspace, members, ideas, append }: Props) {
  const plan = useProjectPlan();
  const defaults = {
    idea: plan?.idea ?? "",
    skills: plan?.brief.stack ?? "",
    features: plan?.brief.features ?? "",
    people: String(plan?.brief.people ?? Math.max(1, members)),
    hours: String(plan?.brief.hours ?? 8),
    rubric: "",
    keywords: "",
  };
  const [edited, setForm] = useState<typeof defaults>();
  const form = edited ?? defaults;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);
  const [result, setResult] = useState<{ report: Report; input: typeof form }>();
  const output = useRef<HTMLElement>(null);
  const set = (patch: Partial<typeof form>) => {
    setForm({ ...form, ...patch });
    setError("");
  };
  const dirty = result && result.input !== form;
  async function run(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setForm(form);
    setBusy(true);
    setError("");
    try {
      const { data } = await createClient().auth.getSession();
      if (!data.session) throw Error("Sign in again to check your idea.");
      const res = await fetch(
        (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000") +
          "/api/hackathons/" +
          workspace +
          "/idea-check",
        {
          method: "POST",
          cache: "no-store",
          signal: AbortSignal.timeout(35000),
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + data.session.access_token,
          },
          body: JSON.stringify({
            ...form,
            people: Number(form.people),
            hours: Number(form.hours),
            keywords: form.keywords.trim().replace(/\s+/g, " "),
          }),
        },
      );
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.plan) throw Error(body?.error || "Couldn’t check this idea. Try again.");
      setResult({ report: body, input: form });
      setAdded(false);
      requestAnimationFrame(() => {
        output.current?.focus({ preventScroll: true });
        output.current?.scrollIntoView({ block: "start" });
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t check this idea. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <section className={panel}>
        <header className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#ffebdb] text-[#904014]">
            <Compass size={23} aria-hidden />
          </span>
          <div>
            <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">Idea Reality Check</h2>
            <p className={hint}>
              Find a smaller build, compare public projects and see what the judges still need to hear.
            </p>
          </div>
        </header>
        <form onSubmit={run}>
          {plan && (edited ? <button type="button" className={styles.secondary} disabled={busy} onClick={() => set({...defaults, rubric:form.rubric, keywords:form.keywords})}>Use saved project</button> : <p className="text-sm">Filled from your shared project. Review the stack and time estimate.</p>)}
          <fieldset disabled={busy} className="grid min-w-0 gap-4 md:grid-cols-2">
            {ideas.length > 0 && (
              <label className={field + " md:col-span-2"}>
                Start with an AI project idea
                <select
                  value=""
                  className={styles.field}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const idea = ideas[Number(e.target.value)];
                    set({
                      idea: (idea.title + " — " + idea.tagline).slice(0, 1600),
                      features: idea.wow_factor.slice(0, 800),
                    });
                  }}
                >
                  <option value="">Choose a suggestion or write your own below</option>
                  {ideas.map((i, n) => (
                    <option key={n} value={n}>
                      {i.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className={field}>
              Your core idea
              <textarea
                className={styles.field}
                value={form.idea}
                required
                minLength={8}
                maxLength={1600}
                rows={4}
                onChange={(e) => set({ idea: e.target.value })}
                placeholder="An expense tracker that helps students stay within a weekly budget."
              />
              <span className={hint}>Describe one user, one problem and one outcome.</span>
            </label>
            <label className={field}>
              Extra features
              <textarea
                className={styles.field}
                rows={4}
                maxLength={800}
                value={form.features}
                onChange={(e) => set({ features: e.target.value })}
                placeholder={"Spending charts\nReceipt recognition\nReal-time sharing"}
              />
              <span className={hint}>Optional · Up to 8, one per line in priority order.</span>
            </label>
            <div className="grid min-w-0 grid-cols-2 gap-3">
              <label className={field}>
                People building
                <input
                  className={styles.field}
                  type="number"
                  required
                  min={1}
                  max={30}
                  value={form.people}
                  onChange={(e) => set({ people: e.target.value })}
                />
              </label>
              <label className={field}>
                Hours per person
                <input
                  className={styles.field}
                  type="number"
                  required
                  min={1}
                  max={168}
                  value={form.hours}
                  onChange={(e) => set({ hours: e.target.value })}
                />
              </label>
            </div>
            <label className={field}>
              Team skills
              <input
                className={styles.field}
                value={form.skills}
                onChange={(e) => set({ skills: e.target.value })}
                maxLength={400}
                placeholder="React, Python, maps, API integration"
              />
            </label>
            <label className={field}>
              Judging criteria{" "}
              <span className={hint}>
                Optional · Paste up to 15 criteria, one per line, to replace automatic extraction.
              </span>
              <textarea
                className={styles.field}
                rows={3}
                maxLength={3200}
                value={form.rubric}
                onChange={(e) => set({ rubric: e.target.value })}
                placeholder={"Impact 40%\nInnovation 30%\nTechnical execution 30%"}
              />
            </label>
            <label className={field}>
              Public search keywords{" "}
              <span className={hint}>
                Optional · Only these 2–5 words go to GitHub. Leave blank to use the curated collection only.
              </span>
              <input
                className={styles.field}
                maxLength={64}
                value={form.keywords}
                onChange={(e) => set({ keywords: e.target.value })}
                placeholder="expense tracker"
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2">
              <p className={hint + " flex-[1_1_18rem]"}>
                Adjust the team size and remaining hours before checking. Estimates assume focused time.
              </p>
              <button type="submit" className={styles.primary} disabled={busy || !form.idea.trim()}>
                {busy ? (
                  <LoaderCircle size={18} aria-hidden className="motion-safe:animate-spin" />
                ) : (
                  <BookOpenCheck size={18} aria-hidden />
                )}
                {busy ? "Checking idea…" : result ? "Check again" : "Check my idea"}
                {!busy && <ArrowRight size={16} aria-hidden />}
              </button>
            </div>
          </fieldset>
        </form>
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-900">
            {error}
          </p>
        )}
        {dirty && (
          <p role="status" className="text-sm text-[#85401b]">
            Check again to update your results.
          </p>
        )}
      </section>
      {result && !dirty && (
        <section
          aria-label="Idea check results"
          tabIndex={-1}
          ref={output}
          className="scroll-mt-20 rounded-2xl"
        >
          <Results
            report={result.report}
            added={added}
            save={() => {
              append(toNotes(form.idea, result.report));
              setAdded(true);
            }}
          />
        </section>
      )}
    </div>
  );
}
