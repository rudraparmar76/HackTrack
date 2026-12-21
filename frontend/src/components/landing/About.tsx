import { ArrowRight, Github, Wind } from "lucide-react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useState } from "react";
import s from "./home.module.css";

const BreathingWidget = dynamic(() => import("./BreathingWidget"));

export default function About() {
  const [expanded, setExpanded] = useState(false);
  return (
    <section id="about" className={s.about} aria-labelledby="about-title">
      <div className={s.wrap}>
        <div>
          <p className={s.eyebrow}>About HackTrack</p>
          <h2 id="about-title">
            More time to <em>build.</em>
          </h2>
          <p className={s.copy}>
            We built HackTrack so teams can spend the weekend on their project. Paste an event link, set
            reminders and keep everyone’s tasks, notes and deadlines in one shared workspace.
          </p>
          <div className={s.buttons}>
            <Link href="/login?mode=signup" className={s.primary}>
              Get started free <ArrowRight size={17} />
            </Link>
            <a href="https://github.com/rudraparmar76/HackTrack" className={s.secondary}>
              <Github size={18} /> View source
            </a>
          </div>
        </div>
        <details onToggle={(e) => setExpanded(e.currentTarget.open)}>
          <summary>
            <Wind size={19} /> Take a breathing break
          </summary>
          {expanded && <BreathingWidget />}
        </details>
      </div>
    </section>
  );
}
