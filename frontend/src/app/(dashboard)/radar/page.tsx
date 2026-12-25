"use client";
import { DashboardPage } from "@/components/dashboard-page";
import layout from "@/components/dashboard-page.module.css";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  BellRing,
  ArrowUpRight,
  Search,
  SlidersHorizontal,
  LoaderCircle,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import LoadingState from "@/components/loading-state";
import styles from "@/components/workspace.module.css";

const empty = {
  audience: "any",
  format: "any",
  city: "",
  travel: "any",
  fee: "any",
  team: "",
  dateField: "start",
  from: "",
  until: "",
  topics: "",
  exclude: "",
};
type Filters = typeof empty;
type Match = {
  id: string;
  name: string;
  platform: string | null;
  url: string;
  start: string;
  deadline: string;
  missing: string[];
  checks: string[];
  travel: string;
  fee: string;
  format: string;
};
type SearchResult = { filters: Filters; results: Match[] };
type Saved = SearchResult & { version: string; checked_at: string };
const examples = [
  "Free online hackathons for students",
  "AI events in Bengaluru for a team of 3",
  "In-person events with travel support next month",
];
const label = "grid min-w-0 content-start gap-1.5 text-sm font-bold";
const hint = "text-sm leading-relaxed text-[#4a6270]";
const panel = styles.panel + " space-y-4";
const date = (d: string) =>
  new Date(d.slice(0, 10) + "T00:00:00Z").toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

async function request<T>(path = "", body?: object, method = body ? "POST" : "GET"): Promise<T> {
  const { data } = await createClient().auth.getSession();
  if (!data.session) throw Error("Sign in again to use your radar.");
  const res = await fetch(
    (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000") + "/api/radar" + path,
    {
      method,
      cache: "no-store",
      headers: { Authorization: "Bearer " + data.session.access_token, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30000),
    },
  );
  const value = await res.json().catch(() => undefined);
  if (!res.ok || value === undefined) throw Error(value?.error || "Couldn’t reach Radar. Try again.");
  return value;
}

function EventCard({ event: e }: { event: Match }) {
  const unsure = e.missing.length > 0;
  return (
    <article className={styles.panel + " flex min-w-0 flex-col gap-3"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold text-[#526672]">{e.platform || "Hackathon"}</span>
        <span
          className={
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold " +
            (unsure ? "bg-[#fff0dc] text-[#834119]" : "bg-[#def3e9] text-[#185b40]")
          }
        >
          {unsure ? <HelpCircle size={15} aria-hidden /> : <CheckCircle2 size={15} aria-hidden />}
          {unsure ? "Needs verification" : "Matches filters"}
        </span>
      </div>
      <h3 className="font-display text-xl font-bold leading-snug">{e.name}</h3>
      <div className={hint}>
        {e.start && <p>Starts {date(e.start)}</p>}
        {e.deadline && <p>Register by {date(e.deadline)}</p>}
        {!e.start && !e.deadline && <p>Dates unconfirmed</p>}
      </div>
      {e.checks.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {e.checks.map((c) => (
            <span
              key={c}
              className="rounded-lg bg-[#f2f6f5] px-2 py-1 text-xs font-bold capitalize text-[#305663]"
            >
              {c}
            </span>
          ))}
        </div>
      )}
      <p className={hint}>
        Travel support {e.travel === "unknown" ? "unknown" : e.travel === "yes" ? "offered" : "unavailable"} ·{" "}
        {e.fee === "unknown" ? "Fee unknown" : e.fee === "free" ? "Free entry" : "Paid entry"}
      </p>
      {unsure && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-[#784013]">
          Verify {e.missing.join(", ")} with the organizer.
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-[#efe3da] pt-4">
        <a href={e.url} target="_blank" rel="noopener noreferrer" className={styles.primary}>
          Event website
          <ArrowUpRight size={16} aria-hidden />
        </a>
        <Link
          className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-[#793c17] underline"
          href={"/discover?search=" + encodeURIComponent(e.name)}
        >
          Find in Discover
          <ArrowRight size={15} aria-hidden />
        </Link>
      </div>
    </article>
  );
}

export default function RadarPage() {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [filters, setFilters] = useState(empty);
  const [parsedText, setParsedText] = useState("");
  const [text, setText] = useState("");
  const [results, setResults] = useState<Match[] | null>(null);
  const [busy, setBusy] = useState("loading");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const [stopping, setStopping] = useState(false);
  const [review, setReview] = useState(false);
  const [limit, setLimit] = useState(8);
  const output = useRef<HTMLElement>(null);
  const editor = useRef<HTMLFieldSetElement>(null);
  const advanced = useRef<HTMLDetailsElement>(null);
  function revealExtra(next: Filters) {
    if (advanced.current && (next.from || next.until || next.topics || next.exclude || next.dateField !== "start")) {
      advanced.current.open = true;
    }
  }
  function show(data: SearchResult) {
    setFilters(data.filters);
    setResults(data.results);
    setLimit(8);
    setReview(data.results.length > 0 && data.results.every((x) => x.missing.length > 0));
  }
  useEffect(() => {
    let active = true;
    request<Saved | null>()
      .then((data) => {
        if (!active) return;
        setSaved(data);
        if (data) show(data);
        else {
          setFilters(empty);
          setResults(null);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setBusy("");
      });
    return () => {
      active = false;
    };
  }, [reload]);
  function change(next: Partial<Filters>) {
    setFilters((prev) => ({ ...prev, ...next }));
    setResults(null);
    setError("");
    setNotice("");
    setStopping(false);
  }
  function fill(value: string) {
    setText(value);
    if (!value) setParsedText("");
    setNotice("");
    setError("");
  }
  async function action(job: "parse" | "preview" | "save" | "stop", example?: string) {
    if (busy) return;
    setBusy(job);
    setNotice("");
    setError("");
    try {
      if (job === "stop") {
        await request("", { version: saved?.version }, "DELETE");
        setSaved(null);
        setStopping(false);
        setResults(null);
        setNotice("Radar stopped. Your saved search was removed.");
      } else if (job === "parse") {
        const parsed = await request<Filters>("/parse", { text: example || text });
        setParsedText(example || text);
        change(parsed);
        revealExtra(parsed);
        setNotice("Review the filters below. Add anything we missed before previewing.");
        requestAnimationFrame(() => editor.current?.scrollIntoView({ block: "nearest" }));
      } else {
        const data = await request<Saved>("/" + job, { filters, version: saved?.version });
        show(data);
        if (job === "save") {
          setSaved(data);
          setNotice("Radar saved. Only future matches will trigger notifications.");
        }
        requestAnimationFrame(() => {
          output.current?.focus({ preventScroll: true });
          output.current?.scrollIntoView({ block: "start" });
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed. Try again.");
    } finally {
      setBusy("");
    }
  }
  function select(key: keyof Filters, name: string, options: Record<string, string>) {
    return (
      <label className={label}>
        {name}
        <select
          className={styles.field}
          value={filters[key]}
          onChange={(e) => change({ [key]: e.target.value })}
        >
          {Object.entries(options).map(([value, title]) => (
            <option key={value} value={value}>
              {title}
            </option>
          ))}
        </select>
      </label>
    );
  }
  function input(key: keyof Filters, name: string, placeholder = "", type = "text") {
    return (
      <label className={label}>
        {name}
        <input
          className={styles.field}
          type={type}
          maxLength={120}
          min={type === "number" ? 1 : undefined}
          max={type === "number" ? 30 : undefined}
          placeholder={placeholder}
          value={filters[key]}
          onChange={(e) => change({ [key]: e.target.value })}
        />
      </label>
    );
  }
  const count = results?.filter((e) => !e.missing.length).length || 0;
  const uncertain = (results?.length || 0) - count;
  const shown = results?.filter((e) => Boolean(e.missing.length) === review) || [];
  const changed =
    !saved ||
    Object.keys(empty).some((k) => saved.filters[k as keyof Filters] !== filters[k as keyof Filters]);

  const typed = text.trim() !== "" && text !== parsedText;
  if (busy === "loading") return <LoadingState label="Loading your radar" />;
  return (
    <DashboardPage title="Personal Opportunity Radar" subtitle="Describe your ideal hackathon, preview matches and save alerts for new events."
      action={saved && (
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-[#def3e9] px-3 py-2 text-sm font-bold text-[#185b40]">
              Alerts on
            </span>
            <button disabled={!!busy} className={styles.secondary} onClick={() => setStopping(!stopping)}>
              {stopping ? "Cancel" : "Stop alerts"}
            </button>
          </div>
      )}>
      {stopping && (
        <div className={panel}>
          <p>
            Remove your saved filters and stop new alerts? Existing notifications will stay in your inbox.
          </p>
          <button className={styles.primary} disabled={!!busy} onClick={() => action("stop")}>
            Remove saved radar
          </button>
        </div>
      )}
      <div className={layout.sheet}>
      <section className="space-y-3">
        <label className={label}>
          <span className="text-lg font-bold">What are you looking for?</span>
          <textarea
            className={styles.field}
            rows={2}
            maxLength={500}
            value={text}
            disabled={!!busy}
            onChange={(e) => fill(e.target.value)}
            placeholder="Free online AI hackathons for college students with teams of 3 next month"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {examples.map((example) => (
            <button
              key={example}
              disabled={!!busy}
              className="min-h-10 rounded-[10px] bg-[#edf6f0] px-3 text-left text-sm font-medium text-[#225d43] hover:bg-[#dcefe3]"
              onClick={() => fill(example)}
            >
              {example}
            </button>
          ))}
          <button
            className={styles.primary + " sm:ml-auto"}
            disabled={!!busy || !text.trim()}
            onClick={() => action("parse")}
          >
            <SlidersHorizontal size={17} aria-hidden />
            Apply request
          </button>
        </div>
        {typed && (
          <p className={hint}>
            Apply your request to replace the filters below, or clear the text to edit them directly.
          </p>
        )}
      </section>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void action("preview");
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Your filters</h2>
          <div className="flex gap-4">
            {saved && changed && (
              <button
                type="button"
                className="min-h-10 text-sm font-bold underline"
                disabled={!!busy}
                onClick={() => {
                  show(saved);
                  revealExtra(saved.filters);
                  fill("");
                }}
              >
                Restore saved
              </button>
            )}
            <button
              type="button"
              disabled={!!busy}
              className="min-h-10 text-sm font-bold text-[#843e18] underline"
              onClick={() => {
                change(empty);
                fill("");
              }}
            >
              Clear filters
            </button>
          </div>
        </div>
        <fieldset ref={editor} className={layout.filters} disabled={!!busy}>
          {select("audience", "Eligibility", {
            any: "Any audience",
            student: "Student",
            college: "College student",
            school: "High school student",
            professional: "Professional",
            everyone: "Open to everyone",
          })}
          {input("team", "Team size", "Any size", "number")}
          {select("format", "Format", {
            any: "Any format",
            online: "Online",
            "in-person": "In person",
            hybrid: "Hybrid",
          })}
          {input("city", "Location mentions", "Pune, Bengaluru")}
          {select("fee", "Entry fee", { any: "Any fee", free: "Free only", paid: "Paid only" })}
          {select("travel", "Travel support", {
            any: "No preference",
            yes: "Support offered",
            no: "Explicitly unavailable",
          })}
        </fieldset>
        <details ref={advanced} open={Boolean(saved && (saved.filters.from || saved.filters.until || saved.filters.topics || saved.filters.exclude || saved.filters.dateField !== "start"))}>
          <summary className={layout.disclosure + " border-t border-[#eadfd2]"}>Dates and keywords</summary>
          <fieldset disabled={!!busy} className={layout.filters}>
          {select("dateField", "Date to check", {
            start: "Event start",
            registration: "Registration deadline",
          })}
          {input("from", "From", "", "date")}
          {input("until", "Through", "", "date")}
          {input("topics", "Any of these topics", "AI, climate, fintech")}
          {input("exclude", "Exclude keywords", "Web3, blockchain")}
          </fieldset>
          <p className={hint + " mt-3"}>Separate keywords with commas. Dates include both endpoints in UTC.</p>
        </details>
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={!!busy || typed} type="submit" className={styles.secondary}>
            <Search size={17} aria-hidden />
            Preview matches
          </button>
          <button
            type="button"
            className={styles.primary}
            disabled={!!busy || typed || results === null || !changed}
            onClick={() => action("save")}
          >
            <BellRing size={17} aria-hidden />
            {saved ? "Update saved radar" : "Save and enable alerts"}
          </button>
          {busy && (
            <span role="status" className="inline-flex items-center gap-2 text-sm">
              <LoaderCircle className="motion-safe:animate-spin" size={18} aria-hidden />
              Checking…
            </span>
          )}
        </div>
        <p className={hint}>
          {saved
            ? "Last saved search check " +
              new Date(saved.checked_at).toLocaleString() +
              ". " +
              (changed ? "Your saved filters remain active until updated. " : "")
            : "Preview before saving. "}
          Radar checks every 30 minutes. Only new matches appear in{" "}
          <Link href="/notifications" className="font-bold underline">
            Notifications
          </Link>
          . Events with missing required details stay silent.
        </p>
      </form>
      </div>
      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">
          {error}{" "}
          <button
            className="min-h-10 font-bold underline"
            onClick={() => {
              setError("");
              setBusy("loading");
              setReload((n) => n + 1);
              fill("");
              setStopping(false);
            }}
          >
            Reload saved filters
          </button>
        </div>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-[#e3f5ec] p-4 text-sm font-semibold text-[#19533e]">
          {notice}
        </p>
      )}
      {results && (
        <section
          ref={output}
          tabIndex={-1}
          aria-label="Radar results"
          className="scroll-mt-24 space-y-4 rounded-2xl"
        >
          <div className={layout.bar + " border-b border-[#eadfd2]"}>
            {[false, true].map((mode) => (
              <button
                key={String(mode)}
                type="button"
                aria-pressed={review === mode}
                onClick={() => {
                  setReview(mode);
                  setLimit(8);
                }}
              >
                {mode ? "Needs verification" : "Matches"} ({mode ? uncertain : count})
              </button>
            ))}
          </div>
          {!shown.length ? (
            <div className={panel}>
              <h3 className="font-bold">{review ? "No uncertain results" : "No matches yet"}</h3>
              <p className={hint}>Try fewer filters or save this search for future events.</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {shown.slice(0, limit).map((e) => (
                <EventCard key={e.id} event={e} />
              ))}
            </div>
          )}
          {shown.length > limit && (
            <button className={styles.secondary} onClick={() => setLimit((n) => n + 8)}>
              Show more events
            </button>
          )}
        </section>
      )}
    </DashboardPage>
  );
}
