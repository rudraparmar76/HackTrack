"use client";
import { useRef, useState, useEffect } from "react";
import { connection, type Connections } from "@/lib/connections";
import Link from "next/link";
import { Github } from "lucide-react";
import { readRepository } from "@/lib/github-import";
import styles from "./workspace.module.css";

export default function GithubImport({ workspace, onTrack }: { workspace: string; onTrack?: () => void }) {
  type Repo = Awaited<ReturnType<typeof readRepository>> & {
    name: string;
    branch: string;
    pushed: string | null;
  };
  const [repos, setRepos] = useState<Repo[]>();
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [login, setLogin] = useState("");
  const [privateOnly, setPrivateOnly] = useState(false);
  const [grant, setGrant] = useState("");
  const [access, setAccess] = useState("");
  async function browse(p: number, privateFilter = privateOnly) {
    setBusy(true);
    setMessage("");
    setPreview(undefined);
    try {
      const data = await connection<Connections>({ operation: "status" });
      if (!data.github) {
        setMessage("Connect GitHub in Settings first. Save any edits before leaving.");
        setRepos(undefined);
        return;
      }
      setLogin(data.github);
      const result = await connection<{ items: Repo[]; more: boolean; access?: string; install?: string }>({
        operation: "repos",
        provider: "github",
        page: p,
        privateOnly: privateFilter,
      });
      setGrant(result.install || data.install || "https://github.com/settings/installations");
      setAccess(result.access || "");
      setPrivateOnly(privateFilter);
      setRepos(result.items);
      setPage(p);
      setMore(result.more);
    } catch (e) {
      setRepos(undefined);
      setMessage(e instanceof Error ? e.message : "Could not load repositories.");
    } finally {
      setBusy(false);
    }
  }
  async function choose(repo: Repo) {
    setBusy(true);
    setMessage("");
    setPreview(undefined);
    if (name.current) name.current.value = "";
    if (token.current) token.current.value = "";
    try {
      const data = await connection<{ languages: string[] }>({
        operation: "languages",
        provider: "github",
        name: repo.name,
      });
      setPreview({ ...repo, stack: data.languages.join(", ").slice(0, 400) || repo.stack });
    } catch {
      setMessage("Language breakdown unavailable. Showing the last GitHub preview.");
      setPreview(repo);
    } finally {
      setBusy(false);
    }
  }
  const token = useRef<HTMLInputElement>(null);
  const name = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof readRepository>> | Repo>();
  async function track(name: string) {
    setBusy(true);
    setMessage("");
    try {
      await connection({ operation: "track", provider: "github", eventId: workspace, name });
      setMessage("Tracking commits. Open Progress to see your activity.");
      onTrack?.();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not start tracking.");
    } finally {
      setBusy(false);
    }
  }
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => () => request.current?.abort(), []);
  async function load() {
    const credential = token.current?.value.trim() || "";
    if (token.current) token.current.value = "";
    setPreview(undefined);
    setBusy(true);
    setMessage("");
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      setPreview(await readRepository(name.current?.value || "", credential, controller.signal));
    } catch (e) {
      setMessage(
        e instanceof TypeError || controller.signal.aborted
          ? "Unable to reach GitHub. Please retry."
          : e instanceof Error
            ? e.message
            : "Import failed.",
      );
    } finally {
      clearTimeout(timeout);
      setBusy(false);
    }
  }
  function fill() {
    if (!preview) return;
    let count = 0;
    for (const key of ["title", "solution", "stack", "repository"] as const) {
      const input = name.current?.form?.elements.namedItem(key);
      if (
        (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) &&
        !input.value.trim() &&
        preview[key]
      ) {
        input.value = preview[key];
        count++;
        const group = input.closest("details");
        if (group) group.open = true;
      }
    }
    setMessage(
      count
        ? "Filled " + count + " blank fields. Review before sharing with your team."
        : "No empty fields matched. Clear a field to import it.",
    );
  }
  return (
    <details id={onTrack ? "repository-picker" : undefined} className="rounded-2xl border border-[#e8dfd3] bg-[#fffbf5] p-3 text-sm">
      <summary className="cursor-pointer font-bold">
        <Github size={16} className="mr-1 inline" />
        {onTrack ? "Choose a repository" : "Import from GitHub"}
      </summary>
      <div
        className={styles.form + " mt-3"}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
            e.preventDefault();
            if (!busy) void load();
          }
        }}
      >
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={styles.secondary} disabled={busy} onClick={() => browse(1)}>
            {repos ? "Refresh repositories" : "Browse my repositories"}
          </button>
          <button
            type="button"
            aria-pressed={privateOnly}
            className={styles.secondary}
            disabled={busy}
            onClick={() => browse(1, !privateOnly)}
          >
            {privateOnly ? "All repositories" : "Private repositories"}
          </button>
          <Link href="/settings#connections" target="_blank" rel="noreferrer" className="font-bold underline">
            GitHub settings ↗
          </Link>
        </div>
        {repos && (
          <div className="min-w-0 space-y-2">
            <p>
              Signed in as <strong>@{login}</strong> · Most recently pushed first
            </p>
            {privateOnly && !repos.length && (
              <div role="status" className="rounded-xl border border-orange-200 bg-white p-3">
                <strong>
                  {access === "missing"
                    ? "GitHub App installation required"
                    : access === "suspended"
                      ? "GitHub App access suspended"
                      : "No private repositories available"}
                </strong>
                <p>
                  {access === "token"
                    ? "Select a private repository for your fine-grained token with read-only Metadata."
                    : access === "missing"
                      ? "You signed in to GitHub. Install the HackTrack GitHub App on the account that owns your repository and select the repository."
                      : "Check which repositories the HackTrack app can access. Organization repositories may need owner approval."}{" "}
                  Then refresh here.
                </p>
                <a className="font-bold underline" href={grant} target="_blank" rel="noreferrer">
                  Manage repository access ↗
                </a>
              </div>
            )}
            {!privateOnly && !repos.length && <p>No repositories found on this page.</p>}
            <div className="max-h-60 space-y-1 overflow-y-auto">
              {repos.map((repo) => (
                <button
                  key={repo.name}
                  type="button"
                  disabled={busy}
                  className="block w-full rounded-lg border bg-white p-2 text-left hover:bg-orange-50 [overflow-wrap:anywhere]"
                  onClick={() => choose(repo)}
                >
                  <strong>{repo.name}</strong> · {repo.private ? "Private" : "Public"}
                  <span className="block text-xs">
                    {[
                      repo.stack,
                      repo.branch,
                      repo.pushed && "Pushed " + new Date(repo.pushed).toLocaleDateString(),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </button>
              ))}
            </div>
            {page > 1 && (
              <button
                type="button"
                disabled={busy}
                className={styles.secondary}
                onClick={() => browse(page - 1)}
              >
                Previous page
              </button>
            )}
            {more && (
              <button
                type="button"
                disabled={busy}
                className={styles.secondary}
                onClick={() => browse(page + 1)}
              >
                Next page
              </button>
            )}
          </div>
        )}
        {!onTrack && (
          <>
            <label>
              GitHub repository
              <input
                ref={name}
                className={styles.field}
                autoComplete="off"
                placeholder="owner/repository"
                onChange={() => setPreview(undefined)}
                disabled={busy}
              />
            </label>
            <details
              onToggle={(e) => {
                if (!e.currentTarget.open && token.current) token.current.value = "";
              }}
            >
              <summary className="cursor-pointer font-bold">One-time token lookup (optional)</summary>
              <p className="my-2">
                Create a{" "}
                <a
                  className="font-bold underline"
                  href="https://github.com/settings/personal-access-tokens/new"
                  target="_blank"
                  rel="noreferrer"
                >
                  fine-grained token
                </a>{" "}
                for just this repository with read-only Metadata. The browser sends it directly to GitHub for
                one lookup. HackTrack does not save the token or import private URLs.
              </p>
              <label>
                GitHub token
                <input
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  ref={token}
                  disabled={busy}
                  className={styles.field}
                />
              </label>
            </details>
            <button type="button" className={styles.secondary} disabled={busy} onClick={load}>
              {busy ? "Reading metadata…" : "Preview repository"}
            </button>
          </>
        )}
        {onTrack && busy && <p role="status">Checking GitHub…</p>}
        {preview && (
          <div className="space-y-2 [overflow-wrap:anywhere]">
            <p>
              <strong>{preview.title}</strong> · {preview.stack || "No language listed"}
            </p>
            <p>{preview.solution}</p>
            {preview.private && (
              <p className="font-bold">
                Private metadata. Only use details you can share with your event team.
              </p>
            )}
            {!onTrack && (
              <button type="button" className={styles.secondary} onClick={fill}>
                Fill blank fields
              </button>
            )}
            {"branch" in preview && (
              <div className="space-y-2">
                <p>
                  Only you can see the commit counts. Tracking starts immediately and replaces your previous
                  repository for this event. Requires read access to Contents.
                </p>
                <button
                  type="button"
                  className={styles.primary}
                  disabled={busy}
                  onClick={() => track(preview.name)}
                >
                  Track commits in Progress
                </button>
              </div>
            )}
          </div>
        )}
        {message && <p role="status">{message}</p>}
      </div>
    </details>
  );
}
