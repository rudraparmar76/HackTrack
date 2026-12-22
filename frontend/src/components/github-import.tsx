"use client";
import { useRef, useState, useEffect } from "react";
import { Github } from "lucide-react";
import { readRepository } from "@/lib/github-import";
import styles from "./workspace.module.css";

export default function GithubImport() {
  const token = useRef<HTMLInputElement>(null);
  const name = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof readRepository>>>();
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
    <details className="rounded-2xl border border-[#e8dfd3] bg-[#fffbf5] p-3 text-sm">
      <summary className="cursor-pointer font-bold">
        <Github size={16} className="mr-1 inline" />
        Import from GitHub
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
          <summary className="cursor-pointer font-bold">Private repository access</summary>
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
            for just this repository with read-only Metadata. The browser sends it directly to GitHub for one
            lookup. HackTrack does not save the token or import private URLs.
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
            <button type="button" className={styles.secondary} onClick={fill}>
              Fill blank fields
            </button>
          </div>
        )}
        {message && <p role="status">{message}</p>}
      </div>
    </details>
  );
}
