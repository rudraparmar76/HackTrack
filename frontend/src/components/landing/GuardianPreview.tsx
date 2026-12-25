"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Scissors,
  Videotape,
} from "lucide-react";
import s from "./home.module.css";

export default function GuardianPreview() {
  const [trimmed, setTrimmed] = useState(false);
  return (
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
          <Videotape aria-hidden /> Demo video <strong>{trimmed ? "3:00" : "3:30"} / 3:00</strong>
        </p>
        <div className={s.bar} aria-hidden />
        <p role="status">
          {trimmed ? <CheckCircle2 aria-hidden /> : <AlertCircle aria-hidden />}
          {trimmed
            ? "The video now fits the three-minute limit."
            : "Your demo runs 30 seconds over the limit."}
        </p>
      </div>
      <button onClick={() => setTrimmed(!trimmed)}>
        {trimmed ? <RotateCcw size={16} /> : <Scissors size={16} />}
        {trimmed ? "Reset example" : "Try trimming 30 seconds"}
      </button>
    </div>
  );
}
