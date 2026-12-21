"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { BookOpen, ExternalLink, FilePenLine, History, LoaderCircle, Search, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { safeWebUrl } from "@/lib/urls";
import styles from "./workspace.module.css";

type Project = { title: string; url: string; awards: string[]; tags: string[]; summary: string };
type Criteria = { url: string; items: string[] };
type Edition = {
  name: string;
  ended: string;
  sources: string[];
  criteria: Criteria[];
  projects: Project[];
  gallery?: string;
};
type Report = {
  current: Criteria;
  editions: Edition[];
  notices: string[];
  reason: "first" | "ambiguous" | null;
  projects: number;
  awarded: number;
  tagged: number;
  technologies: { name: string; count: number }[];
};
const panel = styles.panel + " space-y-4";
const muted = "text-sm leading-6 text-[#516875]";
function Source({ url, children }: { url: string; children: ReactNode }) {
  const href = safeWebUrl(url);
  return href ? (
    <a
      className="inline-flex max-w-full items-center gap-1 text-sm font-bold text-[#904615] underline decoration-[#e4b795] underline-offset-4 hover:decoration-current"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      referrerPolicy="no-referrer"
    >
      {children}
      <ExternalLink size={14} className="shrink-0" aria-hidden />
    </a>
  ) : null;
}
function CriteriaList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5 text-sm leading-6 marker:text-[#b3561c]">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
function Materials({ report }: { report: Report }) {
  const { current, technologies, tagged, projects } = report;
  return (
    <aside className="min-w-0 space-y-5">
      <section className={panel}>
        <h3 className="text-lg font-bold">Current judging criteria</h3>
        {current.items.length ? (
          <>
            <p className={muted}>From the saved event description</p>
            <CriteriaList items={current.items} />
          </>
        ) : (
          <p className={muted}>
            No judging criteria found in the saved description. Check the current rules before planning your
            demo.
          </p>
        )}
        <Source url={current.url}>Event website</Source>
      </section>
      <section className={panel}>
        <h3 className="text-lg font-bold">Technologies used</h3>
        {!tagged ? (
          <p className={muted}>No project technology tags found.</p>
        ) : (
          <>
            <p className={muted}>
              {tagged} of {projects} projects include tags. Each bar counts distinct projects in that tagged
              sample.
            </p>
            {technologies.slice(0, 6).map((t) => (
              <div key={t.name}>
                <div className="mb-1 flex justify-between gap-3 text-sm">
                  <strong>{t.name}</strong>
                  <span className="shrink-0 tabular-nums">
                    {t.count} of {tagged}
                  </span>
                </div>
                <div aria-hidden className="h-1.5 rounded-full bg-[#f3e9df]">
                  <div
                    className="h-full rounded-full bg-[#23715d]"
                    style={{ width: (100 * t.count) / tagged + "%" }}
                  />
                </div>
              </div>
            ))}
            {technologies.length > 6 && (
              <details>
                <summary className="cursor-pointer text-sm font-bold">
                  More tags ({technologies.length - 6})
                </summary>
                <ul className="mt-2 space-y-1 text-sm">
                  {technologies.slice(6).map((t) => (
                    <li key={t.name} className="flex justify-between gap-3">
                      <span>{t.name}</span>
                      <span className="shrink-0">
                        {t.count} of {tagged}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </section>
    </aside>
  );
}

export default function Intelligence({
  workspace,
  append,
}: {
  workspace: string;
  append: (text: string) => void;
}) {
  const [links, setLinks] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<Report>();
  const [added, setAdded] = useState("");
  async function research(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setAdded("");
    setReport(undefined);
    try {
      const { data } = await createClient().auth.getSession();
      if (!data.session) {
        setError("Sign in again to research past editions.");
        return;
      }
      const response = await fetch(
        (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000") +
          "/api/hackathons/" +
          workspace +
          "/intelligence",
        {
          method: "POST",
          cache: "no-store",
          signal: AbortSignal.timeout(30000),
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + data.session.access_token,
          },
          body: JSON.stringify({
            projects: links
              .split("\n")
              .map((x) => x.trim())
              .filter(Boolean),
          }),
        },
      );
      if (!response.ok) {
        if (response.status === 422 || response.status === 429) {
          setError((await response.json()).error);
          return;
        }
        throw Error();
      }
      setReport(await response.json());
    } catch {
      setError("Couldn’t check past editions. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const withCriteria = report?.editions.filter((e) => e.criteria.length).length || 0;
  return (
    <div className="space-y-5">
      <form onSubmit={research} className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="hidden rounded-2xl bg-[#ffecdc] p-3 text-[#984718] sm:block">
              <History aria-hidden />
            </div>
            <div>
              <h2 className="text-xl font-bold">Hackathon Intelligence</h2>
              <p className={muted}>
                Explore past projects, awards and judging criteria before choosing your approach.
              </p>
            </div>
          </div>
          <button type="submit" disabled={busy} className={styles.primary}>
            {busy ? (
              <LoaderCircle size={18} aria-hidden className="motion-safe:animate-spin" />
            ) : (
              <Search size={18} aria-hidden />
            )}
            {busy ? "Checking sources…" : report ? "Refresh research" : "Research past editions"}
          </button>
        </div>
        <details className="border-t border-[#f0e5dc] pt-3">
          <summary className="cursor-pointer py-1 text-sm font-bold">Include public project links</summary>
          <label className="mt-3 block text-sm">
            Add up to three Devfolio project links, one per line. Only matching past editions appear in this
            report.
            <textarea
              rows={3}
              className={styles.field + " mt-2"}
              maxLength={3072}
              placeholder="https://devfolio.co/projects/…"
              disabled={busy}
              value={links}
              onChange={(e) => setLinks(e.target.value)}
            />
          </label>
        </details>
        {busy && (
          <p role="status" className={muted}>
            Looking for completed editions and checking project sources…
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm font-semibold text-red-800">
            {error}
          </p>
        )}
        {report && (
          <>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Research sample">
              {[
                [report.editions.length, report.editions.length === 1 ? "Past edition" : "Past editions"],
                [report.projects, report.projects === 1 ? "Project" : "Projects"],
                [report.awarded, report.awarded === 1 ? "Awarded project" : "Awarded projects"],
                [withCriteria, withCriteria === 1 ? "Edition with criteria" : "Editions with criteria"],
              ].map(([value, label]) => (
                <div
                  key={label}
                  className="flex flex-col-reverse justify-end rounded-2xl bg-[#fff7ee] px-4 py-3"
                >
                  <dt className={muted}>{label}</dt>
                  <dd className="text-2xl font-bold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            <p className={muted} role="status">
              Sample from HackTrack’s public directory and linked Devfolio pages. Counts cover only the
              sources found. Missing awards don’t imply that a project lost.
            </p>
            {report.notices.map((n) => (
              <p key={n} className="text-sm text-[#834416]">
                {n}
              </p>
            ))}
          </>
        )}
      </form>
      {report && (
        <div className={styles.overview}>
          <div className="min-w-0 space-y-5">
            {!report.editions.length && (
              <section className={panel}>
                <BookOpen aria-hidden className="text-[#a54d16]" />
                <h3 className="text-lg font-bold">No confirmed past editions</h3>
                <p className={muted}>
                  {report.reason === "first"
                    ? "This event is described as a first edition. No past results were assigned."
                    : report.reason === "ambiguous"
                      ? "The event name is too broad to identify a series."
                      : "We couldn’t confirm an earlier event with the same series name and a past end date. Check the event name, edition number and start date."}
                </p>
              </section>
            )}
            {report.editions.map((ed) => (
              <section key={ed.sources[0]} className={panel}>
                <header className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-bold">{ed.name}</h3>
                    <p className={muted}>
                      Ended{" "}
                      {new Date(ed.ended).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        timeZone: "UTC",
                      })}{" "}
                      · {ed.projects.length} {ed.projects.length === 1 ? "project" : "projects"} in sample
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {ed.sources.map((s, i) => (
                      <Source url={s} key={s}>
                        {ed.sources.length === 1 ? "Edition source" : "Source " + (i + 1)}
                      </Source>
                    ))}
                    {ed.gallery && <Source url={ed.gallery}>Project gallery</Source>}
                  </div>
                </header>
                <div className="space-y-2 rounded-xl bg-[#f5f8f8] p-4">
                  <h4 className="text-sm font-bold">Past judging criteria</h4>
                  {ed.criteria.length ? (
                    ed.criteria.map((c) => (
                      <div key={c.url}>
                        <CriteriaList items={c.items} />
                        <Source url={c.url}>Criteria source</Source>
                      </div>
                    ))
                  ) : (
                    <p className={muted}>No labeled criteria found for this edition.</p>
                  )}
                </div>
                {!ed.projects.length && (
                  <p className={muted}>No linked projects or award records found for this edition.</p>
                )}
                {ed.projects.map((p) => (
                  <article key={p.url} className="space-y-3 border-t border-[#eddfd4] pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h4 className="text-lg font-bold">{p.title}</h4>
                      <Source url={p.url}>Project source</Source>
                    </div>
                    {p.summary && <p className={muted}>{p.summary}</p>}
                    {p.awards.length ? (
                      <div className="flex flex-wrap gap-2">
                        {p.awards.map((a) => (
                          <span
                            key={a}
                            className="inline-flex items-center gap-2 rounded-lg bg-[#fff0d9] px-3 py-1.5 text-sm font-bold text-[#834416]"
                          >
                            <Trophy size={16} aria-hidden className="shrink-0" />
                            {a}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className={muted}>No award documented in this sample.</p>
                    )}
                    {p.tags.length ? (
                      <ul className="flex flex-wrap gap-1.5" aria-label="Project technologies">
                        {p.tags.map((t) => (
                          <li key={t} className="rounded-lg bg-[#eaf5ee] px-2.5 py-1 text-sm text-[#235846]">
                            {t}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className={muted}>Technology tags unavailable.</p>
                    )}
                    <button
                      className={styles.secondary}
                      type="button"
                      onClick={() => {
                        append(
                          [
                            ed.name + " — " + p.title,
                            p.summary,
                            ...p.awards,
                            p.tags.join(", "),
                            p.url,
                            ed.sources[0],
                          ]
                            .filter(Boolean)
                            .join("\n"),
                        );
                        setAdded(p.url);
                      }}
                    >
                      <FilePenLine size={16} aria-hidden />
                      Add reference to notes
                    </button>
                    {added === p.url && (
                      <p role="status" className={muted}>
                        Added to your draft. Open Notes to review and save.
                      </p>
                    )}
                  </article>
                ))}
              </section>
            ))}
          </div>
          <Materials report={report} />
        </div>
      )}
    </div>
  );
}
