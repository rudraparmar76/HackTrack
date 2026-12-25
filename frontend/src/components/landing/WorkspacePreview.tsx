"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import {
  ArrowRight, CalendarDays, Check, CirclePlay, GitBranch, GitCommitHorizontal,
  Github, LockKeyhole, RotateCcw, ShieldCheck, Sparkles,
} from "lucide-react";
import { scenes } from "../walkthrough-timing";
import GuardianPreview from "./GuardianPreview";
import s from "./home.module.css";
import styles from "./preview.module.css";

const panels = [
  {
    key: "github",
    label: "GitHub",
    title: "GitHub integration",
    icon: Github,
    heading: "See what changed",
    accent: "while you slept.",
    copy: "Link a public or private repository. HackTrack checks the default branch every 15 minutes and shows you the last seven days of activity.",
  },
  {
    key: "analysis",
    label: "AI progress",
    title: "AI progress analysis",
    icon: Sparkles,
    heading: "What’s done?",
    accent: "What’s next?",
    copy: "Opt in to a private daily summary. Check the commits behind each suggestion and decide which tasks to mark done.",
  },
  {
    key: "calendar",
    label: "Google Calendar",
    title: "Google Calendar sync",
    icon: CalendarDays,
    heading: "Change a deadline",
    accent: "in one place.",
    copy: "Connect your calendar once. When you add a hackathon you own or edit its dates in HackTrack, Google Calendar updates within minutes.",
  },
  {
    key: "guardian",
    label: "Submission check",
    title: "Submission Guardian",
    icon: ShieldCheck,
    heading: "Catch the mistake",
    accent: "before the judges do.",
    copy: "Your demo works. Can a judge open it? Check public links, team size and video length against the event rules before you submit.",
  },
] as const;

type Panel = (typeof panels)[number]["key"];
const activity = [0, 0, 0, 0, 2, 7, 3];

function GitHubPreview({ analyze }: { analyze: () => void }) {
  return (
    <div className={s.report}>
      <div className={s.reportHeader}>
        <div>
          <span>Sample repository</span>
          <h3>quiet-campus</h3>
        </div>
        <span className={styles.badge}><LockKeyhole size={14} aria-hidden /> Private</span>
      </div>
      <p><GitBranch aria-hidden /> main <strong>12 commits · 7 days</strong></p>
      <div className={styles.chart} aria-label="2 commits Friday, 7 Saturday and 3 Sunday" role="img">
        {activity.map((count, day) => (
          <div key={day} aria-hidden>
            {count || null}
            <span style={{ height: 4 + count * 8 }} />
            {"MTWTFSS"[day]}
          </div>
        ))}
      </div>
      <button type="button" onClick={analyze}>
        <Sparkles size={17} aria-hidden /> See AI analysis
      </button>
    </div>
  );
}

function AnalysisPreview() {
  const [done, setDone] = useState(false);
  return (
    <div className={s.report}>
      <div className={s.reportHeader}>
        <div>
          <span>Sample summary · Sunday</span>
          <h3>Quiet Campus</h3>
        </div>
        <span className={styles.badge}>3 commits</span>
      </div>
      <p>Fixed duplicate map pins and added library opening hours.</p>
      <div className={styles.evidence} data-ok={done}>
        <span role="status">{done ? "Done" : "Ready to review"} · Remove duplicate pins</span>
        <small><GitCommitHorizontal size={17} aria-hidden /> a6f21de · Fix duplicate map pins</small>
      </div>
      <p>Up next · Record the demo</p>
      <button type="button" onClick={() => setDone(!done)}>
        {done ? <RotateCcw size={17} aria-hidden /> : <Check size={17} aria-hidden />}
        {done ? "Reset example" : "Mark sample task done"}
      </button>
    </div>
  );
}

function CalendarPreview() {
  const [moved, setMoved] = useState(false);
  const time = moved ? "5 PM" : "6 PM";
  return (
    <div className={s.report}>
      <div className={s.reportHeader}>
        <div>
          <span>Sample event</span>
          <h3>Campus Jam</h3>
        </div>
        <span data-ok={moved}>{moved ? "Synced" : "Sunday"}</span>
      </div>
      <div role="status">
        <p>Submission deadline <strong>{time}</strong></p>
        <div className={styles.event}>
          <CalendarDays aria-hidden />
          <div>Google Calendar<small>Campus Jam · Sunday</small></div>
          <strong>{moved && <s>6 PM</s>} {time}</strong>
        </div>
      </div>
      <button type="button" onClick={() => setMoved(!moved)}>
        {moved ? <RotateCcw size={17} aria-hidden /> : <CalendarDays size={17} aria-hidden />}
        {moved ? "Reset example" : "Try a 5 PM deadline"}
      </button>
    </div>
  );
}

export default function WorkspacePreview({ preview }: { preview: (time: number) => void }) {
  const [active, setActive] = useState<Panel>("github");
  const tabs = useRef<HTMLDivElement>(null);

  function select(key: Panel) {
    setActive(key);
    tabs.current?.querySelector<HTMLButtonElement>("#tab-" + key)?.focus({ preventScroll: true });
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowRight": next = (index + 1) % panels.length; break;
      case "ArrowLeft": next = (index + panels.length - 1) % panels.length; break;
      case "Home": next = 0; break;
      case "End": next = panels.length - 1; break;
      default: return;
    }
    event.preventDefault();
    select(panels[next].key);
  }

  return (
    <section id="features" className={s.wrap + " " + styles.showcase} aria-label="Interactive feature previews">
      <div className={styles.tabs} role="tablist" aria-label="Try a feature" ref={tabs}>
        {panels.map(({ key, label, icon: Icon }, index) => (
          <button
            type="button" role="tab" key={key} id={"tab-" + key}
            aria-controls={"panel-" + key}
            aria-selected={active === key}
            tabIndex={active === key ? 0 : -1}
            onClick={() => setActive(key)}
            onKeyDown={(event) => navigate(event, index)}
          >
            <Icon size={19} aria-hidden /> {label}
          </button>
        ))}
      </div>
      {panels.map(({ key, label, title, icon: Icon, heading, accent, copy }) => (
        <div
          key={key} role="tabpanel" id={"panel-" + key} aria-labelledby={"tab-" + key}
          hidden={active !== key}
          className={styles.panel}
        >
          <div className={s.spotlight}>
            <div>
              <p className={s.eyebrow}><Icon size={18} aria-hidden />{title}</p>
              <h2>{heading} <em>{accent}</em></h2>
              <p className={s.copy}>{copy}</p>
              {key === "guardian" ? (
                <>
                  <Link className={s.textLink} href="/check">
                    Check my submission <ArrowRight size={18} aria-hidden />
                  </Link>
                  <span className={s.note}>Try it without an account.</span>
                </>
              ) : (
                <a className={s.textLink} href="#walkthrough" onClick={() => preview(scenes[key])}>
                  <CirclePlay size={20} aria-hidden /> Watch the {label} demo
                </a>
              )}
            </div>
            <div className={s.preview} data-tool={key}>
              {key === "github" && <GitHubPreview analyze={() => select("analysis")} />}
              {key === "analysis" && <AnalysisPreview />}
              {key === "calendar" && <CalendarPreview />}
              {key === "guardian" && <GuardianPreview />}
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}
