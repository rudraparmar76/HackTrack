import Link from "next/link";
import { ArrowRight, Play, Sparkles } from "lucide-react";
import Flight from "./Flight";
import { featuredPlatforms } from "@/lib/platforms";
import s from "./home.module.css";

export default function Hero({ watchDemo }: { watchDemo: () => void }) {
  return (
    <>
      <section className={s.sky} aria-labelledby="welcome">
        <div className={s.wrap + " " + s.hero}>
          <div className={s.intro}>
            <p className={s.eyebrow}>
              <Sparkles size={17} aria-hidden />A workspace for hackathon teams
            </p>
            <h1 id="welcome">
              Your hackathon,
              <br />
              <em>
                start to finish.
                <svg aria-hidden="true" viewBox="0 0 410 20" preserveAspectRatio="none">
                  <path d="M4 16Q132 -9 375 7T403 13Q175 5 4 19Z" fill="#ffad69" />
                </svg>
              </em>
            </h1>
            <p className={s.lead}>
              Find the right event, test your idea against the judging criteria, and catch submission mistakes
              while there’s still time to fix them.
            </p>
            <div className={s.buttons}>
              <Link href="/login?mode=signup" className={s.primary}>
                Start Your Journey <ArrowRight size={19} aria-hidden />
              </Link>
              <a href="#walkthrough" className={s.secondary} onClick={watchDemo}>
                <Play size={16} fill="currentColor" aria-hidden /> Watch demo
              </a>
            </div>
          </div>
          <Flight />
        </div>
      </section>
      <section className={s.sources} aria-label="Browse hackathons by platform">
        <div className={s.wrap}>
          <span>Explore events from</span>
          <div>
            {featuredPlatforms.map(({ name, href }) => (
              <Link key={name} href={href} prefetch={false}>
                {name}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
