import { ArrowRight, CirclePlay, Flag, Lightbulb, Radar, Sparkles } from "lucide-react";
import { tools, type ToolKey } from "@/lib/feature-guide";
import s from "./home.module.css";

type Preview = { key: ToolKey; time: number; copy: string };
const stages: { title: string; icon: typeof Flag; items: Preview[] }[] = [
  {
    title: "Find your event",
    icon: Radar,
    items: [
      {
        key: "radar",
        time: 19.1,
        copy: "Describe your ideal weekend and get alerts when matching events appear.",
      },
      {
        key: "intelligence",
        time: 23.6,
        copy: "Look up past winners, their tech stacks and what the judges valued.",
      },
      {
        key: "changes",
        time: 29.7,
        copy: "See what changed when an organizer edits a deadline, prize or rule.",
      },
    ],
  },
  {
    title: "Plan the build",
    icon: Lightbulb,
    items: [
      {
        key: "ideas",
        time: 40.2,
        copy: "Turn the event’s problem statement into project ideas for your track.",
      },
      {
        key: "idea-check",
        time: 45.1,
        copy: "Compare your scope with the time and skills you have. See what to cut.",
      },
      {
        key: "prizes",
        time: 50.6,
        copy: "Match sponsor requirements to your stack and add missing steps to the checklist.",
      },
      {
        key: "teammates",
        time: 56.5,
        copy: "Find teammates with complementary skills, shared goals and overlapping hours.",
      },
    ],
  },
  {
    title: "Pitch and submit",
    icon: Flag,
    items: [
      {
        key: "war-room",
        time: 62.2,
        copy: "Decide which fixes come first and reserve time for the final upload.",
      },
      {
        key: "pitch",
        time: 68.8,
        copy: "Rehearse by voice or text and get feedback on your answers to follow-up questions.",
      },
      {
        key: "checklist",
        time: 74.7,
        copy: "Spot a private repo, a broken link or an overlong demo before the cutoff.",
      },
      {
        key: "passport",
        time: 90.4,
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
        <p className={s.copy}>Choose a tool to watch it in action.</p>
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
              {items.map(({ key, time, copy }) => {
                const name = key === "teammates" ? "Teammate Compatibility" : tools[key].title;
                const Symbol = tools[key].icon;
                return (
                  <a key={key} href="#walkthrough" onClick={() => preview(time)} aria-label={"Watch " + name}>
                    <Symbol size={19} aria-hidden />
                    <span>
                      <strong>{name}</strong>
                      {copy}
                    </span>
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
