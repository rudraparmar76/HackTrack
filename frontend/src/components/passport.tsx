"use client";

import { useProjectPlan } from "./project-brief";

import { useEffect, useState } from "react";
import {
  BookOpen,
  Copy,
  ExternalLink,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  RefreshCw,
  Send,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PassportCard, type Entry, type Story } from "./passport-card";
import styles from "./workspace.module.css";

type Mine = Entry & { revision: string; challenge?: string; share: string | null; listed: boolean };
type State = {
  mine: Mine | null;
  eligible: boolean;
  profile: boolean;
  peers: (Entry & { share: string; endorsed: boolean })[];
};
type Props = { workspace: string; active: boolean; stage: string; event: string };
const fields: [keyof Story, string, number, string][] = [
  ["title", "Project name", 100, "Quiet campus"],
  ["credit", "Public name or alias", 64, "How you want to be credited"],
  ["event", "Hackathon name", 120, "The name to show publicly"],
  ["problem", "The problem", 550, "Who needed help and why?"],
  ["solution", "What we built", 900, "Explain the solution and what changed."],
  ["contribution", "My contribution", 650, "Describe the part you personally delivered."],
  ["link", "Public evidence URL", 1024, "https://github.com/owner/repo/pull/42"],
];
const muted = "text-sm leading-6 text-[#516875]";
const panel = styles.panel + " space-y-4";
const messages: Record<string, string> = {
  save: "Private draft saved. Review it below.",
  verify: "Checked the pull request. Review the evidence before sharing.",
  publish: "Published. Your team can now endorse your contribution.",
  hide: "Entry hidden. The old link and endorsements have been retired.",
  delete: "Draft deleted.",
  endorse: "Endorsement added.",
  withdraw: "Endorsement withdrawn.",
};

async function request(workspace: string, body: object, signal?: AbortSignal): Promise<State> {
  const { data } = await createClient().auth.getSession();
  if (!data.session) throw Error("Sign in again to open your Passport.");
  const res = await fetch(
    (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000") +
      "/api/hackathons/" +
      workspace +
      "/passport",
    {
      method: "POST",
      cache: "no-store",
      signal: signal || AbortSignal.timeout(20000),
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + data.session.access_token },
      body: JSON.stringify(body),
    },
  );
  const json = await res.json();
  if (!res.ok) throw Error(json.error || "Could not update the entry.");
  return json;
}
export default function Passport({ workspace, active, stage, event }: Props) {
  const brief = useProjectPlan()?.brief;
  const [data, setData] = useState<State>();
  const [draft, setDraft] = useState<Story | null>(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [listed, setListed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [confirm, setConfirm] = useState("");
  useEffect(() => {
    if (!active) return;
    const abort = new AbortController();
    request(workspace, { op: "read" }, AbortSignal.any([abort.signal, AbortSignal.timeout(18000)]))
      .then((next) => {
        if (!abort.signal.aborted) {
          setData(next);
          setError("");
          setConfirm("");
        }
      })
      .catch(() => {
        if (!abort.signal.aborted) setError("Couldn’t load Passport. Try refreshing.");
      });
    return () => abort.abort();
  }, [workspace, active, stage, refresh]);
  const mine = data?.mine;
  const link = mine?.share ? window.location.origin + "/passport/" + mine.share : "";
  async function act(op: string, target?: string) {
    if (busy) return;
    setBusy(op);
    setError("");
    setMessage("");
    setConfirm("");
    try {
      const next = await request(workspace, {
        op,
        revision: mine?.revision,
        story: op === "save" ? draft : undefined,
        target,
        listed: op === "publish" && listed,
      });
      setData(next);
      if (!target) {
        setDraft(null);
        setListed(false);
      }
      setMessage(messages[op]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try refreshing.");
    } finally {
      setBusy("");
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Passport link copied.");
    } catch {
      setMessage("Select the link below and copy it manually.");
    }
  }
  function edit() {
    setDraft(
      mine?.story || { title: brief?.title ?? "", credit: "", event, problem: brief?.problem ?? "", solution: brief?.solution ?? "", contribution: "", link: brief?.repository || brief?.deployment || brief?.video || "" },
    );
    setMessage("");
    setError("");
    setConfirm("");
  }
  return (
    <div className="space-y-5">
      <section className={panel}>
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="hidden rounded-2xl bg-[#ffecdc] p-3 text-[#944317] sm:block">
              <BookOpen aria-hidden />
            </span>
            <div>
              <h2 className="text-xl font-bold">Hackathon Passport</h2>
              <p className={muted}>Show what you built, what you contributed and what others can verify.</p>
            </div>
          </div>
          <button
            className={styles.secondary}
            disabled={!!busy}
            onClick={() => {
              setRefresh((x) => x + 1);
              setMessage("");
            }}
          >
            <RefreshCw size={16} aria-hidden />
            Refresh
          </button>
        </header>
        {((!data && !error) || busy) && (
          <p role="status" className="flex items-center gap-2 text-sm">
            <LoaderCircle className="motion-safe:animate-spin" size={18} aria-hidden />
            {busy === "verify" ? "Checking GitHub…" : busy ? "Updating Passport…" : "Loading Passport…"}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm font-bold text-red-800">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="text-sm font-bold text-[#24624e]">
            {message}
          </p>
        )}
        {data && !mine && !draft && (
          <div className="space-y-3 rounded-2xl bg-[#fff7ef] p-5">
            <h3 className="flex items-center gap-2 font-bold">
              <LockKeyhole size={17} aria-hidden />
              Start with a private case study
            </h3>
            <p className={muted}>
              Only you can see your draft. Your notes, teammates, tasks and submission files stay in the
              workspace.{" "}
              {data.eligible
                ? "Review everything before sharing."
                : "You can publish after marking the event submitted or recording a win or loss."}
            </p>
            <button className={styles.primary} onClick={edit}>
              {brief ? "Start case study from project" : "Create case study"}
            </button>
          </div>
        )}
      </section>
      {data && draft && !mine?.share ? (
        <form
          className={panel}
          onSubmit={(e) => {
            e.preventDefault();
            void act("save");
          }}
        >
          <h3 className="text-lg font-bold">Private draft</h3>
          {!mine && brief && <p className={muted}>Started from your shared brief. Check what shipped and make sure your evidence is public. Add your name and personal contribution.</p>}
          <p className={muted}>
            All seven fields will appear if you publish. Use public information only. Leave out private links,
            contact details and team discussions.
          </p>
          <fieldset disabled={!!busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
            {fields.map(([key, label, max, placeholder]) => {
              const multi = ["problem", "solution", "contribution"].includes(key);
              const props = {
                required: true,
                maxLength: max,
                placeholder,
                value: draft[key],
                className: styles.field + " mt-1.5",
                onChange: (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) =>
                  setDraft({ ...draft, [key]: e.target.value }),
              };
              return (
                <label
                  key={key}
                  className={
                    "min-w-0 text-sm font-bold " +
                    (key === "title" || key === "credit" ? "" : "sm:col-span-2")
                  }
                >
                  {label}
                  {multi ? (
                    <textarea rows={3} {...props} />
                  ) : (
                    <input type={key === "link" ? "url" : "text"} {...props} />
                  )}
                </label>
              );
            })}
          </fieldset>
          <p className={muted}>
            Use a public project page, demo or repository. A merged GitHub pull request also supports
            independent checks. {mine?.proof && "Saving changes clears the previous check."}
          </p>
          <div className="flex flex-wrap gap-2">
            <button disabled={!!busy} type="submit" className={styles.primary}>
              Save private draft
            </button>
            <button
              type="button"
              disabled={!!busy}
              className={styles.secondary}
              onClick={() => {
                setDraft(null);
                setError("");
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        mine && (
          <div className={styles.overview}>
            <div className="min-w-0 space-y-2">
              <h3 className="px-1 text-sm font-bold">{link ? "Published case study" : "Private preview"}</h3>
              <PassportCard entry={mine} />
            </div>
            <aside className="min-w-0 space-y-4">
              {link ? (
                <section className={panel}>
                  <h3 className="text-lg font-bold">Sharing is on</h3>
                  <p className={muted}>
                    Anyone with this link can read your case study.{" "}
                    {mine.listed
                      ? "It also appears on your profile when public."
                      : "It isn’t listed on your profile."}
                  </p>
                  <input
                    readOnly
                    aria-label="Passport share link"
                    className={styles.field}
                    value={link}
                    onFocus={(e) => e.target.select()}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button onClick={copy} className={styles.primary}>
                      <Copy size={16} aria-hidden />
                      Copy link
                    </button>
                    <a href={link} target="_blank" rel="noopener noreferrer" className={styles.secondary}>
                      Open <ExternalLink size={16} aria-hidden />
                    </a>
                  </div>
                  <p className={muted}>
                    Hide to edit. Hiding retires the link and removes endorsements. Your draft stays private.
                  </p>
                  <button disabled={!!busy} className={styles.secondary} onClick={() => setConfirm("hide")}>
                    <EyeOff size={16} aria-hidden />
                    Hide entry
                  </button>
                </section>
              ) : (
                <>
                  {mine.challenge && (
                    <section className={panel}>
                      <h3 className="flex items-center gap-2 font-bold">
                        <ShieldCheck size={19} aria-hidden />
                        GitHub evidence
                      </h3>
                      <p className={muted}>
                        Check whether GitHub reports this pull request as merged. The check sends the public
                        repository and pull request number to GitHub.
                      </p>
                      {mine.proof?.controlled ? (
                        <p className={muted}>
                          Account control confirmed. You can remove the code from your GitHub bio.
                        </p>
                      ) : (
                        <>
                          <p className={muted}>
                            To also prove you control the author account, temporarily add this code to its
                            public GitHub bio before checking.
                          </p>
                          <code className="block select-all rounded-xl bg-[#f3f6f6] p-3 text-sm">
                            {mine.challenge}
                          </code>
                          <button
                            disabled={!!busy}
                            className={styles.secondary}
                            onClick={() => act("verify")}
                          >
                            Check GitHub evidence
                          </button>
                        </>
                      )}
                    </section>
                  )}
                  <section className={panel}>
                    <h3 className="text-lg font-bold">Share your case study</h3>
                    <p className={muted}>
                      {data?.eligible
                        ? "Publishing makes this preview visible to teammates and anyone with the link. Your workspace stays separate."
                        : "Mark the event as submitted or record a win or loss before publishing."}
                    </p>
                    {data?.profile ? (
                      <label className="flex items-start gap-2 text-sm font-semibold">
                        <input
                          type="checkbox"
                          className="mt-0.5 size-4 shrink-0"
                          checked={listed}
                          onChange={(e) => setListed(e.target.checked)}
                        />
                        Also list on my public profile
                      </label>
                    ) : (
                      <p className={muted}>You can share a link without a public profile.</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        className={styles.primary}
                        disabled={!data?.eligible || !!busy}
                        onClick={() => act("publish")}
                      >
                        <Send size={16} aria-hidden />
                        Publish entry
                      </button>
                      <button disabled={!!busy} className={styles.secondary} onClick={edit}>
                        <Pencil size={16} aria-hidden />
                        Edit draft
                      </button>
                    </div>
                    <button
                      className="min-h-11 text-sm font-bold text-red-800"
                      disabled={!!busy}
                      onClick={() => setConfirm("delete")}
                    >
                      Delete draft
                    </button>
                  </section>
                </>
              )}
              {confirm && (
                <section className={panel}>
                  <p className="font-bold">
                    {confirm === "hide"
                      ? "Retire the public link and remove endorsements?"
                      : "Permanently delete your draft?"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button className={styles.primary} onClick={() => act(confirm)}>
                      {confirm === "hide" ? "Confirm hide" : "Confirm delete"}
                    </button>
                    <button className={styles.secondary} onClick={() => setConfirm("")}>
                      Cancel
                    </button>
                  </div>
                </section>
              )}
            </aside>
          </div>
        )
      )}
      {data && (
        <section className={panel}>
          <h3 className="text-lg font-bold">Teammate case studies</h3>
          <p className={muted}>
            {data.peers.length
              ? "Endorse only the contribution you witnessed. Visitors see the count without your name. You can withdraw at any time."
              : "When teammates publish their entries, you can review and endorse their contributions here."}
          </p>
          {data.peers.map((peer) => (
            <div key={peer.share} className="space-y-3">
              <PassportCard entry={peer} />
              <button
                disabled={!!busy}
                className={peer.endorsed ? styles.secondary : styles.primary}
                onClick={() => act(peer.endorsed ? "withdraw" : "endorse", peer.share)}
              >
                {peer.endorsed ? "Withdraw endorsement" : "Endorse contribution"}
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
