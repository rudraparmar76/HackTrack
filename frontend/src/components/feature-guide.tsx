"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  Lightbulb,
  Map,
  PlayCircle,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";
import { groups, matches, findTool, type ToolKey } from "@/lib/feature-guide";
import styles from "./workspace.module.css";

type EventChoice = { id: string; name: string };
type Props = {
  startWithTour?: boolean;
  events?: EventChoice[];
  workspace?: EventChoice;
  account?: string;
  recommended?: ToolKey;
  onPick?: (key: ToolKey) => void;
  query?: string;
};
const muted = "text-sm leading-6 text-[#506672]";
const row = "flex flex-wrap items-center gap-2";
const steps = [
  {
    title: "Start with one event",
    text: "Choose Track in Discover or paste an event link in Track New. Tracking saves a workspace. Register separately on the organizer’s site.",
    icon: Compass,
    action: "Browse events",
    key: "discover",
  },
  {
    title: "Choose what to build",
    text: "In your workspace, check past winners in Intelligence. Add a problem statement in Overview for AI project ideas, then use Idea check to see what fits your time.",
    icon: Lightbulb,
    action: "Research past events",
    key: "intelligence",
  },
  {
    title: "Get ready to submit",
    text: "Run Submission Guardian in Checklist. Rehearse in Pitch practice and use War Room to protect upload time. After submitting, share the result with Passport.",
    icon: ShieldCheck,
    action: "Open submission checks",
    key: "checklist",
  },
] as const;

const hidden = new Set<string>();
function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("hacktrack-tips", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("hacktrack-tips", callback);
  };
}
function useTips(account?: string) {
  const key = "hacktrack.tips.v1." + account;
  const off = useSyncExternalStore(
    subscribe,
    () => {
      if (!account) return true;
      try {
        return localStorage.getItem(key) === "off";
      } catch {
        return hidden.has(key);
      }
    },
    () => true,
  );
  function toggle() {
    if (!account) return;
    if (off) hidden.delete(key);
    else hidden.add(key);
    try {
      if (off) localStorage.removeItem(key);
      else localStorage.setItem(key, "off");
    } catch {}
    window.dispatchEvent(new Event("hacktrack-tips"));
  }
  return { off, toggle };
}

export function WorkspaceTip({
  account,
  recommended,
  onPick,
}: Required<Pick<Props, "account" | "recommended" | "onPick">>) {
  const { off, toggle } = useTips(account);
  const tool = findTool(recommended)!;
  if (off || recommended === "overview") return null;
  return (
    <aside
      aria-label="Suggested next step"
      className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#c3dfd0] bg-[#eff9f3] p-4 text-[#214c3e]"
    >
      <tool.icon size={22} aria-hidden />
      <div className="min-w-0 flex-1 basis-52">
        <h2 className="text-sm font-bold">Try next · {tool.title}</h2>
        <p className={muted}>{tool.detail}</p>
      </div>
      <button className={styles.primary} onClick={() => onPick(recommended)}>
        Open tool <ArrowRight size={15} />
      </button>
      <button
        aria-label="Hide suggestions"
        title="Restore suggestions from Feature guide"
        className={styles.action}
        onClick={toggle}
      >
        <X size={17} />
      </button>
    </aside>
  );
}

export function FirstVisit() {
  return (
    <section aria-labelledby="welcome-heading" className={styles.panel + " !p-0 overflow-hidden"}>
      <div className="flex flex-wrap items-center justify-between gap-6 bg-[#1b3a47] px-6 py-8 sm:p-10">
        <div className="max-w-lg space-y-4">
          <p className="flex items-center gap-2 text-sm font-bold text-[#ffcca4]">
            <Compass size={18} />
            Welcome to HackTrack
          </p>
          <h2 id="welcome-heading" className="text-3xl font-bold leading-tight !text-white">
            Track your first hackathon
          </h2>
          <p className="leading-7 text-[#e4f0f1]">
            Find an event or bring your own link. You’ll get a workspace for your team, project and deadlines.
          </p>
          <div className={row}>
            <Link
              href="/discover"
              className={styles.primary + " !bg-[#ffbc8a] !text-[#173845] hover:!bg-[#ffd3b0]"}
            >
              Browse hackathons <ArrowRight size={16} />
            </Link>
            <Link href="/hackathon/new" className={styles.secondary}>
              I have an event
            </Link>
          </div>
          <p className="text-sm text-[#cde0e4]">
            Tracking saves the event here. Register on the organizer’s site.
          </p>
        </div>
        <div className="min-w-0 flex-1 basis-56 rounded-2xl bg-white/10 p-5 text-white sm:max-w-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-[#ffcca4]">How it works</p>
            <FeatureGuide events={[]} startWithTour />
          </div>
          <ol className="space-y-4">
            {steps.map((step, i) => (
              <li key={step.key} className="flex items-center gap-3 text-sm font-semibold">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/15 text-[#ffdcbd]">
                  {i + 1}
                </span>
                {step.title}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 p-6">
        <div>
          <h3 className="font-bold">Still looking for a good fit?</h3>
          <p className={muted}>Tell Opportunity Radar what you want and preview matching events.</p>
        </div>
        <Link href="/radar" className={styles.secondary}>
          Try Opportunity Radar <ArrowRight size={16} />
        </Link>
      </div>
    </section>
  );
}

export default function FeatureGuide({
  events,
  workspace,
  onPick,
  account,
  recommended,
  startWithTour,
  query = "",
}: Props) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState("");
  const [loaded, setLoaded] = useState<EventChoice[]>();
  const [failed, setFailed] = useState(false);
  const [group, setGroup] = useState(0);
  const [search, setSearch] = useState("");
  const [tour, setTour] = useState<number | null>(null);
  const [locked, setLocked] = useState<ToolKey>();
  const { off, toggle } = useTips(account);
  const selecting = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const choices = events ?? loaded;
  const event = workspace ?? choices?.find((e) => e.id === selected) ?? choices?.[0];
  const results = matches(search, group);

  // Help has no event data. Load choices only when the user opens the guide.
  useEffect(() => {
    if (!open || workspace || events) return;
    const abort = new AbortController();
    async function read() {
      const { data } = await createClient().auth.getSession();
      if (!data.session) throw Error();
      const response = await fetch(
        (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000") + "/api/hackathons",
        {
          headers: { Authorization: "Bearer " + data.session.access_token },
          signal: abort.signal,
          cache: "no-store",
        },
      );
      if (!response.ok) throw Error();
      const rows: EventChoice[] = await response.json();
      if (!abort.signal.aborted) setLoaded(rows.map(({ id, name }) => ({ id, name })));
    }
    read().catch(() => {
      if (!abort.signal.aborted) setFailed(true);
    });
    return () => abort.abort();
  }, [open, workspace, events]);
  function show(value: boolean) {
    if (value) {
      selecting.current = false;
      setGroup(findTool(recommended || null)?.group ?? 0);
      setTour(startWithTour ? 0 : null);
      setSearch(query);
      setLocked(undefined);
      setFailed(false);
      setLoaded(undefined);
    }
    setOpen(value);
  }
  function pick(key: ToolKey) {
    if (!event) {
      setLocked(key);
      return;
    }
    selecting.current = true;
    setOpen(false);
    onPick?.(key);
  }
  function action(key: ToolKey, text: string, compact = false) {
    const tool = findTool(key)!;
    const href =
      tool.path ||
      (!workspace && event ? "/hackathon/" + encodeURIComponent(event.id) + "?tool=" + key : null);
    const content = compact ? (
      <>
        {text}
        <ArrowRight size={16} />
      </>
    ) : (
      <>
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff0e3] text-[#914014]">
          <tool.icon size={19} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">{text}</span>
          <span className={"block " + muted}>{tool.detail}</span>
        </span>
        <ChevronRight size={17} className="shrink-0" />
      </>
    );
    const css = compact
      ? styles.primary
      : "flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-[#fff8f2] focus-visible:bg-[#fff8f2]";
    return href ? (
      <Link prefetch={false} key={key} href={href} onClick={() => setOpen(false)} className={css}>
        {content}
      </Link>
    ) : (
      <button type="button" key={key} className={css} onClick={() => pick(key)}>
        {content}
      </button>
    );
  }
  const step = tour === null ? null : steps[tour];
  return (
    <Dialog open={open} onOpenChange={show}>
      <DialogTrigger asChild>
        {startWithTour ? (
          <button className={row + " min-h-11 text-sm font-bold text-white underline underline-offset-4"}>
            <Map size={16} />
            Quick tour
          </button>
        ) : (
          <button className={styles.secondary}>
            <BookOpen size={17} />
            {query.trim() ? "Search features" : "Feature guide"}
          </button>
        )}
      </DialogTrigger>
      <DialogContent
        className="flex max-h-[90dvh] w-[94vw] max-w-xl flex-col gap-3 overflow-y-auto rounded-2xl border-[#ead5c4] bg-white p-4 text-[#1b3a47] sm:rounded-[20px] sm:p-6 [&>button:last-child]:right-1 [&>button:last-child]:top-1 [&>button:last-child]:p-3.5"
        aria-describedby={undefined}
        onCloseAutoFocus={(e) => {
          if (selecting.current) e.preventDefault();
        }}
      >
        <DialogTitle className="pr-7 text-xl">{step ? "Quick tour" : "Feature guide"}</DialogTitle>
        {!workspace && choices && choices.length > 0 && (
          <label className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-semibold">
            Workspace
            <select
              className={styles.field + " flex-1 basis-40"}
              value={event?.id}
              onChange={(e) => setSelected(e.target.value)}
            >
              {choices.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {workspace && <p className="truncate text-sm text-[#506672]">{workspace.name}</p>}
        {failed && (
          <p role="alert">
            Couldn’t load events.{" "}
            <Link href="/dashboard" className="underline">
              Open dashboard
            </Link>
          </p>
        )}
        {!workspace && !choices && !failed && (
          <p role="status" className={muted}>
            Loading your events…
          </p>
        )}
        {locked && !event ? (
          <div className="space-y-4 rounded-xl bg-[#fff7ef] p-4">
            <h3 className="font-bold">{findTool(locked)?.title}</h3>
            <p className={muted}>
              This tool lives in each event workspace. Track a hackathon, then open Feature guide there.
            </p>
            <div className={row}>
              <Link href="/discover" className={styles.primary}>
                Find an event
              </Link>
              <Link href="/hackathon/new" className={styles.secondary}>
                Track New
              </Link>
            </div>
            <button className="min-h-11 font-bold underline" onClick={() => setLocked(undefined)}>
              Back to guide
            </button>
          </div>
        ) : step && tour !== null ? (
          <div className="space-y-4" aria-live="polite">
            <div className="space-y-3 rounded-2xl bg-[#fff7ef] p-5">
              <p className="flex items-center gap-2 text-sm font-bold text-[#8a431c]">
                <step.icon size={19} />
                Step {tour + 1} of {steps.length}
              </p>
              <h3 className="text-xl font-bold">{step.title}</h3>
              <p className={muted}>{step.text}</p>
              {action(step.key, step.action, true)}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button className="min-h-11 text-sm font-bold underline" onClick={() => setTour(null)}>
                All features
              </button>
              <div className={row}>
                {tour > 0 && (
                  <button className={styles.secondary} onClick={() => setTour(tour - 1)}>
                    <ArrowLeft size={15} />
                    Back
                  </button>
                )}
                {tour < steps.length - 1 ? (
                  <button className={styles.primary} onClick={() => setTour(tour + 1)}>
                    Next <ArrowRight size={15} />
                  </button>
                ) : (
                  <button className={styles.primary} onClick={() => setOpen(false)}>
                    <Check size={16} />
                    Done
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="relative">
              <Search aria-hidden size={17} className="absolute left-3 top-3.5 text-[#526672]" />
              <input
                ref={input}
                type="search"
                aria-label="Search features"
                value={search}
                placeholder="Try “pitch”, “deadline” or “team”"
                className={styles.field + " !pl-10"}
                onChange={(e) => {
                  setSearch(e.target.value);
                  list.current?.scrollTo(0, 0);
                }}
              />
            </div>
            {!search.trim() && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Choose a goal">
                {groups.map((name, i) => (
                  <button
                    key={name}
                    onClick={() => {
                      setGroup(i);
                      list.current?.scrollTo(0, 0);
                    }}
                    aria-pressed={i === group}
                    className="min-h-10 rounded-xl bg-[#f7f3ef] px-3 text-sm font-semibold aria-pressed:bg-[#1b3a47] aria-pressed:text-white"
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
            <div
              ref={list}
              className="min-h-28 overflow-y-auto overscroll-contain border-y border-[#f0e5dc] py-1 [overflow-wrap:anywhere]"
            >
              <p aria-live="polite" className="sr-only">
                {results.length} features
              </p>
              {results.map(([key, tool]) => action(key, tool.title))}
              {!results.length && (
                <div className="p-3">
                  <p>No matching features.</p>
                  <button
                    className="min-h-11 font-bold underline"
                    onClick={() => {
                      setSearch("");
                      input.current?.focus();
                    }}
                  >
                    Clear search
                  </button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
              <button className={row + " min-h-11"} onClick={() => setTour(0)}>
                <Map size={16} />
                Quick tour
              </button>
              {account && (
                <button className="min-h-11 underline" onClick={toggle}>
                  {off ? "Show suggestions" : "Hide suggestions"}
                </button>
              )}
              <Link className={row + " min-h-11"} href="/#walkthrough" onClick={() => setOpen(false)}>
                <PlayCircle size={16} />
                Watch demo
              </Link>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
