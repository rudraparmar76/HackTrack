"use client";
import { useState, useEffect, useRef } from "react";
import { CalendarDays, Github, Plug } from "lucide-react";
import Link from "next/link";
import { authorize, connection, type Connections, type Provider } from "@/lib/connections";
import styles from "./workspace.module.css";

function failure(e: unknown) {
  return e instanceof Error ? e.message : "Try again.";
}
export function ConnectedApps() {
  const [data, setData] = useState<Connections>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const token = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let current = true;
    if (window.location.hash === "#connections") {
      document.getElementById("connections")?.focus();
    }
    connection<Connections>({ operation: "status" })
      .then((value) => {
        if (!current) return;
        setData(value);
        const params = new URL(location.href).searchParams;
        const p = params.get("connected");
        if (params.get("installed") === "github")
          setNotice(
            value.github
              ? "Back from GitHub. Refresh Private repositories in your project to check access."
              : "Back from GitHub. Connect GitHub here to check access to your selected repositories.",
          );
        if ((p === "google" && value.google) || (p === "github" && value.github))
          setNotice("Connected successfully.");
      })
      .catch((e) => {
        if (current) setNotice(failure(e));
      });
    return () => {
      current = false;
    };
  }, []);
  async function action(provider: Provider, operation: string) {
    setBusy(true);
    setNotice("");
    try {
      if (operation === "start") return await authorize(provider);
      const value = operation === "token" ? token.current?.value.trim() : undefined;
      if (token.current) token.current.value = "";
      await connection({ provider, operation, token: value });
      setData(await connection({ operation: "status" }));
      setNotice(
        operation === "disconnect"
          ? "Disconnected. Previously imported details and calendar events are unchanged."
          : "GitHub connected.",
      );
    } catch (e) {
      setNotice(failure(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="connections" tabIndex={-1} className={styles.panel + " space-y-4 scroll-mt-20 md:col-span-full"}>
      <h2 className="flex items-center gap-2 text-xl font-bold">
        <Plug size={20} />
        Connected apps
      </h2>
      {data ? (
        <div className={styles.split}>
          {(["github", "google"] as const).map((provider) => {
            const github = provider === "github",
              name = github ? "GitHub" : "Google Calendar",
              connected = data[provider];
            const enabled = github ? data.githubEnabled : data.googleEnabled;
            return (
              <section
                key={provider}
                className="min-w-0 space-y-3 rounded-2xl border border-[#e8dfd3] bg-[#fffbf5] p-4 text-sm"
              >
                <h3 className="flex flex-wrap items-center gap-2 text-base">
                  {github ? <Github size={18} /> : <CalendarDays size={18} />}
                  {name}
                  {connected && (
                    <span className="rounded-full bg-[#dcf3e4] px-2 py-1 text-xs font-bold text-[#225d43]">
                      {github ? "@" + connected : "Connected"}
                    </span>
                  )}
                </h3>
                <p>
                  {github
                    ? "For private repositories, grant access to the GitHub App first. Then open Overview → Set up project or Edit project → Import from GitHub → Private repositories."
                    : "New hackathons and date edits sync to your HackTrack calendar within a few minutes. Only events you own sync automatically. Existing events stay unchanged until edited or synced manually."}
                </p>
                {!github && connected && (
                  <label className="flex items-center gap-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={data.automatic ?? true}
                      disabled={busy}
                      onChange={async (e) => {
                        const automatic = e.currentTarget.checked;
                        setData({ ...data, automatic });
                        setBusy(true);
                        setNotice("");
                        try {
                          await connection({ operation: "automatic", provider: "google", automatic });
                          setNotice(
                            automatic
                              ? "Automatic sync enabled for future changes."
                              : "Automatic sync paused. Existing calendar dates are unchanged.",
                          );
                        } catch (e) {
                          setData(data);
                          setNotice(failure(e));
                        } finally {
                          setBusy(false);
                        }
                      }}
                    />
                    Automatically sync my hackathon dates
                  </label>
                )}
                <div className="flex flex-wrap gap-2">
                  {enabled && (
                    <button
                      disabled={busy}
                      className={connected ? styles.secondary : styles.primary}
                      onClick={() => action(provider, "start")}
                    >
                      {connected ? "Reconnect " : "Connect "}
                      {name}
                    </button>
                  )}
                  {connected && (
                    <button
                      className={styles.secondary}
                      disabled={busy}
                      onClick={() => action(provider, "disconnect")}
                    >
                      Disconnect {name}
                    </button>
                  )}
                </div>
                {github && data.install && (
                  <a
                    className="inline-block font-bold underline"
                    href={data.install}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Grant access to selected repositories
                  </a>
                )}
                {!enabled && (
                  <p>
                    OAuth setup pending.{" "}
                    {github
                      ? "You can connect with a token below."
                      : "Subscribe to event dates from Overview."}
                  </p>
                )}
                {github && !connected && (
                  <details>
                    <summary className="cursor-pointer font-semibold">
                      Connect with a fine-grained token
                    </summary>
                    <p className="my-2">
                      Use a{" "}
                      <a
                        className="underline"
                        target="_blank"
                        rel="noreferrer"
                        href="https://github.com/settings/personal-access-tokens/new"
                      >
                        token
                      </a>{" "}
                      for selected repositories with read-only Metadata. HackTrack encrypts and saves it until
                      you disconnect.
                    </p>
                    <input
                      aria-label="Read-only GitHub token"
                      ref={token}
                      className={styles.field}
                      type="password"
                      autoComplete="off"
                    />
                    <button
                      className={styles.secondary + " mt-2"}
                      disabled={busy}
                      onClick={() => action(provider, "token")}
                    >
                      Save GitHub connection
                    </button>
                  </details>
                )}
                {connected && (
                  <a
                    className="block underline"
                    target="_blank"
                    rel="noreferrer"
                    href={
                      github
                        ? "https://github.com/settings/apps/authorizations"
                        : "https://myaccount.google.com/connections"
                    }
                  >
                    Manage access at {name}
                  </a>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        !notice && <p>Loading connections…</p>
      )}
      <p className="text-sm text-[#506977]">
        Disconnecting removes saved credentials from HackTrack. You can also revoke access with the provider.
      </p>
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}

export function CalendarConnection({ id, hasDates }: { id: string; hasDates: boolean }) {
  const [google, setGoogle] = useState(false);
  const [automatic, setAutomatic] = useState(true);
  const [active, setActive] = useState(false);
  const [url, setUrl] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  async function run(operation: string) {
    setBusy(true);
    setNotice("");
    try {
      if (operation === "status") {
        const [data, feed] = await Promise.all([
          connection<Connections>({ operation }),
          connection<{ active: boolean }>({ operation }, id),
        ]);
        setGoogle(data.google);
        setAutomatic(data.automatic ?? true);
        setActive(feed.active);
        setLoaded(true);
      } else if (operation === "sync") {
        const data = await connection<{ count: number }>({ operation, provider: "google", eventId: id });
        setNotice(
          data.count + (data.count === 1 ? " date" : " dates") + " synced to your HackTrack calendar.",
        );
      } else {
        const data = await connection<{ token?: string }>({ operation }, id);
        setActive(!!data.token);
        setUrl(
          data.token
            ? (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000") +
                "/api/calendar/" +
                data.token +
                ".ics"
            : "",
        );
        if (!data.token) setNotice("Subscription revoked. Remove cached events from your calendar app.");
      }
    } catch (e) {
      setNotice(failure(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details
      id="event-calendar"
      className="rounded-xl border bg-[#fffbf5] p-3"
      onToggle={(e) => {
        if (e.currentTarget.open && !loaded && !busy) void run("status");
      }}
    >
      <summary className="cursor-pointer font-bold">Connect a calendar</summary>
      {!hasDates && <p className="mt-3">No dates to sync yet. The event owner can add dates using Edit in the workspace.</p>}
      {loaded && (
        <div className="mt-3 space-y-3">
          {google ? (
            <>
              <p>
                {automatic
                  ? "Events you own sync automatically after date changes. For a teammate’s event, use manual sync."
                  : "Automatic sync is paused in Settings."}{" "}
                Sync now to update dates immediately or clear removed milestones.
              </p>
              <button className={styles.primary} disabled={busy} onClick={() => run("sync")}>
                {hasDates ? "Sync to Google Calendar" : "Clear synced dates for this event"}
              </button>
            </>
          ) : (
            <Link className="font-bold underline" href="/settings#connections">
              Connect Google Calendar in Settings
            </Link>
          )}
          <h4 className="font-bold">Live subscription</h4>
          <p>
            For automatic updates, subscribe by URL in your calendar app. Anyone with this private link can
            read this event’s name and dates. Refresh timing depends on the app. Choose one method to avoid
            duplicates.
          </p>
          <div className="flex flex-wrap gap-2">
            {!url && hasDates && (
              <button
                className={styles.secondary}
                disabled={busy}
                onClick={() => {
                  if (!active || confirm("Replace the link? Existing subscriptions will stop updating."))
                    void run("subscribe");
                }}
              >
                {active ? "Replace subscription link" : "Create private link"}
              </button>
            )}
            {active && (
              <button className={styles.secondary} disabled={busy} onClick={() => run("revoke")}>
                Revoke link
              </button>
            )}
          </div>
          {url && (
            <>
              <input
                aria-label="Private subscription URL"
                className={styles.field}
                readOnly
                value={url}
                onFocus={(e) => e.target.select()}
              />
              <button
                className={styles.secondary}
                onClick={() =>
                  navigator.clipboard
                    .writeText(url)
                    .then(() => setNotice("Link copied."))
                    .catch(() => setNotice("Select and copy the link above."))
                }
              >
                Copy private link
              </button>
            </>
          )}
        </div>
      )}
      {busy && <p role="status">Working…</p>}
      {notice && <p role="status">{notice}</p>}
    </details>
  );
}
