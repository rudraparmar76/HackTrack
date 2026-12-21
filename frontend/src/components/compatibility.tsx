"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Clock3, Compass, LoaderCircle } from "lucide-react";
import styles from "./workspace.module.css";

export type Preferences = {
  needs: string[];
  days: number[];
  start: number;
  end: number;
  offset: number;
  style: "pair" | "async" | "either";
  goal: "learn" | "ship" | "compete" | "either";
  history: boolean;
};
type Alignment = "same" | "flexible" | "different";
export type Recommendation = {
  id: string;
  fills: string[];
  mutual: string[];
  time: { total: number; begin: number; longest: number };
  goal: Alignment;
  style: Alignment;
  project: { share: string; title: string; skill: string } | null;
};
export type Matching = {
  settings: Preferences | null;
  full: boolean;
  gaps: string[];
  matches: Recommendation[];
};
const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const pad = (n: number) => String(n).padStart(2, "0");
const time = (n: number) => pad(Math.floor(n / 60) % 24) + ":" + pad(n % 60);
const zone = (n: number) => "UTC" + (n < 0 ? "−" : "+") + time(Math.abs(n));
const lengthLabel = (n: number) =>
  [Math.floor(n / 60) ? Math.floor(n / 60) + "h" : "", n % 60 ? (n % 60) + "m" : ""]
    .filter(Boolean)
    .join(" ");
const timeOptions = Array.from({ length: 96 }, (_, i) => (
  <option key={i} value={i * 15}>
    {time(i * 15)}
  </option>
));
const muted = "text-sm leading-6 text-[#4b6370]";
const goals = {
  learn: "learn something new",
  compete: "compete for a prize",
  ship: "ship a prototype",
  either: "explore ideas",
};
const defaults = (): Preferences => ({
  needs: [],
  days: [0, 1, 2, 3, 4, 5, 6],
  start: 1080,
  end: 1320,
  offset: -new Date().getTimezoneOffset(),
  style: "either",
  goal: "either",
  history: false,
});

export function MatchDetails({ match, settings }: { match: Recommendation; settings: Preferences }) {
  const { offset } = settings;
  const { begin, longest, total } = match.time;
  const day = (n: number) => weekdays[Math.floor(n / 1440) % 7];
  const end = begin + longest;
  return (
    <section className="space-y-2 rounded-2xl bg-[#ecf6f0] p-4 text-sm leading-6 text-[#204e41]">
      <h4 className="font-bold">Covers {match.fills.join(", ")}</h4>
      <p className="flex items-start gap-2">
        <Clock3 className="mt-1 shrink-0" size={16} aria-hidden />
        <span>
          {lengthLabel(total)} together per week. Longest window · {day(begin)} {time(begin)} –{" "}
          {day(begin) !== day(end) ? day(end) + " " : ""}
          {time(end)} ({zone(offset)}).
        </span>
      </p>
      {match.mutual.length > 0 && <p>You can help with {match.mutual.join(", ")}.</p>}
      <p>
        {match.style === "same"
          ? settings.style === "pair"
            ? "You both prefer live collaboration."
            : "You both prefer independent work."
          : match.style === "different"
            ? "Different work styles. Discuss how often to meet."
            : "At least one of you is flexible about work style."}
        <br />
        {match.goal === "same"
          ? "You both want to " + goals[settings.goal] + "."
          : match.goal === "different"
            ? "Different project goals. Agree on priorities first."
            : "At least one of you is flexible about the project goal."}
      </p>
      {match.project && (
        <p>
          Mentions {match.project.skill} in{" "}
          <Link
            href={"/passport/" + match.project.share}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold underline underline-offset-2"
          >
            {match.project.title} ↗
          </Link>{" "}
          on Passport.
        </p>
      )}
    </section>
  );
}
type Props = {
  matching?: Matching;
  startPost: () => void;
  save: (prefs: Preferences | null) => Promise<void>;
  refresh: () => Promise<void>;
  skills: (tags: string[], set: (next: string[]) => void) => ReactNode;
};

export function CompatibilityPanel({ matching, startPost, save, refresh, skills }: Props) {
  const active = matching?.settings;
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [prefs, set] = useState<Preferences>(defaults);
  function edit() {
    set(active || defaults());
    setEditing(true);
    setError("");
  }
  async function update(value: Preferences | null | "refresh") {
    setError("");
    if (
      value &&
      value !== "refresh" &&
      (!value.days.length ||
        !value.needs.length ||
        value.needs.length > 8 ||
        (value.end - value.start + 1440) % 1440 < 30)
    ) {
      setError("Choose 1–8 missing skills, at least one start day and 30 minutes or more.");
      return;
    }
    setBusy(true);
    try {
      if (value === "refresh") await refresh();
      else await save(value);
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t update matching. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const already = active?.needs.filter((s) => !matching?.gaps.includes(s)) || [];
  return (
    <section
      aria-label="Teammate compatibility"
      className="space-y-3 rounded-2xl border border-[#eddaca] bg-[#fffbf6] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Compass aria-hidden className="mt-0.5 shrink-0 text-[#9a4718]" size={21} />
          <div>
            <h3 className="text-lg font-bold">Teammate compatibility</h3>
            {!active ? (
              <p className={muted}>
                Find people who can fill skill gaps and work at the same time. No project history required.
              </p>
            ) : (
              <p className={muted}>
                Matching on ·{" "}
                {active.days.length === 7 ? "Daily" : active.days.map((d) => weekdays[d]).join(", ")} ·{" "}
                {time(active.start)} – {time(active.end)} {active.end < active.start ? "next day " : ""}(
                {zone(active.offset)})
              </p>
            )}
          </div>
        </div>
        {!editing && (
          <div className="flex flex-wrap gap-2">
            {active && (
              <button
                type="button"
                disabled={busy}
                onClick={() => update("refresh")}
                className={styles.secondary}
              >
                Refresh matches
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={matching ? edit : startPost}
              className={active ? styles.secondary : styles.primary}
            >
              {active ? "Edit preferences" : matching ? "Set up matching" : "Create a post to match"}
            </button>
          </div>
        )}
      </div>
      {editing ? (
        <form
          className="border-t border-[#efded0] pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) void update(prefs);
          }}
        >
          <fieldset disabled={busy} className={styles.form}>
            {skills(prefs.needs, (needs) => set({ ...prefs, needs }))}
            <p className={muted}>
              Add up to eight skills your team needs. Skills already listed on opted-in team posts in this
              workspace count as covered.
            </p>
            <fieldset className="space-y-2">
              <legend className="text-sm font-bold">Available on</legend>
              <div className="flex flex-wrap gap-2">
                {weekdays.map((day, i) => (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={prefs.days.includes(i)}
                    className={prefs.days.includes(i) ? styles.primary : styles.secondary}
                    onClick={() =>
                      set({
                        ...prefs,
                        days: prefs.days.includes(i) ? prefs.days.filter((d) => d !== i) : [...prefs.days, i],
                      })
                    }
                  >
                    {day}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-3">
              <label>
                From
                <select
                  className={styles.field}
                  value={prefs.start}
                  onChange={(e) => set({ ...prefs, start: Number(e.target.value) })}
                >
                  {timeOptions}
                </select>
              </label>
              <label>
                Until
                <select
                  className={styles.field}
                  value={prefs.end}
                  onChange={(e) => set({ ...prefs, end: Number(e.target.value) })}
                >
                  {timeOptions}
                </select>
              </label>
              <label>
                UTC offset
                <select
                  className={styles.field}
                  value={prefs.offset}
                  onChange={(e) => set({ ...prefs, offset: Number(e.target.value) })}
                >
                  {Array.from({ length: 105 }, (_, i) => 15 * i - 720).map((n) => (
                    <option key={n} value={n}>
                      {zone(n)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className={muted}>
              Repeat each selected day. An earlier end time means the next morning. This offset stays fixed
              until you change it.
            </p>
            <div className={styles.split}>
              <label>
                Work style
                <select
                  className={styles.field}
                  value={prefs.style}
                  onChange={(e) => set({ ...prefs, style: e.target.value as Preferences["style"] })}
                >
                  <option value="either">Flexible</option>
                  <option value="pair">Work together live</option>
                  <option value="async">Work independently</option>
                </select>
              </label>
              <label>
                Project goal
                <select
                  className={styles.field}
                  value={prefs.goal}
                  onChange={(e) => set({ ...prefs, goal: e.target.value as Preferences["goal"] })}
                >
                  <option value="either">Flexible</option>
                  <option value="learn">Learn something new</option>
                  <option value="ship">Ship a prototype</option>
                  <option value="compete">Compete for a prize</option>
                </select>
              </label>
            </div>
            <label className="!flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0"
                checked={prefs.history}
                onChange={(e) => set({ ...prefs, history: e.target.checked })}
              />
              Include relevant case studies from my public Passport
            </label>
            <p className={muted}>
              Only the three most recent entries listed on your public profile are considered. Matching shares
              reasons and shared hours with other opted-in participants for this event. Your full schedule
              stays private. Turning matching off clears your preferences and keeps your regular post visible.
            </p>
            <div className="flex flex-wrap gap-2">
              <button className={styles.primary}>{active ? "Save preferences" : "Turn on matching"}</button>
              <button
                type="button"
                className={styles.secondary}
                onClick={() => {
                  setEditing(false);
                  setError("");
                }}
              >
                Cancel
              </button>
            </div>
          </fieldset>
        </form>
      ) : (
        active &&
        matching && (
          <>
            {matching.gaps.length > 0 && (
              <p className="text-sm">
                <strong>Looking for</strong> · {matching.gaps.join(", ")}
              </p>
            )}
            {already.length > 0 && <p className={muted}>Already covered · {already.join(", ")}</p>}
            <p role="status" className="text-sm font-bold">
              {matching.full
                ? "Your team is full."
                : !matching.gaps.length
                  ? "All requested skills are covered."
                  : matching.matches.length
                    ? matching.matches.length +
                      " compatible " +
                      (matching.matches.length === 1 ? "teammate" : "teammates")
                    : "No compatible teammates yet. Try a wider time window or different skills."}
            </p>
            <p className={muted}>
              Matches need a missing skill and at least 30 shared minutes. We rank by skills covered, work
              preferences and mutual needs, then shared time. A relevant public project can break a tie.
            </p>
          </>
        )
      )}
      {active && (
        <button
          type="button"
          className="min-h-11 text-sm font-bold text-[#90321f] underline underline-offset-4"
          disabled={busy}
          onClick={() => update(null)}
        >
          Turn off matching and clear preferences
        </button>
      )}
      {busy && (
        <p role="status" className="flex items-center gap-2 text-sm">
          <LoaderCircle size={16} className="motion-safe:animate-spin" aria-hidden />
          Updating matches…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm font-bold text-red-800">
          {error}
        </p>
      )}
    </section>
  );
}
