"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Scissors,
  ShieldCheck,
  Videotape,
} from "lucide-react";
import s from "./home.module.css";

export default function GuardianPreview() {
  const [trimmed, setTrimmed] = useState(false);
  return (
    <section className={s.wrap + " " + s.spotlight} id="guardian" aria-labelledby="guardian-title">
      <div>
        <p className={s.eyebrow}>
          <ShieldCheck size={18} aria-hidden />
          Submission Guardian
        </p>
        <h2 id="guardian-title">
          Catch the mistake <em>before the judges do.</em>
        </h2>
        <p className={s.copy}>
          Your demo works. Can a judge open it? Check public links, team size and video length against the
          event rules before you submit.
        </p>
        <Link className={s.textLink} href="/check">
          Check my submission <ArrowRight size={18} aria-hidden />
        </Link>
        <span className={s.note}>Try it without an account.</span>
      </div>
      <div className={s.preview}>
        <div className={s.report}>
          <div className={s.reportHeader}>
            <div>
              <span>Sample check</span>
              <h3>Quiet Campus</h3>
            </div>
            <span data-ok={trimmed}>{trimmed ? "0 blockers" : "1 blocker"}</span>
          </div>
          <p>
            <CheckCircle2 aria-hidden /> Repository <strong>Public</strong>
          </p>
          <p>
            <CheckCircle2 aria-hidden /> Live demo <strong>Accessible</strong>
          </p>
          <div className={s.issue} data-ok={trimmed}>
            <p>
              <Videotape aria-hidden /> Demo video <strong>{trimmed ? "2:00" : "2:30"} / 2:00</strong>
            </p>
            <div className={s.bar} aria-hidden />
            <p role="status">
              {trimmed ? <CheckCircle2 aria-hidden /> : <AlertCircle aria-hidden />}
              {trimmed
                ? "The video now fits the two-minute limit."
                : "Your demo runs 30 seconds over the limit."}
            </p>
          </div>
          <button onClick={() => setTrimmed(!trimmed)}>
            {trimmed ? <RotateCcw size={16} /> : <Scissors size={16} />}
            {trimmed ? "Reset example" : "Try trimming 30 seconds"}
          </button>
        </div>
      </div>
    </section>
  );
}
