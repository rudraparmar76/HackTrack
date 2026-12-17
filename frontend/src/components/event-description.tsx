import { ExternalLink } from "lucide-react";
import { safeWebUrl } from "@/lib/urls";

function inlineText(text: string) {
  return text.split(/(https?:\/\/[^\s<>"']+)/gi).map((part, index) => {
    if (index % 2 === 0) {
      // Older imports lost the spaces between adjacent HTML paragraphs.
      return part.replace(/([a-z][.!?])(?=[A-Z][a-z])/g, "$1 ");
    }
    const raw = part.replace(/[.,;:!?]+$/, "").replace(/\)$/, match => part.includes("(") ? match : "");
    const href = safeWebUrl(raw);
    if (!href) return part;
    const url = new URL(href);
    return (
      <span key={index}>
        <a href={href} target="_blank" rel="noopener noreferrer" title={href}
          className="font-semibold text-[#165e70] underline decoration-[#86b8c0] underline-offset-2 hover:decoration-current">
          {url.host}{url.pathname === "/" ? "" : url.pathname}
          <ExternalLink className="ml-1 inline size-3.5" aria-hidden="true" />
          <span className="sr-only"> (opens in new tab)</span>
        </a>
        {part.slice(raw.length)}
      </span>
    );
  });
}

const bullet = /^(?:[-*•▪]|\d+[.)])\s+/;
const heading = /^(?:highlights|benefits|key dates|important dates|dates|rules|prizes|requirements|eligibility|guidelines|tracks|timeline|how to participate|resources|submission guidelines|contact):?$/i;

function paragraphs(text: string) {
  const blocks: { kind: "heading" | "list" | "text"; lines: string[] }[] = [];
  let highlights = false;
  let gap = false;
  // Older imports sometimes joined the last URL of a paragraph to the next sentence.
  const separated = text.replace(/(https?:\/\/[^\s?#]+?)(?=Quickstart guide:|Any submission\b)/g, "$1\n");
  for (const raw of separated.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      gap = true;
      continue;
    }
    const previous = blocks.at(-1);
    const title = heading.test(line) || (line.length <= 71 && !bullet.test(line)
      && /^[\p{L}\p{N}][\p{L}\p{N} &()'’/–—-]+[:?]$/u.test(line));
    if (title) {
      blocks.push({ kind: "heading", lines: [line.replace(/:$/, "")] });
      highlights = /^(highlights|benefits)/i.test(line);
    } else {
      if (gap && previous?.kind !== "heading") highlights = false;
      if (bullet.test(line) || (highlights && line.length < 120)) {
        const item = line.replace(bullet, "");
        if (previous?.kind === "list") previous.lines.push(item);
        else blocks.push({ kind: "list", lines: [item] });
      } else {
        blocks.push({ kind: "text", lines: [line] });
      }
    }
    gap = false;
  }
  return blocks;
}

export default function EventDescription({ text }: { text: string }) {
  return (
    <div className="max-w-[72ch] space-y-3 text-[15px] leading-7 text-[#405968] [overflow-wrap:anywhere]">
      {paragraphs(text).map(({ kind, lines }, i) => {
        if (kind === "heading") return <h3 key={i} className="pt-2 font-bold text-[#1b3a47]">{lines[0]}</h3>;
        if (kind === "list") return (
          <ul key={i} className="list-disc space-y-1 pl-5 marker:text-[#a45323]">
            {lines.map((line, j) => <li key={j}>{inlineText(line)}</li>)}
          </ul>
        );
        return <p key={i}>{inlineText(lines[0])}</p>;
      })}
    </div>
  );
}
