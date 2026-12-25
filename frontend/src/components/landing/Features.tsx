import { ArrowRight, Bot, CalendarDays, ChevronDown, CirclePlay, Flag, Github, Lightbulb, Radar, Sparkles } from "lucide-react";
import { tools } from "@/lib/feature-guide";
import { scenes } from "../walkthrough-timing";
import s from "./home.module.css";

const subjects = {
  ...tools,
  calendar: { title: "Google Calendar sync", icon: CalendarDays },
  copilot: { title: "AI Hackathon Copilot", icon: Bot },
  github: { title: "GitHub & AI progress", icon: Github },
};
type Preview = { key: keyof typeof subjects; copy: string } & (
  | { time: number }
  | { example: string }
);
const stages: { title: string; icon: typeof Flag; items: Preview[] }[] = [
  {
    title: "Find your event",
    icon: Radar,
    items: [
      {
        key: "radar",
        time: scenes.radar,
        copy: "Describe your ideal weekend and get alerts when matching events appear.",
      },
      {
        key: "intelligence",
        example: "At Campus Jam, impact counts for 40% of the score. Maya plans to show how quickly students can find a free seat.",
        copy: "Look up past winners, their tech stacks and what the judges valued.",
      },
      {
        key: "changes",
        example: "Campus Jam moved submissions from 6 PM to 5 PM on Sunday. Maya gets an alert and checks the new deadline.",
        copy: "See what changed when an organizer edits a deadline, prize or rule.",
      },
      {
        key: "calendar",
        time: scenes.calendar,
        copy: "Connect Google Calendar and keep it in sync when you edit event dates.",
      },
    ],
  },
  {
    title: "Plan the build",
    icon: Lightbulb,
    items: [
      {
        key: "ideas",
        time: scenes.ideas,
        copy: "Turn the event’s problem statement into project ideas for your track.",
      },
      {
        key: "idea-check",
        time: scenes.scope,
        copy: "Compare your scope with the time and skills you have. See what to cut.",
      },
      {
        key: "prizes",
        time: scenes.prizes,
        copy: "Match sponsor requirements to your stack and add missing steps to the checklist.",
      },
      {
        key: "teammates",
        time: scenes.teammates,
        copy: "Find teammates with complementary skills, shared goals and overlapping hours.",
      },
      {
        key: "copilot",
        time: scenes.copilot,
        copy: "Ask where to start and get a plan for your project.",
      },
    ],
  },
  {
    title: "Pitch and submit",
    icon: Flag,
    items: [
      {
        key: "github",
        time: scenes.github,
        copy: "Review daily commit summaries, suggested completions and remaining work.",
      },
      {
        key: "war-room",
        time: scenes.warRoom,
        copy: "Decide which fixes come first and reserve time for the final upload.",
      },
      {
        key: "pitch",
        time: scenes.pitch,
        copy: "Rehearse by voice or text and get feedback on your answers to follow-up questions.",
      },
      {
        key: "checklist",
        time: scenes.guardian,
        copy: "Spot a private repo, a broken link or an overlong demo before the cutoff.",
      },
      {
        key: "passport",
        time: scenes.passport,
        copy: "Share a case study with your contribution, project evidence and teammate endorsements.",
      },
    ],
  },
];

export default function Features({ preview }: { preview: (time: number) => void }) {
  return (
    <section id="features" className={s.catalog} aria-labelledby="catalog-title">
      <div className={s.wrap}>
        <p className={s.eyebrow}>
          <Sparkles size={18} aria-hidden />
          Feature guide
        </p>
        <h2 id="catalog-title">
          What do you need <em>help with?</em>
        </h2>
        <p className={s.copy}>Choose a tool to watch the demo or open an example.</p>
        <div className={s.collections}>
          {stages.map(({ title, icon: Icon, items }, index) => (
            <section key={title} className={s.collection}>
              <div className={s.cardHead}>
                <div>
                  <small>0{index + 1}</small>
                  <h3>{title}</h3>
                </div>
                <Icon aria-hidden size={46} strokeWidth={1.7} />
              </div>
              {items.map((item) => {
                const { key, copy } = item;
                const name = key === "teammates" ? "Teammate Compatibility" : subjects[key].title;
                const Symbol = subjects[key].icon;
                const content = (
                  <>
                    <Symbol size={19} aria-hidden />
                    <span>
                      <strong>{name}</strong>
                      {copy}
                    </span>
                  </>
                );
                return "example" in item ? (
                  <details key={key}>
                    <summary>{content}<ChevronDown size={19} aria-hidden /></summary>
                    <p className="px-5 pb-4 text-sm"><strong>Example</strong> · {item.example}</p>
                  </details>
                ) : (
                  <a key={key} href="#walkthrough" onClick={() => preview(item.time)} aria-label={"Watch " + name}>
                    {content}
                    <CirclePlay size={19} aria-hidden />
                  </a>
                );
              })}
              {index === 0 && (
                <a className={s.browse} href="/discover">
                  Browse open hackathons <ArrowRight size={17} aria-hidden />
                </a>
              )}
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}
