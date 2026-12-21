"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlarmClock,
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Flame,
  LoaderCircle,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Timer,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import styles from "./workspace.module.css";

type Count = { done: number; total: number };
type Member = { id: string; name: string; role: string | null; load: number };
type Item = {
  key: string;
  title: string;
  source: string;
  detail: string;
  priority: string;
  owner: string;
  id: string;
  failure?: string;
  blocker: string;
  blocked: boolean;
  optional: boolean;
  canCut: boolean;
  cut: boolean;
  minutes: number;
  start: number;
  end: number;
  late: boolean;
};
type Room = {
  revision: string | null;
  date: string | null;
  now: number;
  deadline: string | null;
  changed: boolean;
  buffer: number;
  emergency: boolean;
  team: Member[];
  workMinutes: number;
  blockers: number;
  required: number;
  closed: boolean;
  stage: string;
  tasks: Count;
  list: Count;
  items: Item[];
  guardian: Count & {
    checked: string | null;
    fresh: boolean;
    confirmed: boolean;
    reviews: { title: string; message: string }[];
  };
};
type Props = { workspace: string; onHandoff?: () => void; openTab: (value: string) => void };
const panel = styles.panel + " space-y-4";
const row = "flex flex-wrap items-center gap-2";
const muted = "text-sm leading-6 text-[#506672]";
const label = "text-xs font-bold uppercase tracking-wider";
const format = (ms: number) =>
  new Date(ms).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
function duration(m: number) {
  return m >= 60 ? Math.floor(m / 60) + "h" + (m % 60 ? " " + (m % 60) + "m" : "") : m + "m";
}
function countdown(ms: number) {
  const n = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
function localDate(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function Meter({ title, data }: { title: string; data: Count }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap justify-between gap-1 text-sm">
        <strong>{title}</strong>
        <span>{data.total ? data.done + " / " + data.total : "None yet"}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[#f2e9e0]">
        <div
          className="h-full bg-[#2f795e]"
          style={{ width: (data.total ? (100 * data.done) / data.total : 0) + "%" }}
        />
      </div>
    </div>
  );
}

async function request(workspace: string, signal: AbortSignal, body?: object) {
  const { data } = await createClient().auth.getSession();
  if (!data.session) throw Error("Sign in to open the War Room.");
  const response = await fetch(
    (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000") +
      "/api/hackathons/" +
      encodeURIComponent(workspace) +
      "/war-room",
    {
      method: body ? "POST" : "GET",
      cache: "no-store",
      signal: AbortSignal.any([signal, AbortSignal.timeout(16000)]),
      headers: { Authorization: "Bearer " + data.session.access_token, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  if (!response.ok) {
    const reason = await response.json().catch(() => null);
    throw Error(reason?.error || "Could not reach the War Room. Try refreshing.");
  }
  return response;
}

export default function WarRoom({ workspace, openTab, onHandoff }: Props) {
  const [room, setRoom] = useState<Room>();
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<{ key: string; revision: string | null }>();
  const clockOffset = useRef(0);
  const current = useRef<AbortController | null>(null);
  const writing = useRef(false);

  const sync = useCallback(
    async (body?: object) => {
      if (writing.current || (!body && current.current)) return;
      current.current?.abort();
      const controller = new AbortController();
      current.current = controller;
      writing.current = !!body;
      if (body) {
        setBusy(true);
        setNotice("");
      }
      try {
        if (body) {
          await request(workspace, controller.signal, body);
          if (controller.signal.aborted) return;
          setEditor(undefined);
          setNotice("Saved for the team.");
        }
        const response = await request(workspace, controller.signal);
        const fresh: Room = await response.json();
        if (controller.signal.aborted) return;
        clockOffset.current = fresh.now - Date.now();
        setRoom(fresh);
        setNow(fresh.now);
        setError("");
      } catch (e) {
        if (!controller.signal.aborted)
          setError(e instanceof Error ? e.message : "Could not update the plan.");
      } finally {
        if (current.current === controller) {
          current.current = null;
          writing.current = false;
          setBusy(false);
        }
      }
    },
    [workspace],
  );

  useEffect(() => {
    function poll() {
      if (!document.hidden) void sync();
    }
    poll();
    const id = window.setInterval(poll, 30000);
    const ticker = window.setInterval(() => setNow(Date.now() + clockOffset.current), 1000);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(id);
      clearInterval(ticker);
      document.removeEventListener("visibilitychange", poll);
      current.current?.abort();
      current.current = null;
      writing.current = false;
    };
  }, [sync]);

  if (!room)
    return (
      <section className={panel}>
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button className={styles.secondary} onClick={() => sync()}>
              Retry
            </button>
          </>
        ) : (
          <p className={row} role="status">
            <LoaderCircle size={20} className="motion-safe:animate-spin" />
            Loading team progress…
          </p>
        )}
      </section>
    );
  const { deadline, guardian, team, buffer, closed, revision } = room;
  const left = deadline ? Date.parse(deadline) - now : null;
  const usable = left === null ? null : Math.max(0, Math.floor(left / 60000) - buffer);
  const excess = usable === null ? 0 : Math.max(0, room.workMinutes - usable);
  const finalAt = deadline ? Date.parse(deadline) - buffer * 60000 : null;
  const stale = !!error || now - room.now > 65000;
  const outdated = editor && editor.revision !== revision;
  const queue = room.items
    .filter((i) => !i.cut)
    .sort((a, b) => a.start - b.start || Number(b.blocked) - Number(a.blocked));
  const cuts = room.items.filter((i) => i.cut);
  const activeBlockers = queue.filter((i) => i.blocked);
  const canSubmit =
    !room.required &&
    !stale &&
    guardian.fresh &&
    guardian.checked &&
    now - Date.parse(guardian.checked) < 3600000 &&
    !!left &&
    left > 0;
  const title = closed
    ? "Event marked " + room.stage
    : stale
      ? "Refresh to confirm readiness"
      : left !== null && left <= 0
        ? "Submission deadline passed"
        : canSubmit
          ? "Ready for final upload"
          : room.blockers
            ? room.blockers + " blocker" + (room.blockers === 1 ? "" : "s") + " to resolve"
            : !deadline
              ? "Confirm the submission deadline"
              : usable === 0
                ? "Upload window started"
                : excess
                  ? "Plan runs over time"
                  : "Submission in progress";
  const edit = (key: string) => {
    setEditor({ key, revision });
    setNotice("");
  };
  const save = (values: object) => sync({ revision: editor ? editor.revision : revision, ...values });
  const controls = (
    <div className={row}>
      <button className={styles.primary} disabled={busy || outdated} type="submit">
        {busy ? "Saving…" : "Save for team"}
      </button>
      <button className={styles.secondary} disabled={busy} type="button" onClick={() => setEditor(undefined)}>
        Cancel
      </button>
      {outdated && (
        <p role="alert" className="text-sm text-[#923123]">
          The plan changed. Cancel and reopen this editor to use the new settings.
        </p>
      )}
    </div>
  );
  function clock(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const value = String(fields.get("cutoff"));
    const d = new Date(value);
    if (!Number.isFinite(+d) || localDate(d.toISOString()) !== value) {
      setError("Enter a valid deadline in your local time zone.");
      return;
    }
    void save({ action: "clock", deadline: d.toISOString(), buffer: Number(fields.get("buffer")) });
  }
  function change(e: FormEvent<HTMLFormElement>, key: string) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    void save({
      action: "item",
      key,
      owner: fields.get("owner"),
      minutes: Number(fields.get("minutes")),
      blocker: fields.get("blocker"),
      optional: fields.has("optional") && !String(fields.get("blocker") || "").trim(),
    });
  }
  function job(item: Item) {
    const name = team.find((m) => m.id === item.id)?.name;
    const editing = editor?.key === item.key;
    return (
      <li
        key={item.key}
        className={styles.tile + " space-y-3 " + (item.blocked ? "!border-[#e8b19d] !bg-[#fff8f4]" : "")}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className={row + " text-xs font-bold text-[#526672]"}>
              <span>{item.source}</span>
              {item.blocked ? (
                <span className="text-[#a13324]">Blocked</span>
              ) : (
                <span>{item.optional ? "Optional" : "Protected"}</span>
              )}
              {item.late && <span className="text-[#a13324]">Over budget</span>}
            </div>
            <h4 className="font-bold">{item.title}</h4>
          </div>
          {!editing && (
            <button
              disabled={busy || !!editor}
              className={styles.action}
              onClick={() => edit(item.key)}
              aria-label={"Plan " + item.title}
            >
              <Pencil size={17} />
            </button>
          )}
        </div>
        {item.failure && <p className="text-sm text-[#943528]">{item.failure}</p>}
        {item.blocker && <p className="text-sm font-semibold text-[#943528]">{item.blocker}</p>}
        <p className={muted}>
          {item.source === "Progress"
            ? "Stage · " + item.detail + " · " + item.priority + " priority"
            : item.detail}
        </p>
        <div className={row}>
          <span className={styles.tag + " bg-[#e9f4ee] text-[#246047]"}>{name}</span>
          <span className={styles.tag + " bg-[#f0f4f6] text-[#284f63]"}>
            <Timer size={14} />
            {duration(item.minutes)}
          </span>
          {!item.cut && !closed && (left === null || left > 0) && (
            <span className="text-xs font-bold text-[#526672]">
              {item.start ? "Start in " + duration(item.start) : "Start now"}
            </span>
          )}
        </div>
        {editing && (
          <form className={styles.form + " border-t pt-3"} onSubmit={(e) => change(e, item.key)}>
            <div className={styles.split}>
              <label>
                Plan owner
                <select name="owner" className={styles.field} defaultValue={item.owner}>
                  <option value="auto">Use task owner or balance workload</option>
                  {team.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} · {m.role || "Member"}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Minutes remaining
                <input
                  name="minutes"
                  className={styles.field}
                  type="number"
                  min={1}
                  max={1440}
                  defaultValue={item.minutes}
                  required
                />
              </label>
            </div>
            <label>
              Blocker (clear when resolved)
              <input
                className={styles.field}
                name="blocker"
                maxLength={240}
                defaultValue={item.blocker}
                placeholder="What’s stopping this work?"
              />
            </label>
            {item.canCut && (
              <label className="!flex items-center">
                <input
                  type="checkbox"
                  name="optional"
                  defaultChecked={item.optional}
                  className="size-4 accent-[#1b3a47]"
                />
                Optional · safe to defer if time runs short
              </label>
            )}
            <p className={muted}>
              Assignments and estimates apply to this plan. Blocked work must stay protected. Guardian
              failures clear after a successful recheck.
            </p>
            {controls}
          </form>
        )}
      </li>
    );
  }
  return (
    <section aria-label="Hackathon War Room" className="space-y-4">
      <div className={styles.panel + " !bg-[#1b3a47] !text-white"}>
        <div className={styles.heading}>
          <div className="min-w-0 space-y-2">
            <h2 className={row + " " + label + " text-[#ffcca4]"}>
              <ShieldCheck size={18} />
              Hackathon War Room
            </h2>
            <h3 className="text-2xl font-bold !text-white" aria-live="polite">
              {title}
            </h3>
            <p className="text-sm leading-6 text-[#e3eef0]">
              {closed
                ? "Review the team’s remaining work and last submission check."
                : left !== null && left <= 0
                  ? "Check whether the organizer still accepts submissions."
                  : left === null
                    ? "Set the official cutoff in your local time to plan the final handoff."
                    : canSubmit
                      ? "Upload the final files and save the confirmation receipt."
                      : excess
                        ? "Short by " + duration(excess) + ". Reassign protected work or reduce its scope."
                        : "The plan reserves " + duration(buffer) + " for upload and confirmation."}
            </p>
          </div>
          <div className="shrink-0 rounded-2xl bg-white/10 px-5 py-4">
            <div className={row + " text-sm text-[#f4e4d5]"}>
              <AlarmClock size={16} />
              Time to submit
            </div>
            <div role="timer" className="my-1 text-3xl font-bold tabular-nums">
              {left === null ? "--:--:--" : countdown(left)}
            </div>
            <p className="text-xs">
              {deadline
                ? format(Date.parse(deadline)) + " · local time"
                : room.date
                  ? "Event date · " + room.date
                  : "Time unconfirmed"}
            </p>
          </div>
        </div>
        <div className={row + " mt-5 border-t border-white/20 pt-4"}>
          <button className={styles.secondary} onClick={() => edit("clock")} disabled={busy || !!editor}>
            {deadline ? "Edit deadline" : "Set deadline"}
          </button>
          <button
            className={styles.secondary + " " + (room.emergency ? "!bg-[#ffceab]" : "")}
            aria-pressed={room.emergency}
            onClick={() => save({ action: "mode", emergency: !room.emergency })}
            disabled={busy || !!editor}
          >
            <Flame size={16} />
            {room.emergency ? "Exit emergency mode" : "Emergency mode"}
          </button>
          <button
            onClick={() => sync()}
            className="inline-flex min-h-11 items-center gap-2 px-2 text-sm font-bold"
            disabled={busy}
          >
            <RefreshCw size={15} />
            Refresh plan
          </button>
          <span className="text-xs text-[#e3eef0]">
            Updates every 30s · {new Date(room.now).toLocaleTimeString()}
          </span>
        </div>
      </div>
      {error && (
        <p className="rounded-xl bg-white p-4 text-[#96332b]" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm font-bold text-[#236046]">
          {notice}
        </p>
      )}
      {room.changed && (
        <p role="alert" className={styles.panel}>
          The event date changed. Confirm the new time before relying on this plan.
        </p>
      )}
      {editor?.key === "clock" && (
        <form className={styles.panel + " " + styles.form} onSubmit={clock}>
          <h3 className="text-lg font-bold">Set the team deadline</h3>
          <p className={muted}>
            Check the organizer’s time zone. Enter the cutoff in{" "}
            {Intl.DateTimeFormat().resolvedOptions().timeZone}. Everyone sees the same instant in their local
            time. This only changes the War Room.
          </p>
          <div className={styles.split}>
            <label>
              Submission cutoff
              <input
                className={styles.field}
                name="cutoff"
                type="datetime-local"
                required
                defaultValue={deadline ? localDate(deadline) : ""}
              />
            </label>
            <label>
              Upload buffer in minutes
              <input
                name="buffer"
                className={styles.field}
                type="number"
                min={5}
                max={120}
                defaultValue={buffer}
                required
              />
            </label>
          </div>
          {controls}
        </form>
      )}
      {editor && editor.key !== "clock" && !room.items.some((i) => i.key === editor.key) && (
        <button className={styles.secondary} onClick={() => setEditor(undefined)}>
          Item changed · Close editor
        </button>
      )}
      <div className={styles.panel + " grid gap-5 sm:grid-cols-3"}>
        <Meter title="Tasks done" data={room.tasks} />
        <Meter title="Team checklist" data={room.list} />
        <Meter title="Event requirements" data={guardian} />
      </div>
      <div className={styles.overview}>
        <div className="min-w-0 space-y-4">
          <div className={panel}>
            <div className={styles.heading}>
              <h3 className={row + " text-lg font-bold"}>
                {room.emergency ? "Emergency plan" : "Team plan"}
                <span className={styles.tag + " bg-[#f4eee8]"}>{queue.length} open</span>
              </h3>
              <span className="text-sm font-semibold">
                {duration(room.workMinutes)} estimated
                {usable !== null ? " · " + duration(usable) + " available" : ""}
              </span>
            </div>
            <p className={muted}>
              {room.emergency
                ? "All optional work is deferred. "
                : "Optional tasks move out when they no longer fit. "}
              Use the pencil to set an owner, change an estimate or report a blocker. Only explicitly optional
              tasks can be cut.
            </p>
            {activeBlockers.length > 0 && (
              <p className={row + " text-sm font-bold text-[#96332b]"}>
                <CircleAlert size={16} />
                Resolve first · {activeBlockers.map((i) => i.title).join(", ")}
              </p>
            )}
            {queue.length ? (
              <ul className="space-y-3">{queue.map(job)}</ul>
            ) : (
              <p className={row}>
                <CheckCircle2 size={18} />
                No protected work remains.
              </p>
            )}
            <div className="space-y-1 rounded-xl bg-[#e7f4ec] p-4 text-[#22563d]">
              <h4 className="font-bold">
                {finalAt ? "Start upload by " + format(finalAt) : "Final handoff"} · {duration(buffer)}
              </h4>
              <p className="text-sm leading-6">
                {closed ? "This event is closed in HackTrack. Keep a copy of any submission receipt." :
                  "Upload the final build, verify the submitted links and keep the receipt."}
              </p>
              {!closed && onHandoff && <button className={styles.primary} onClick={onHandoff}>Submission steps</button>}
            </div>
          </div>
          {cuts.length > 0 && (
            <div className={panel}>
              <h3 className="text-lg font-bold">Deferred scope ({cuts.length})</h3>
              <p className={muted}>
                These tasks stay on the Progress board. Clear “Optional” to protect a task.
              </p>
              <ul className="space-y-3">{cuts.map(job)}</ul>
            </div>
          )}
        </div>
        <aside className="min-w-0 space-y-4">
          <div className={panel}>
            <h3 className={row + " text-lg font-bold"}>
              <Users size={18} />
              Team workload
            </h3>
            {team.map((m) => (
              <div key={m.id} className="flex flex-wrap justify-between gap-2 text-sm">
                <strong>{m.name}</strong>
                <span className={usable !== null && m.load > usable ? "font-bold text-[#a13324]" : ""}>
                  {duration(m.load)}
                </span>
              </div>
            ))}
            <p className={muted}>
              Estimates assume parallel work. Adjust the minutes as tasks progress. The upload buffer is
              separate.
            </p>
            <button className={styles.secondary} onClick={() => openTab("progress")}>
              Update progress <ArrowRight size={16} />
            </button>
          </div>
          <div className={panel}>
            <h3 className="text-lg font-bold">Submission readiness</h3>
            <p className="text-sm font-bold">{room.required} protected items open</p>
            <p className={muted}>
              {guardian.checked
                ? "Last Guardian check · " + format(Date.parse(guardian.checked))
                : "Run Submission Guardian from Checklist."}
            </p>
            {guardian.checked && !guardian.fresh && (
              <p className="text-sm font-bold text-[#923123]">A fresh check is required.</p>
            )}
            {guardian.fresh && guardian.reviews.length > 0 && (
              <>
                <h4 className="text-sm font-bold">
                  {guardian.confirmed ? "Manually confirmed" : "Verify manually"}
                </h4>
                {guardian.reviews.map((f, i) => (
                  <p key={i} className={muted}>
                    <strong>{f.title}</strong> · {f.message}
                  </p>
                ))}
                <button
                  className={styles.secondary}
                  disabled={busy || !!editor}
                  onClick={() =>
                    save({ action: "confirm", confirmed: !guardian.confirmed, checked: guardian.checked })
                  }
                >
                  {guardian.confirmed ? "Undo confirmation" : "I checked these items"}
                </button>
              </>
            )}
            <button className={styles.primary} onClick={() => openTab("checklist")}>
              Open checklist <ArrowRight size={16} />
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
}
