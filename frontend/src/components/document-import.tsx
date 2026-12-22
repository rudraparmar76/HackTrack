"use client";
import { useState } from "react";
import { FileUp } from "lucide-react";
import { importLabels, parseEventText, type Imported } from "@/lib/event-import";
import styles from "./workspace.module.css";

export default function DocumentImport({
  apply,
  disabled,
}: {
  apply: (fields: Imported) => number;
  disabled: boolean;
}) {
  const [text, setText] = useState("");
  const [choice, setChoice] = useState<Imported>({});
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("");
  const found = parseEventText(text);
  function change(value: string) {
    const data = value.slice(0, 30000);
    setText(data);
    const fields = parseEventText(data);
    delete fields.description;
    setChoice(fields);
    setMessage(value.length > 30000 ? "Only the first 30,000 characters were read." : "");
  }
  async function read(file: File) {
    setMessage("");
    setStatus("Reading document on this device…");
    try {
      const { readDocument } = await import("@/lib/read-document");
      const data = await readDocument(file, setStatus);
      if (!data.trim()) throw Error("No text found. Try a clearer file or paste the text below.");
      change(data);
    } catch (e) {
      setMessage(
        e instanceof Error && /^(Choose|Select a PDF|No text)/.test(e.message)
          ? e.message
          : "Unable to read the file. Try an unlocked PDF or a clearer screenshot.",
      );
    } finally {
      setStatus("");
    }
  }
  return (
    <details className={styles.panel}>
      <summary className="cursor-pointer font-bold">
        <FileUp className="mr-2 inline" size={18} />
        Import a PDF, screenshot or email
      </summary>
      <fieldset disabled={!!status || disabled} className={styles.form + " mt-3 text-sm"}>
        <p>
          Files are read locally. Paste organizer email text or upload a PDF (up to 12 pages) or image under
          10 MB. Check dates and remove private information before saving.
        </p>
        <label>
          Event document
          <input
            type="file"
            accept=".pdf,image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void read(file);
            }}
            className="w-full min-w-0 rounded-xl border p-3"
          />
        </label>
        <label>
          Organizer email or extracted text
          <textarea
            rows={5}
            maxLength={30000}
            value={text}
            onChange={(e) => change(e.target.value)}
            className={styles.field}
            placeholder="Subject: Campus Jam 2027&#10;Register by 10 January 2027"
          />
        </label>
        {text.trim() && (
          <>
            <p>
              Select fields to fill. Existing entries are preserved. Use dates with the year and a written
              month, or YYYY-MM-DD.
            </p>
            <div className="grid min-w-0 gap-2 sm:grid-cols-2">
              {(Object.keys(found) as (keyof Imported)[])
                .filter((k) => found[k])
                .map((key) => (
                  <label key={key} className="rounded-xl border bg-[#fffbf5] p-3 [overflow-wrap:anywhere]">
                    <span>
                      <input
                        type="checkbox"
                        checked={!!choice[key]}
                        className="mr-2 size-4 accent-[#193b49]"
                        onChange={(e) =>
                          setChoice({ ...choice, [key]: e.target.checked ? found[key] : undefined })
                        }
                      />
                      {importLabels[key]}
                    </span>
                    <span className="whitespace-pre-line font-normal">{found[key]}</span>
                  </label>
                ))}
            </div>
            <button
              type="button"
              className={styles.primary}
              disabled={!Object.values(choice).some(Boolean)}
              onClick={() => {
                const n = apply(choice);
                setMessage(
                  n
                    ? "Filled " + n + " fields. Review the details below."
                    : "No matching blank fields. Clear a field to replace it.",
                );
              }}
            >
              Fill event details
            </button>
          </>
        )}
      </fieldset>
      <p role="status" className="mt-2 text-sm font-semibold">
        {status || message}
      </p>
    </details>
  );
}
