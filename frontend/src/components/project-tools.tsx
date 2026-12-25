"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { connection, type Connections } from "@/lib/connections";
import { milestones, type Dates } from "@/lib/calendar";
import type { ActivitySummary } from "./github-progress";
import styles from "./project-tools.module.css";

type Workspace = Dates & { is_shared?: boolean };
const options = [
  ["github", "GitHub"],
  ["analysis", "AI progress"],
  ["calendar", "Google Calendar"],
  ["copilot", "Copilot"],
] as const;
type Choice = (typeof options)[number][0];
const settings = "/settings#connections";

function recommendation(
  tool: Choice, event: Workspace, apps: Connections | null | undefined,
  repo: ActivitySummary | null | undefined
) {
  const href = "/hackathon/" + encodeURIComponent(event.id) + "?tool=" + tool;
  if (tool === "copilot") {
    return {
      title: "What should we tackle next?",
      detail: "Ask Copilot to prioritize your work using this event’s stage, deadline and readiness checks.",
      label: "Ask Copilot", href,
    };
  }
  if (tool === "calendar") {
    if (!milestones(event).length) return {
      title: "No dates to sync yet",
      detail: event.is_shared
        ? "Ask the event owner to add a deadline before syncing to Google Calendar."
        : "Use Edit in the workspace to add dates, then sync them to Google Calendar.",
      label: "Open calendar", href,
    };
    if (apps && !apps.google) return {
      title: "Sync deadlines to Google Calendar",
      detail: "Connect your account, then choose which dates to sync. New events you own can sync automatically.",
      label: "Connect Calendar", href: settings,
    };
    const automatic = apps?.google && apps.automatic !== false && !event.is_shared;
    return {
      title: automatic ? "Automatic sync is on" : "Calendar and reminders",
      detail: automatic
        ? "Date edits sync within minutes. Open this event to sync existing dates or set reminders."
        : event.is_shared ? "Only the owner gets automatic updates. You can sync this shared event manually."
        : apps?.google ? "Automatic sync is paused. Sync this event manually or turn it back on in Connected apps."
        : "Review saved dates, sync this event or set up a calendar subscription.",
      label: "Open calendar", href,
    };
  }
  if (tool === "analysis") {
    if (repo?.linked && repo.analysis) {
      const latest = repo.analysis.days.findLast(day => day.count > 0);
      return {
        title: latest ? "Daily summary · " + latest.date + " UTC" : "AI progress analysis",
        detail: latest?.summary || "Review remaining tasks and the last seven days of activity.",
        label: "Review progress", href,
      };
    }
    return {
      title: "AI progress analysis",
      detail: repo?.linked
        ? "Opt in to private daily summaries and review suggested completions before marking tasks done."
        : "Track a repository in Progress, then enable analysis for private daily summaries and suggested next steps.",
      label: repo?.linked ? "Set up analysis" : "Open progress", href,
    };
  }
  if (repo?.linked) {
    const { count, limited } = repo.activity;
    return {
      title: repo.name,
      detail: (repo.retrying ? "Last saved activity · " : "") + count + (limited ? "+" : "") +
        (count === 1 ? " commit" : " commits") + " in the last 7 days on the default branch.",
      label: "View activity", href,
    };
  }
  return {
    title: "Track GitHub commits",
    detail: repo === null
      ? "Couldn’t check this repository. Open Progress to retry or check your GitHub connection."
      : "Choose a public or private repository to follow commits on the default branch every 15 minutes.",
    label: repo === null ? "Open progress" : "Choose repository", href,
  };
}

function ToolAction({ event, tool, apps }: {
  event: Workspace; tool: Choice; apps: Connections | null | undefined;
}) {
  const [repo, setRepo] = useState<ActivitySummary | null>();
  useEffect(() => {
    let active = true;
    connection<ActivitySummary>({ provider: "github", operation: "activity", eventId: event.id })
      .then(value => { if (active) setRepo(value); })
      .catch(() => { if (active) setRepo(null); });
    return () => { active = false; };
  }, [event.id]);

  const waiting = tool === "calendar" ? apps === undefined : tool !== "copilot" && repo === undefined;
  const action = recommendation(tool, event, apps, repo);
  return (
    <div className={styles.action}>
      <div role="status" aria-live="polite">
        <h3>{waiting ? "Checking connection…" : action.title}</h3>
        <p>{waiting ? "Loading project details." : action.detail}</p>
      </div>
      <Link className={styles.open} href={action.href} prefetch={false}>
        {waiting ? "Open workspace tool" : action.label} <ArrowRight size={16} aria-hidden />
      </Link>
    </div>
  );
}

export default function ProjectTools({ events }: { events: Workspace[] }) {
  const [selected, setSelected] = useState("");
  const [tool, setTool] = useState<Choice>("github");
  const [apps, setApps] = useState<Connections | null>();
  const current = events.find(event => event.id === selected) ?? events[0];

  useEffect(() => {
    let active = true;
    connection<Connections>({ operation: "status" })
      .then(value => { if (active) setApps(value); })
      .catch(() => { if (active) setApps(null); });
    return () => { active = false; };
  }, []);

  return (
    <section className={styles.tools} aria-labelledby="project-tools">
      <div className={styles.top}>
        <h2 id="project-tools">Project tools</h2>
        <select aria-label="Project workspace" value={current.id}
          onChange={e => setSelected(e.target.value)}>
          {events.map(event => (
            <option key={event.id} value={event.id}>{event.name}{event.is_shared ? " (shared)" : ""}</option>
          ))}
        </select>
        <Link className={styles.connections} href={settings}>Connected apps</Link>
      </div>
      <div className={styles.switcher} role="group" aria-label="Choose a project tool">
        {options.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={tool === id} onClick={() => setTool(id)}>
            {label}
          </button>
        ))}
      </div>
      <ToolAction key={current.id} event={current} tool={tool} apps={apps} />
    </section>
  );
}
