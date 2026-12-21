import { hash } from "./guardian";
import { readEvent } from "./event-snapshot";
import { publicPage } from "./organizer";
import { markup } from "./overviews";
import { publicLink } from "./feeds";

export type Clause = {
  id: string;
  kind: "requirement" | "exclusion" | "submission" | "combination";
  text: string;
};
export type Prize = {
  id: string;
  title: string;
  sponsor: string;
  award: string;
  clauses: Clause[];
  excerpt: string;
};
export type Source = {
  url: string;
  origin: "organizer" | "pasted" | "saved" | "unavailable";
  checked: string;
  prizes: Prize[];
};
type Block = { title: string; sponsor?: string; award?: string; lines: string[] };

function clean(raw: string) {
  return raw
    .replace(/\[([^\]]{1,140})\]\(https?:\/\/[^\s]*\)/gi, "$1")
    .replace(/https?:\/\/\S+/gi, "[link]")
    .replace(/[*_\x00]/g, "")
    .replace(/^[-•#\s]+/, "")
    .replace(/\s+/g, " ")
    .trim();
}
const combination =
  /\b(?:combin(?:e|ed|ing|ations?)|stack(?:ing|able)? (?:prizes|awards|allowed|permitted|prohibited)|(?:prizes|awards) (?:are |can be |cannot be )?(?:not )?stack(?:ed|able)|(?:only(?: win| claim| enter)?|maximum of|at most) (?:one|1) (?:sponsor )?(?:track|award|prize)|(?:more than one|multiple|other|both) (?:sponsor )?(?:tracks?|prizes?|awards?)|mutually exclusive|cannot (?:also )?win)\b/i;
const exclusion =
  /\b(?:ineligible|not (?:eligible|allowed|permitted|open to)|excluded|excludes?|disqualif\w*|prohibited|forbidden|cannot use|must not|do not use|may not|no (?:prior|existing|pre[- ]?built|employees))\b/i;
const action =
  /\b(?:submit|upload|apply|register|fill (?:out|in)|separate (?:entry|form|submission)|submission (?:form|link|portal)|sign up|opt in|tag your|provide (?:a |the )?(?:link|url))\b/i;
const amount =
  /(?:US\$|[$€£₹]|(?:USD|INR|EUR|Rs\.?)\s*)[\s]*\d[\d,.]*(?:[kK]\b)?|\d[\d,.]*\s*(?:USD|INR|EUR)\b/i;
const header =
  /^(?:best (?:use|application|project|build|integration|hack|solution|overall|social|design|ai|web|mobile|hardware|student|beginner|fintech|innovation)|(?:sponsor )?(?:prize|bounty|challenge|track|award)\s*[:–-]\s*\S|.{2,80} (?:prize|bounty|award|track|challenge)\s*(?:$|[-–—:(]))/i;
const optional = /\b(?:optional|not required|not mandatory|encouraged but|recommended only)\b/i;
const directive =
  /\b(?:must|requires?|required|mandatory|use|using|integrate|build|create|include|implement|demonstrate|deploy|provide|eligib\w*|open to|only|need to|showcase|trained|fine-tune)\b/i;

function toPrize(block: Block, global: string[] = []): Prize {
  const sponsor = clean(block.sponsor || "").slice(0, 100);
  const title = clean(block.title).replace(/:$/, "").slice(0, 140);
  const id = hash([sponsor, title].join("|").toLowerCase()).slice(0, 24);
  const clauses: Clause[] = [];
  const add = (kind: Clause["kind"], text: string) => {
    const key = hash(id + "|" + text.toLowerCase()).slice(0, 24);
    if (text && !clauses.some((c) => c.id === key)) clauses.push({ id: key, kind, text });
  };
  const lines = block.lines.map(clean).filter(Boolean);
  const excerpt = [...global, ...lines].join("\n").slice(0, 2000);
  const award =
    block.award ||
    lines.find((l) => /^(?:prize|award|reward|value)\s*:/i.test(l))?.replace(/^[^:]+:\s*/, "") ||
    title.match(amount)?.[0] ||
    lines.find((l) => amount.test(l) && l.length < 100);
  let section = false;
  for (const raw of [...global, ...lines]) {
    if (
      /^(?:requirements|eligibility|what to (?:build|submit)|submission steps|exclusions|rules|criteria):?$/i.test(
        raw,
      )
    ) {
      section = true;
      continue;
    }
    if (
      /^(?:resources|prize|judging|awards?|rewards?|demo video link|sponsored by|about|description):?$/i.test(
        raw,
      )
    ) {
      section = false;
      continue;
    }
    for (const line of raw.split(/(?<=[.!?])\s+|;\s+/)) {
      if (line.length < 4 || optional.test(line) || line === "[link]") continue;
      const kind = combination.test(line)
        ? "combination"
        : exclusion.test(line)
          ? "exclusion"
          : action.test(line)
            ? "submission"
            : section || directive.test(line)
              ? "requirement"
              : null;
      if (kind) add(kind, line.slice(0, 500));
    }
  }
  // A partial rule set must never silently pass all checks.
  if (clauses.length > 20) {
    clauses.length = 19;
    add("requirement", "Review the remaining conditions in the organizer’s full prize rules.");
  }
  return { id, title, sponsor, award: (award || "").slice(0, 190), clauses, excerpt };
}

// Free-text sources include organizer pages, pasted instructions and saved overviews.
// A list of logos or a prize pool alone never implies sponsor eligibility.
export function parsePrizeText(text: string, manual = false) {
  const blocks: Block[] = [];
  const global: string[] = [];
  let current: Block | undefined;
  let section = false;
  let shared = false;
  for (const raw of text.slice(0, 50000).split(/\r?\n/)) {
    const line = clean(raw.slice(0, 2000));
    if (!line) continue;
    if (
      /^(?:prizes|prize tracks|sponsor (?:challenges|prizes|tracks|bounties)|awards|bounties):?$/i.test(line)
    ) {
      section = true;
      continue;
    }
    if (/^(?:general rules|all (?:prizes|tracks)|prize (?:rules|combinations)|global rules):?$/i.test(line)) {
      current = undefined;
      shared = true;
      continue;
    }
    if (
      /^(?:faq[s]?|timeline|sponsors|schedule|judges|organizers|contact|partners|about the event):?$/i.test(
        line,
      )
    ) {
      current = undefined;
      section = false;
      shared = false;
      continue;
    }
    if (
      combination.test(line) &&
      (!current ||
        shared ||
        /^(?:teams?|participants?|projects?|you|each team|all teams|winners?)\s/i.test(line))
    ) {
      global.push(line);
      continue;
    }
    if (/^(?:prize|reward|award|value):\s*/i.test(line) && amount.test(line) && current) {
      current.lines.push(line);
      continue;
    }
    if (/^(?:sponsor:|sponsored by:? )/i.test(line) && current) {
      current.sponsor = line.replace(/^(?:sponsor:|sponsored by:?)\s*/i, "");
      continue;
    }
    if (current && /^challenge:\s*(?:build|use|create|integrate|implement|make|deploy)\b/i.test(line)) {
      current.lines.push(line);
      continue;
    }
    const heading =
      /^#{1,4}\s/.test(raw.trim()) &&
      (manual || section) &&
      !/^((submission )?requirements|exclusions|eligibility|rules|what to submit|prize|submission steps):?$/i.test(
        line,
      );
    if (
      line.length <= 160 &&
      (heading ||
        (header.test(line) &&
          !/^(?:must|submit|use|include|each team|teams? |eligibility|requirements?|no |only )/i.test(
            line,
          )) ||
        (section &&
          /^(?:winner|grand prize|first place|runner[- ]?up|[123](?:st|nd|rd) place)\b/i.test(line)))
    ) {
      const title = line
        .replace(/^(?:sponsor )?(?:prize|track|award|bounty|challenge):\s*/i, "")
        .replace(/:$/, "");
      shared = false;
      section = true;
      current = { title, lines: [] };
      blocks.push(current);
      continue;
    }
    if (current) current.lines.push(line);
    else if (shared) global.push(line);
  }
  // Bound work before expanding shared rules across duplicate headings.
  return unique(blocks.slice(0, 90).map((b) => toPrize(b, global)));
}

function unique(prizes: Prize[]) {
  const map = new Map<string, Prize>();
  for (const prize of prizes) {
    if (prize.title && (!map.has(prize.id) || map.get(prize.id)!.clauses.length < prize.clauses.length))
      map.set(prize.id, prize);
  }
  return [...map.values()].slice(0, 30);
}

type Award = { name?: string; amount?: number; currency?: string; desc?: string };
type Sponsor = {
  name: string;
  tracks?: { name: string; description?: string; prizes?: Award[] }[];
  prizes?: Award[];
};
export function devfolioPrizes(html: string, slug: string) {
  const payload = html.match(/<script\b[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
  if (!payload) return [];
  const props = JSON.parse(payload)?.props?.pageProps;
  if ((props?.hackathonSlug || props?.hackathon?.slug) !== slug || !Array.isArray(props.prizeDetails))
    return [];
  const prizes: Prize[] = [];
  const value = (a: Award) =>
    [a.name, a.amount && a.currency ? [a.currency, Number(a.amount).toLocaleString("en-US")].join(" ") : ""]
      .filter(Boolean)
      .join(" · ");
  for (const sponsor of props.prizeDetails as Sponsor[]) {
    for (const track of sponsor.tracks || []) {
      const awards = track.prizes || [];
      const lines = [track.description, ...awards.map((a) => a.desc)]
        .filter(Boolean)
        .flatMap((t) => markup(t!.replace(/\n/g, "<br>")).split("\n"));
      prizes.push(
        toPrize({ title: track.name, sponsor: sponsor.name, award: awards.map(value).join(" / "), lines }),
      );
    }
    for (const a of sponsor.prizes || []) {
      prizes.push(
        toPrize({
          title: a.name || sponsor.name,
          sponsor: sponsor.name,
          award: value({ ...a, name: "" }),
          lines: markup((a.desc || "").replace(/\n/g, "<br>")).split("\n"),
        }),
      );
    }
  }
  return unique(prizes);
}

export async function prizeSource(
  event: { url?: string; description?: string },
  manual: string,
): Promise<Source> {
  const url = publicLink(event.url) || "";
  const checked = new Date().toISOString();
  if (manual) return { url, checked, origin: "pasted", prizes: parsePrizeText(manual, true) };
  const slug = url.match(/^https:\/\/([\w-]+)\.devfolio\.co\//)?.[1];
  if (slug) {
    const page = "https://" + slug + ".devfolio.co/prizes";
    try {
      const { html, status } = await publicPage(page);
      const prizes = status === 200 ? devfolioPrizes(html, slug) : [];
      if (prizes.length) return { url: page, checked, origin: "organizer", prizes };
    } catch {
      /* Fall back to the event page and saved text. */
    }
  }
  if (url) {
    const live = await readEvent(url).catch(() => undefined);
    if (live) {
      const prizes = parsePrizeText(live.text);
      if (prizes.length) return { url, checked, origin: "organizer", prizes };
    }
  }
  const prizes = parsePrizeText(event.description || "");
  return { url, checked, origin: prizes.length ? "saved" : "unavailable", prizes };
}
