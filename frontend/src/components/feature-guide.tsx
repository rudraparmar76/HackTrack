"use client";

import Link from "next/link";
import { flushSync } from "react-dom";
import DemoPlayer, { type DemoHandle } from "./demo-player";
import { minutes, seconds } from "./walkthrough-timing";
import guide from "./feature-guide.module.css";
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
            Welcome to HackTrack
          </p>
          <h2 id="welcome-heading" className="text-3xl font-bold leading-tight !text-white">
            Track your first hackathon
          </h2>
          <p className="leading-7 text-[#e4f0f1]">
            Find an event or import a link, PDF or screenshot. Your workspace includes a project planner,
            team tools and an AI Copilot.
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eee4db] p-6">
        <div className="max-w-xl">
          <h3 className="font-bold">GitHub and Google Calendar</h3>
          <p className={muted}>Connect your accounts now. Once you track an event, sync deadlines and opt in to daily AI progress summaries.</p>
        </div>
        <Link href="/settings#connections" className={styles.secondary}>Connected apps <ArrowRight size={16} /></Link>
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
  const [watching, setWatching] = useState(false);
  const demo = useRef<DemoHandle>(null);
  const watch = useRef<HTMLButtonElement>(null);

  function watchDemo() {
    flushSync(() => setWatching(true));
    demo.current?.play();
  }

  function backToGuide() {
    setWatching(false);
    requestAnimationFrame(() => watch.current?.focus());
  }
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
      setWatching(false);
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
      tool.path ? tool.path + (tool.section ? "#" + tool.section : "") :
      (!workspace && event ? "/hackathon/" + encodeURIComponent(event.id) + "?tool=" + key : null);
    const content = compact ? (
      <>
        {text}
        <ArrowRight size={16} />
      </>
    ) : (
      <>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-extrabold">{text}</span>
          <span className="mt-1 block text-sm leading-5 text-[#506672]">{tool.detail}</span>
        </span>
        <ChevronRight size={18} className={guide.arrow + " shrink-0"} aria-hidden />
      </>
    );
    const css = compact ? styles.primary : guide.tool;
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
        className={guide.guide}
        data-watching={watching}
        onOpenAutoFocus={(e) => {
          if (input.current && window.matchMedia("(pointer: fine)").matches) {
            e.preventDefault();
            input.current.focus();
          } else {
            e.preventDefault();
            (e.target as HTMLElement).focus();
          }
        }}
        onEscapeKeyDown={(e) => {
          if (watching) {
            e.preventDefault();
            backToGuide();
          }
        }}
        aria-describedby={undefined}
        onCloseAutoFocus={(e) => {
          if (selecting.current) e.preventDefault();
        }}
      >
        <header className={guide.banner}>
          <DialogTitle className={guide.title}>
            {watching ? "HackTrack demo" : step ? "Quick tour" : "Feature guide"}
          </DialogTitle>
          <p>
            {watching
              ? `${minutes} min ${seconds} sec · English captions`
              : step
                ? "Three steps to get started"
                : "What would you like to do?"}
          </p>
        </header>
        {watching && (
          <div className="p-3 sm:p-5">
            <button
              type="button"
              onClick={backToGuide}
              className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold hover:underline"
            >
              <ArrowLeft size={17} />
              Back to guide
            </button>
            <DemoPlayer ref={demo} />
          </div>
        )}
        <div className={guide.body} style={watching ? { display: "none" } : undefined}>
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
            <div className={guide.locked + " space-y-4"}>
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
              <div className={guide.tour + " space-y-3"}>
                <div aria-hidden className="flex gap-1.5">
                  {steps.map((item, i) => (
                    <span
                      key={item.key}
                      className={"h-1.5 flex-1 rounded-full " + (i <= tour ? "bg-[#ab561f]" : "bg-[#eed6bf]")}
                    />
                  ))}
                </div>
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
              <div className={guide.search}>
                <Search aria-hidden size={19} className="absolute left-4 top-3.5 text-[#526672]" />
                <input
                  ref={input}
                  type="search"
                  aria-label="Search features"
                  value={search}
                  placeholder="Try “GitHub”, “calendar” or “pitch”"
                  onChange={(e) => {
                    setSearch(e.target.value);
                    list.current?.scrollTo(0, 0);
                  }}
                />
              </div>
              {!search.trim() && (
                <div className={guide.goals} role="group" aria-label="Choose a goal">
                  {groups.map((name, i) => (
                    <button
                      key={name}
                      onClick={() => {
                        setGroup(i);
                        list.current?.scrollTo(0, 0);
                      }}
                      aria-pressed={i === group}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
              <div ref={list} className={guide.list}>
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
              <div className={guide.actions}>
                <button onClick={() => setTour(0)}>
                  <Map size={17} />
                  Quick tour
                </button>
                {account && (
                  <button onClick={toggle}>
                    <Lightbulb size={17} />
                    {off ? "Show suggestions" : "Hide suggestions"}
                  </button>
                )}
                <button ref={watch} type="button" className={guide.watch} onClick={watchDemo}>
                  <PlayCircle size={19} /> Watch demo
                </button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
