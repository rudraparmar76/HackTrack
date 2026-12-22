"use client";

import { useProjectPlan } from "./project-brief";
import { useState, useEffect, useRef } from "react";
import {
  AudioLines,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  Copy,
  Timer,
  LoaderCircle,
  CircleAlert,
} from "lucide-react";
import { safeWebUrl } from "@/lib/urls";
import { pitchRequest } from "@/lib/pitch";
import VoiceInput from "./voice-input";
import styles from "./workspace.module.css";

type Rubric = { origin: "saved" | "organizer" | "missing"; rows: string[]; url?: string };
type Turn = { question: string; index: number; answer: string };
type Feedback = { weak: boolean; advice: string };
type Review = { criteria: Feedback[]; answers: Feedback[]; revision: string };
type Mode = "ai" | "guided" | "fallback";
type Phase = "Setup" | "Pitch" | "Questions" | "Review";
const phases: Phase[] = ["Setup", "Pitch", "Questions", "Review"];
const general = "User impact\nTechnical execution\nOriginality\nDemo clarity";
const muted = "text-sm leading-6 text-[#516875]";
const panel = styles.panel + " space-y-4";
const row = "flex flex-wrap items-center gap-3";
const words = (value: string) => value.match(/\S+/g)?.length || 0;
const format = (s: number) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
const modeLabel = { ai: "AI judge", guided: "Guided practice", fallback: "AI unavailable · Guided practice" };
function FeedbackRow({ title, item, answer }: { title: string; item: Feedback; answer?: string }) {
  return (
    <div className="space-y-2 border-t border-[#f0e1d5] pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="min-w-0 flex-1 basis-52 font-bold">{title}</h4>
        <span
          className={
            styles.tag + (item.weak ? " bg-[#fff0e4] text-[#903d13]" : " bg-[#e4f4ec] text-[#216044]")
          }
        >
          {item.weak ? <CircleAlert size={14} /> : <CheckCircle2 size={14} />}
          {item.weak ? "Needs work" : "Addressed"}
        </span>
      </div>
      {answer && <p className="rounded-xl bg-[#faf6f1] p-3 text-sm">{answer}</p>}
      <p className={muted}>{item.advice}</p>
    </div>
  );
}

export default function PitchSimulator({ workspace, active }: { workspace: string; active: boolean }) {
  const [rubric, setRubric] = useState<Rubric>();
  const [raw, setRaw] = useState("");
  const plan = useProjectPlan();
  const [customProject, setProject] = useState<string>();
  const project = customProject ?? plan?.brief.title ?? "";
  const [seconds, setSeconds] = useState(90);
  const [ai, setAi] = useState(false);
  const [phase, setPhase] = useState<Phase>("Setup");
  const [customPitch, setPitch] = useState<string>();
  const pitch = customPitch ?? (customProject === undefined ? plan?.pitch : "") ?? "";
  const [turns, setTurns] = useState<Turn[]>([]);
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<Mode>("guided");
  const [review, setReview] = useState<Review>();
  const [revision, setRevision] = useState("");
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [deadline, setDeadline] = useState(0);
  const [left, setLeft] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const criteria = raw
    .split("\n")
    .map((v) => v.trim())
    .filter(Boolean);
  const valid = !!criteria.length && criteria.length <= 15 && criteria.every((v) => v.length <= 300);
  const source =
    raw === general
      ? "General practice criteria"
      : raw && raw !== rubric?.rows.join("\n")
        ? "Custom criteria"
        : rubric?.origin === "saved"
          ? "From the saved event"
          : rubric?.origin === "organizer"
            ? "From the organizer page"
            : "No event rubric found";
  const url = safeWebUrl(rubric?.url);
  const question = turns[index];
  const speaking = phase === "Pitch";
  const expired = !!deadline && !left;
  const blocked = busy || voice;
  const target = Math.floor(seconds * 2.1);
  useEffect(() => {
    if (!active || rubric) return;
    const abort = new AbortController();
    pitchRequest<Rubric>(workspace, "/rubric", {}, abort.signal)
      .then((result) => {
        if (!abort.signal.aborted) {
          setRaw(result.rows.join("\n"));
          setRubric(result);
        }
      })
      .catch(() => {
        if (!abort.signal.aborted) {
          setRubric({ origin: "missing", rows: [] });
          setError("Couldn’t load event criteria. Paste them below or use general practice.");
        }
      });
    return () => abort.abort();
  }, [active, rubric, workspace]);

  useEffect(() => {
    if (!deadline) return;
    function tick() {
      const value = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(value);
      if (!value) clearInterval(id);
    }
    const id = window.setInterval(tick, 250);
    tick();
    return () => clearInterval(id);
  }, [deadline]);
  function go(next: Phase, n = 0) {
    setError("");
    setPhase(next);
    setIndex(n);
    setDeadline(0);
    setLeft(seconds);
    setCopied(false);
    requestAnimationFrame(() => {
      if (heading.current?.offsetWidth) heading.current.focus();
    });
  }
  function start() {
    setDeadline(Date.now() + seconds * 1000);
    setLeft(seconds);
  }
  function update(value: string, append = false) {
    const combine = (old: string, max: number) =>
      (append ? [old.trim(), value].filter(Boolean).join(" ") : value).slice(0, max);
    if (speaking) setPitch(combine(pitch, 6000));
    else
      setTurns((prev) => prev.map((t, i) => (i === index ? { ...t, answer: combine(t.answer, 1500) } : t)));
  }
  async function submit() {
    if (blocked) return;
    if (!speaking && index < 2) {
      go("Questions", index + 1);
      return;
    }
    setError("");
    setBusy(true);
    try {
      const result = await pitchRequest<{ mode: Mode; questions?: Turn[]; review?: Review }>(workspace, "", {
        project,
        pitch,
        seconds,
        criteria,
        turns: speaking ? [] : turns,
        ai,
      });
      setMode(result.mode);
      if (result.questions?.length === 3) {
        setTurns(result.questions.map((q) => ({ ...q, answer: "" })));
        go("Questions");
      } else if (result.review) {
        setReview(result.review);
        setRevision(result.review.revision);
        go("Review");
      } else throw Error("Couldn’t complete practice. Try again.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Practice failed. Try again.");
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(revision);
      setCopied(true);
      setError("");
    } catch {
      setError("Select your revised pitch and copy it manually.");
    }
  }
  function reset() {
    setTurns([]);
    setPitch("");
    setReview(undefined);
    setRevision("");
    setProject("");
    setAi(false);
    setRaw(rubric?.rows.join("\n") || "");
    go("Setup");
  }
  if (!active) return null;
  return (
    <section className="space-y-4" aria-label="Pitch practice">
      <div className={styles.panel + " " + styles.heading}>
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#ffecdd] text-[#994419]">
            <AudioLines />
          </span>
          <div>
            <h2 tabIndex={-1} ref={heading} className="text-xl font-bold outline-none">
              AI Judge &amp; Pitch Simulator
            </h2>
            <p className={muted}>Rehearse your demo, answer three questions and refine your pitch.</p>
          </div>
        </div>
        <ol className="flex flex-wrap gap-1 text-xs font-bold">
          {phases.map((p, i) => (
            <li
              key={p}
              aria-current={phase === p ? "step" : undefined}
              className={
                "rounded-lg px-2 py-2 " + (phase === p ? "bg-[#1b3a47] text-white" : "text-[#516875]")
              }
            >
              {i + 1}. {p}
            </li>
          ))}
        </ol>
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-white p-3 text-[#923123]">
          {error}
        </p>
      )}
      <div className={styles.overview}>
        <div className="min-w-0 space-y-4">
          {phase === "Setup" && (
            <div className={panel}>
              <h3 className="text-lg font-bold">Set up your rehearsal</h3>
              {plan && <div className="my-3 space-y-2 text-sm">
                <p>Review the pitch draft and replace the prompts before rehearsing. Start blank to record a fresh take.</p>
                <textarea aria-label="Pitch draft" rows={5} className={styles.field} value={pitch} maxLength={6000} onChange={e=>setPitch(e.target.value)}/>
                <button className={styles.secondary} onClick={()=>{setProject(plan.brief.title);setPitch(plan.pitch)}}>Use saved project</button>
                <button className={styles.secondary} onClick={()=>setPitch("")}>Start blank</button>
              </div>}
              <div className={styles.form}>
                <div className={styles.split}>
                  <label>
                    Project name
                    <input
                      className={styles.field}
                      maxLength={100}
                      value={project}
                      placeholder="e.g. RainRoute"
                      onChange={(e) => {setPitch(pitch);setProject(e.target.value)}}
                    />
                  </label>
                  <label>
                    Pitch length
                    <select
                      className={styles.field}
                      value={seconds}
                      onChange={(e) => setSeconds(Number(e.target.value))}
                    >
                      {[30, 60, 90, 120, 180].map((n) => (
                        <option key={n} value={n}>
                          {format(n)} · about {Math.floor(n * 2.1)} words
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {!rubric ? (
                  <p role="status" className={row}>
                    <LoaderCircle className="motion-safe:animate-spin" size={17} />
                    Looking for judging criteria…
                  </p>
                ) : (
                  <>
                    <label>
                      Pitch rubric
                      <textarea
                        rows={5}
                        className={styles.field}
                        value={raw}
                        onChange={(e) => setRaw(e.target.value)}
                        placeholder={
                          "Paste one criterion per line, including weights.\nImpact 40%\nTechnical execution 35%\nOriginality 25%"
                        }
                      />
                    </label>
                    <div className={row + " " + muted}>
                      <strong>{source}</strong>
                      {url && (
                        <a className="underline" href={url} target="_blank" rel="noreferrer">
                          Check event page
                        </a>
                      )}
                      {!rubric.rows.length && !raw.trim() && (
                        <button className={styles.secondary} onClick={() => setRaw(general)}>
                          Use general practice criteria
                        </button>
                      )}
                      {!!rubric.rows.length && raw !== rubric.rows.join("\n") && (
                        <button className="underline" onClick={() => setRaw(rubric.rows.join("\n"))}>
                          Restore event criteria
                        </button>
                      )}
                    </div>
                    <p className={muted}>
                      Check the wording and weights against the rules. Use up to 15 lines, 300 characters
                      each.
                    </p>
                    {raw.trim() && !valid && <p role="alert">Shorten the rubric before continuing.</p>}
                  </>
                )}
              </div>
              <div className="rounded-xl bg-[#ffF8f0] p-4">
                <label className="flex items-center gap-2 font-bold">
                  <input
                    className="size-4 accent-[#1b3a47]"
                    type="checkbox"
                    checked={ai}
                    onChange={(e) => setAi(e.target.checked)}
                  />
                  Use AI judge
                </label>
                <p className={muted + " mt-1"}>
                  Share your project name, rubric, pitch and Q&amp;A with Groq for tailored questions and
                  feedback. Leave off for rule-based practice on HackTrack.
                </p>
              </div>
              <button
                className={styles.primary}
                disabled={!project.trim() || !valid || !rubric}
                onClick={() => go("Pitch")}
              >
                Prepare pitch <ArrowRight size={16} />
              </button>
            </div>
          )}
          {(speaking || phase === "Questions") && (
            <div className={panel}>
              {speaking ? (
                <>
                  <div className={styles.heading}>
                    <h3 className="text-xl font-bold">{project}</h3>
                    <div className={row}>
                      <span role="timer" className="flex items-center gap-2 text-2xl font-bold tabular-nums">
                        <Timer size={21} />
                        {format(left)}
                      </span>
                      <button
                        className={styles.secondary}
                        disabled={blocked || (!!deadline && !expired)}
                        onClick={start}
                      >
                        {expired ? "Restart timer" : "Start timer"}
                      </button>
                    </div>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#f6ede4]">
                    <div className="h-full bg-[#26735a]" style={{ width: (left / seconds) * 100 + "%" }} />
                  </div>
                  <p role="status" className={muted}>
                    {expired
                      ? "Time’s up. Review your text or restart the timer."
                      : deadline
                        ? "Timer running. Recording stops at zero."
                        : "Type or paste a draft and start the timer to rehearse. Recording starts the timer automatically."}
                  </p>
                </>
              ) : (
                <div aria-live="polite" className="space-y-2">
                  <p className="text-sm font-bold text-[#934119]">
                    Question {index + 1} of 3 · {criteria[question.index]}
                  </p>
                  <h3 className="text-lg font-bold">{question.question}</h3>
                </div>
              )}
              <div className={styles.form}>
                <label>
                  {speaking ? "Your pitch" : "Your answer"}
                  <textarea
                    className={styles.field}
                    rows={speaking ? 8 : 5}
                    value={speaking ? pitch : question.answer}
                    disabled={busy}
                    maxLength={speaking ? 6000 : 1500}
                    placeholder={
                      speaking
                        ? "Who has the problem? What did you build? Show how you know it works."
                        : "Give a concrete example or leave blank to skip."
                    }
                    onChange={(e) => update(e.target.value)}
                  />
                </label>
              </div>
              <p className={muted}>
                {speaking
                  ? words(pitch) + " words · Aim for about " + target + " words. Minimum 8 characters."
                  : question.answer.length + " / 1500 characters · Skipped questions appear in your review."}
              </p>
              {!busy && (
                <VoiceInput
                  key={phase + index}
                  workspace={workspace}
                  seconds={speaking ? seconds : 60}
                  expired={expired}
                  onStart={speaking && !deadline ? start : undefined}
                  onBusy={setVoice}
                  onText={(v) => update(v, true)}
                />
              )}
              <div className={row}>
                <button
                  className={styles.primary}
                  disabled={blocked || pitch.trim().length < 8}
                  onClick={submit}
                >
                  {busy ? (
                    <>
                      <LoaderCircle className="motion-safe:animate-spin" size={16} />
                      Preparing…
                    </>
                  ) : speaking ? (
                    "Ask me questions"
                  ) : index === 2 ? (
                    "Get feedback"
                  ) : question.answer.trim() ? (
                    "Next question"
                  ) : (
                    "Skip question"
                  )}
                </button>
                <button
                  className={styles.secondary}
                  disabled={blocked}
                  onClick={() => (speaking ? go("Setup") : index ? go("Questions", index - 1) : go("Pitch"))}
                >
                  Back
                </button>
              </div>
            </div>
          )}
          {phase === "Review" && review && (
            <>
              <div className={panel}>
                <h3 className="text-lg font-bold">Your revised pitch</h3>
                <p className={muted}>
                  Built from your own sentences. Replace the editing cue in brackets and check every claim
                  before presenting.
                </p>
                <textarea
                  aria-label="Revised pitch"
                  className={styles.field}
                  rows={7}
                  value={revision}
                  maxLength={6000}
                  onChange={(e) => {
                    setRevision(e.target.value);
                    setCopied(false);
                  }}
                />
                <p className={muted}>
                  {words(revision)} words · Aim for about {target} words in {format(seconds)}.
                </p>
                <div className={row}>
                  <button
                    className={styles.primary}
                    disabled={!revision.trim() || revision.length > 6000}
                    onClick={() => {
                      setPitch(revision);
                      setTurns([]);
                      go("Pitch");
                    }}
                  >
                    <RotateCcw size={16} />
                    Rehearse again
                  </button>
                  <button className={styles.secondary} onClick={copy}>
                    <Copy size={16} />
                    {copied ? "Copied" : "Copy pitch"}
                  </button>
                  <button className="min-h-11 text-sm font-bold underline" onClick={reset}>
                    Clear session
                  </button>
                </div>
              </div>
              <div className={panel}>
                <h3 className="text-lg font-bold">Answer feedback</h3>
                {review.answers.map((item, i) => (
                  <FeedbackRow key={i} title={turns[i].question} item={item} answer={turns[i].answer} />
                ))}
              </div>
            </>
          )}
        </div>
        <aside className={panel}>
          {phase === "Setup" ? (
            <>
              <h3 className="text-lg font-bold">What to practice</h3>
              {[
                "Start with a person and their problem.",
                "Show the shortest path through your working demo.",
                "Connect each claim to proof the judges can see.",
              ].map((tip, i) => (
                <div key={tip} className="flex gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#e4f4ec] text-sm font-bold text-[#216044]">
                    {i + 1}
                  </span>
                  <p className={muted}>{tip}</p>
                </div>
              ))}
              <p className={muted + " border-t pt-4"}>
                This rehearsal is temporary. Switching workspace tabs keeps your draft. Leaving the event or
                reloading clears it.
              </p>
            </>
          ) : (
            <>
              <span role="status" className={styles.tag + " bg-[#ffecdd] text-[#863e17]"}>
                {speaking ? (ai ? "AI judge" : "Guided practice") : modeLabel[mode]}
              </span>
              <h3 className="text-lg font-bold">
                {phase === "Review" ? "Rubric feedback" : "Judging criteria"}
              </h3>
              <p className={muted}>
                {source} · {format(seconds)}
              </p>
              {phase === "Review" && review ? (
                review.criteria.map((item, i) => <FeedbackRow key={i} title={criteria[i]} item={item} />)
              ) : (
                <ul className="list-disc space-y-2 pl-5 text-sm">
                  {criteria.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              )}
              {!speaking && (
                <details>
                  <summary className="cursor-pointer text-sm font-bold">Original pitch</summary>
                  <p className={muted + " whitespace-pre-wrap"}>{pitch}</p>
                </details>
              )}
              <p className={muted + " border-t pt-4"}>
                {!speaking && mode !== "ai" ? "Guided feedback looks for keywords and examples. " : ""}
                Practice feedback can miss details and cannot predict a judging result.
              </p>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
