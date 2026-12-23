"use client";

import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { ArrowUpRight, Layers3, LoaderCircle, Pencil, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { ToolKey } from "@/lib/feature-guide";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "./ui/dialog";
import styles from "./workspace.module.css";
import GithubImport from "./github-import";

const blank = {
  title: "",
  problem: "",
  solution: "",
  stack: "",
  features: "",
  repository: "",
  deployment: "",
  video: "",
  hours: 8,
  people: 1,
};
type Brief = typeof blank;
type Plan = {
  brief: Brief & { suggested: boolean };
  idea: string;
  pitch: string;
  mvp: string;
  budget: number;
  reserve: number;
  warnings: string[];
  deferred: string[];
  tasks: string[];
  checks: string[];
  matches: { title: string; reasons: string[] }[];
};
type Snapshot = { revision: string | null; plan: Plan | null; addedTasks: number; addedChecks: number };
type Idea = {
  title: string;
  tagline: string;
  tech_stack: string[];
  wow_factor: string;
  feasibility_hours: number;
};
type Selection = { tasks: string[]; checks: string[] };
type Props = {
  workspace: string;
  members: number;
  open: (key: ToolKey) => void;
  refresh: () => Promise<void>;
  children: ReactNode;
};
const Project = createContext<{ plan: Plan | null; start?: (idea: Idea) => void; card?: ReactNode }>({
  plan: null,
});
export const useProjectPlan = () => useContext(Project).plan;
export function ProjectBrief() {
  return useContext(Project).card;
}
export function UseProjectIdea({ idea }: { idea: Idea }) {
  const { start } = useContext(Project);
  return (
    <button
      className="rounded-full bg-[#1b3a47] px-4 py-2 text-sm font-semibold text-white hover:bg-[#305868] disabled:opacity-50"
      disabled={!start}
      onClick={() => start?.(idea)}
    >
      Use this idea
    </button>
  );
}

async function request(workspace: string, body: object, signal?: AbortSignal): Promise<Snapshot> {
  const { data } = await createClient().auth.getSession();
  if (!data.session) throw Error("Sign in again to open the shared project.");
  const result = await fetch(
    (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000") +
      "/api/hackathons/" +
      encodeURIComponent(workspace) +
      "/brief",
    {
      method: "POST",
      cache: "no-store",
      signal,
      headers: { Authorization: "Bearer " + data.session.access_token, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  const value = await result.json();
  if (!result.ok || !("plan" in value)) throw Error(value.error || "Could not load this project. Try again.");
  return value;
}

const links: [ToolKey, string][] = [
  ["idea-check", "Idea check"],
  ["prizes", "Prizes"],
  ["progress", "Progress"],
  ["checklist", "Checklist"],
  ["pitch", "Pitch draft"],
  ["passport", "Passport"],
];
const muted = "text-sm leading-6 text-[#506977]";
const row = "flex flex-wrap items-center gap-2";
export function ProjectProvider({ workspace, members, refresh, open, children }: Props) {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [editing, setEditing] = useState<Brief>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [review, setReview] = useState<Selection>();
  const plan = snapshot?.plan ?? null;
  useEffect(() => {
    const controller = new AbortController();
    request(workspace, { operation: "read" }, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setSnapshot(data);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [workspace]);
  async function run(operation: "read" | "save" | "apply" | "clear", brief?: Brief) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const next = await request(workspace, {
        operation,
        revision: snapshot?.revision,
        brief,
        ...(operation === "apply" ? review : {}),
      });
      setSnapshot(next);
      setEditing(undefined);
      setReview(
        operation === "save" && next.plan ? { tasks: next.plan.tasks, checks: next.plan.checks } : undefined,
      );
      if (operation === "save") {
        setMessage("Project saved. Review suggestions before adding them.");
        open("project");
      }
      if (operation === "apply") {
        setMessage(
          "Added " +
            next.addedTasks +
            " tasks and " +
            next.addedChecks +
            " checklist items. Existing items were skipped.",
        );
        await refresh();
      }
      if (operation === "clear")
        setMessage("Project removed. Existing board items and saved reports were kept.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  function start(idea?: Idea) {
    setError("");
    setMessage("");
    const base = { ...blank, people: Math.min(30, Math.max(1, members)) };
    if (idea)
      setEditing({
        ...base,
        title: idea.title.slice(0, 100),
        solution: idea.tagline.slice(0, 900),
        features: (idea.wow_factor || "").slice(0, 180),
        stack: (idea.tech_stack || []).join(", ").slice(0, 400),
        hours: Math.max(1, Math.min(168, Math.round(idea.feasibility_hours) || 8)),
      });
    else setEditing(plan ? { ...plan.brief, stack: plan.brief.suggested ? "" : plan.brief.stack } : base);
  }
  const feedback = error && (
    <div role="alert" className="space-y-2 text-sm text-[#972f25]">
      {error}{" "}
      <button
        type="button"
        className="font-bold underline"
        disabled={busy}
        onClick={() => {
          if (!editing || window.confirm("Discard these edits and load the latest saved project?"))
            void run("read");
        }}
      >
        Reload project
      </button>
    </div>
  );
  const card = (
    <section className={styles.panel + " space-y-4"} aria-label="Smart Project Workspace">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="hidden rounded-2xl bg-[#193b49] p-3 text-[#ffbe8c] sm:block">
            <Layers3 aria-hidden />
          </span>
          <div>
            <h2 className="text-xl font-extrabold tracking-tight">Smart Project Workspace</h2>
            <p className={muted}>
              {plan
                ? "Shared with your event team. Your saved tool reports stay separate."
                : "Describe your project once to prepare tasks, checks, prize matches and a pitch."}
            </p>
          </div>
        </div>
        {snapshot ? (
          <div className={row}>
            {!plan && (
              <button className={styles.secondary} onClick={() => open("ideas")}>
                <Sparkles size={16} />
                Explore AI ideas
              </button>
            )}
            <button className={styles.primary} disabled={busy} onClick={() => start()}>
              <Pencil size={16} />
              {plan ? "Edit project" : "Set up project"}
            </button>
          </div>
        ) : (
          !error && (
            <span role="status" className={row}>
              <LoaderCircle className="animate-spin" size={18} />
              Loading project…
            </span>
          )
        )}
      </header>
      {!editing && feedback}
      {message && (
        <p role="status" className="text-sm font-semibold text-[#22634b]">
          {message}
        </p>
      )}
      {plan && (
        <>
          <div className={styles.split}>
            <div className="space-y-2 rounded-2xl bg-[#fff4e9] p-5">
              <h3 className="text-lg font-bold">{plan.brief.title}</h3>
              <p className="line-clamp-3 text-sm leading-6">{plan.brief.solution}</p>
              <p className="text-sm">
                <strong>{plan.brief.suggested ? "Suggested stack" : "Stack"}</strong> · {plan.brief.stack}
              </p>
            </div>
            <div className="space-y-2 rounded-2xl bg-[#edf6f1] p-5">
              <h3 className="font-bold">
                {plan.budget}h to build · {plan.reserve}h in reserve
              </h3>
              <p className="text-sm">{plan.mvp}</p>
              {plan.deferred.length > 0 && (
                <p className="text-sm">Save for later · {plan.deferred.join(", ")}</p>
              )}
              {plan.warnings.map((w) => (
                <p key={w} className="text-sm font-semibold">
                  {w}
                </p>
              ))}
              <p className="text-sm">
                <strong>Possible prizes</strong> ·{" "}
                {plan.matches.length
                  ? plan.matches.map((m) => m.title).join(", ")
                  : "No clear matches in the saved event description."}
              </p>
              <p className={muted}>Check eligibility and current rules in Prizes.</p>
            </div>
          </div>
          <div className={row}>
            {links.map(([key, label]) => (
              <button
                key={key}
                onClick={() => open(key)}
                className="inline-flex items-center gap-1 rounded-full border border-[#d6dedf] px-3 py-2 text-sm font-semibold hover:bg-[#edf6f1]"
              >
                {label}
                <ArrowUpRight size={14} />
              </button>
            ))}
          </div>
          <div className="border-t border-[#eee3d9] pt-4">
            {review ? (
              <div className="space-y-4">
                <p className={muted}>
                  Select suggestions to add to the team board. Verify requirements against the organizer’s
                  rules.
                </p>
                <div className={styles.split}>
                  {(["tasks", "checks"] as const).map((key) => (
                    <fieldset key={key} disabled={busy} className="min-w-0 space-y-2">
                      <legend className="mb-2 font-bold">
                        {key === "tasks" ? "Progress tasks" : "Submission checklist"}
                      </legend>
                      {plan[key].map((item) => (
                        <label key={item} className="flex cursor-pointer gap-3 text-sm leading-6">
                          <input
                            type="checkbox"
                            className="mt-1 size-4 shrink-0 accent-[#193b49]"
                            checked={review[key].includes(item)}
                            onChange={(e) =>
                              setReview({
                                ...review,
                                [key]: e.target.checked
                                  ? [...review[key], item]
                                  : review[key].filter((s) => s !== item),
                              })
                            }
                          />
                          {item}
                        </label>
                      ))}
                    </fieldset>
                  ))}
                </div>
                <div className={row}>
                  <button
                    className={styles.primary}
                    disabled={busy || !(review.tasks.length + review.checks.length)}
                    onClick={() => run("apply")}
                  >
                    {busy ? "Working…" : "Add selected to workspace"}
                  </button>
                  <button className={styles.secondary} disabled={busy} onClick={() => setReview(undefined)}>
                    Maybe later
                  </button>
                </div>
              </div>
            ) : (
              <div className={row}>
                <button
                  className={styles.primary}
                  disabled={busy}
                  onClick={() => setReview({ tasks: plan.tasks, checks: plan.checks })}
                >
                  Review {plan.tasks.length} tasks and {plan.checks.length} checks
                </button>
                <button
                  className="p-2 text-sm font-semibold underline"
                  disabled={busy}
                  onClick={() => run("read")}
                >
                  Refresh project
                </button>
                <button
                  className="ml-auto p-2 text-sm text-[#972f25]"
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Remove the shared project for everyone? Board items and existing reports will stay.",
                      )
                    )
                      void run("clear");
                  }}
                >
                  Remove project
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
  return (
    <Project.Provider value={{ plan, start: snapshot && !busy ? start : undefined, card }}>
      {children}
      <Dialog
        open={!!editing}
        onOpenChange={(v) => {
          if (!v && !busy) {
            setEditing(undefined);
            setError("");
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[94vw] max-w-2xl overflow-y-auto rounded-3xl bg-white text-[#193b49] sm:rounded-3xl">
          <DialogTitle>{plan ? "Update shared project" : "Set up your project"}</DialogTitle>
          <DialogDescription>
            Saving {plan ? "replaces the current brief" : "shares the brief"} with your event team. Only use
            public links. Nothing is submitted or published.
          </DialogDescription>
          {editing && (
            <form
              className={styles.form}
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                void run("save", {
                  ...editing,
                  ...Object.fromEntries(data),
                  people: Number(data.get("people")),
                  hours: Number(data.get("hours")),
                });
              }}
            >
              <GithubImport workspace={workspace} />
              <label>
                Project title
                <input
                  required
                  name="title"
                  maxLength={100}
                  defaultValue={editing.title}
                  className={styles.field}
                  placeholder="Campus compass"
                />
              </label>
              <label>
                What will you build?
                <textarea
                  required
                  name="solution"
                  minLength={8}
                  maxLength={900}
                  defaultValue={editing.solution}
                  className={styles.field}
                  placeholder="A map that shows students a step-free route to class."
                />
              </label>
              <label>
                Problem to solve (optional)
                <textarea
                  name="problem"
                  maxLength={550}
                  defaultValue={editing.problem}
                  className={styles.field}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(["people", "hours"] as const).map((key) => (
                  <label key={key}>
                    {key === "people" ? "Team size" : "Hours per person"}
                    <input
                      type="number"
                      min={1}
                      max={key === "people" ? 30 : 168}
                      required
                      name={key}
                      defaultValue={editing[key]}
                      className={styles.field}
                    />
                  </label>
                ))}
              </div>
              <label>
                Tech stack (optional)
                <input
                  name="stack"
                  maxLength={400}
                  defaultValue={editing.stack}
                  className={styles.field}
                  placeholder="Leave blank for a suggestion"
                />
              </label>
              <label>
                Extra features in priority order (optional)
                <textarea
                  name="features"
                  maxLength={800}
                  defaultValue={editing.features}
                  className={styles.field}
                  placeholder="One per line, up to eight features"
                />
              </label>
              <details open={!!(editing.repository || editing.deployment || editing.video)}>
                <summary className="cursor-pointer text-sm font-bold">
                  Public links for Submission Guardian
                </summary>
                <div className={styles.form + " mt-3"}>
                  {(["repository", "deployment", "video"] as const).map((key, i) => (
                    <label key={key}>
                      {["Repository", "Live demo", "Demo video"][i]}
                      <input
                        type="url"
                        name={key}
                        maxLength={1024}
                        className={styles.field}
                        defaultValue={editing[key]}
                        placeholder="https://"
                      />
                    </label>
                  ))}
                </div>
              </details>
              {feedback}
              <button className={styles.primary} disabled={busy}>
                {busy ? "Saving…" : "Save project"}
              </button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Project.Provider>
  );
}
