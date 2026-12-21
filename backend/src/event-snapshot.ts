import { validDate } from "./feeds";
import { extractRules, type Rules } from "./guardian";
import { markup, providerDetails } from "./overviews";
import { publicPage } from "./organizer";

type Data = {
  text: string;
  registration?: string;
  submission?: string;
  starts?: string;
  ends?: string;
  prize?: string;
  venue?: string;
  format?: string;
  tracks?: string;
  min?: number;
  max?: number;
};
export const labels = {
  registration: "Registration deadline",
  submission: "Submission deadline",
  starts: "Event start",
  ends: "Event end",
  venue: "Venue",
  format: "Format",
  team: "Team size",
  eligibility: "Eligibility",
  tracks: "Tracks",
  prize: "Prize pool",
  deliverables: "Required deliverables",
};
type Key = keyof typeof labels;
export type Snapshot = Partial<Record<Key, string>>;

function devfolio(html: string, source: string): Partial<Data> {
  const payload = html.match(/<script\b[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
  if (!payload) return {};
  const h = JSON.parse(payload)?.props?.pageProps?.hackathon;
  if (!h) return {};
  if (h.slug !== new URL(source).hostname.split(".")[0]) throw new Error("Different event");
  return {
    registration: h.settings?.reg_ends_at,
    submission: h.settings?.submission_ends_at,
    starts: h.starts_at,
    ends: h.ends_at,
    min: h.team_min,
    max: h.team_max,
    venue: h.location,
    format: h.is_hybrid ? "Hybrid" : h.is_online ? "Online" : h.is_online === false ? "In person" : undefined,
  };
}

// The same official source feeds the monitor and Guardian. Only read structured
// provider routes or a bounded signed-out page through the pinned HTTPS client.
export async function readEvent(source: string): Promise<Data> {
  if (
    /^https:\/\/(?:www\.)?(?:unstop\.com|mlh\.com|mlh\.io|hack2skill\.com|internshala\.com)\//.test(source)
  ) {
    const details = await providerDetails(source).catch(() => undefined);
    if (details?.description)
      return {
        text: details.description,
        registration: details.registration_deadline,
        submission: details.submission_deadline,
        starts: details.start_date,
        ends: details.end_date,
      };
  }
  const { html, status } = await publicPage(source);
  if (
    status !== 200 ||
    !html ||
    /<title>[^<]*(?:access denied|just a moment|sign in|captcha|not found|checking your browser)/i.test(html)
  )
    throw new Error("Unavailable event page");
  const text = markup(html);
  if (!text || /verify (?:that )?you are human|enable javascript to run this app/i.test(text))
    throw new Error("Unavailable content");
  return {
    text,
    ...(/^https:\/\/[\w-]+\.devfolio\.co\/(?:overview\/?)?$/.test(source) ? devfolio(html, source) : {}),
  };
}

export function eventRules(source: string, data: Data) {
  const size = (n: unknown) =>
    typeof n === "number" && Number.isInteger(n) && n > 0 && n <= 1000 ? n : undefined;
  return extractRules(
    data.text.replace(/\beligibility:?\s*\n\s*(?=\w)/gi, "Eligibility: "),
    source,
    "organizer",
    size(data.min),
    size(data.max),
  );
}

const clean = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[*#_\u200b]/g, "")
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/^[\s•-]+|[\s.:;]+$/g, "")
    .trim();
const normalized = (s: string) =>
  clean(s)
    .toLowerCase()
    .replace(/\s*([,:/-])\s*/g, "$1")
    .replace(/\b(?:minutes?|mins?)\b/g, "min")
    .replace(/\b(?:seconds?|secs?)\b/g, "sec");
function list(values: string[]) {
  const unique = new Map<string, string>();
  for (const value of values) {
    const item = clean(value);
    if (item) unique.set(normalized(item), item);
  }
  return [...unique.keys()]
    .sort()
    .map((k) => unique.get(k))
    .join(" • ")
    .slice(0, 1600);
}

function date(raw?: string) {
  if (!raw || typeof raw !== "string") return;
  const iso = validDate(raw.trim());
  if (iso)
    return iso.length === 10
      ? iso
      : new Date(iso)
          .toISOString()
          .replace(/:00\.000Z$/, "Z")
          .replace(".000Z", "Z");
  const value = clean(raw)
    .replace(/(\d)(st|nd|rd|th)\b/gi, "$1")
    .replace(/,/g, "")
    .replace(/\s+at\s+/i, " ");
  // Don't guess how to interpret regional numeric dates or a missing timezone.
  const match = value.match(
    /^((?:\d{1,2} [a-z]{3,9}|[a-z]{3,9} \d{1,2}) \d{4}|\d{4}-\d{2}-\d{2})(?: (\d{1,2}:\d\d(?: ?[ap]m)?)(?: ([a-z]{2,5}|[+-]\d\d:?\d\d))?)?$/i,
  );
  if (!match) return;
  const day = new Date(match[1] + " 00:00:00 GMT");
  if (!Number.isFinite(day.valueOf()) || day.getUTCDate() !== Number(match[1].match(/\b\d{1,2}\b/g)?.at(-1)))
    return;
  const result = day.toISOString().slice(0, 10);
  return match[2]
    ? result + " " + match[2].toUpperCase().replace(" ", "") + (match[3] ? " " + match[3].toUpperCase() : "")
    : result;
}

const headings: Partial<Record<Key, string>> = {
  registration: "registration (?:deadline|ends|closes)|register by|apply by|applications close",
  submission: "submission (?:deadline|ends|closes)|submit by|submissions close",
  starts: "event (?:start|starts|start date)|start date",
  ends: "event (?:end|ends|end date)|end date",
  venue: "venue|location|happening",
  format: "(?:event )?(?:mode|format)",
  eligibility: "eligibility|who can (?:apply|participate)",
  tracks: "(?:hackathon |sponsor )?(?:tracks?|themes?)",
  prize: "(?:total )?prize pool",
  deliverables: "(?:required )?deliverables|submission requirements|what to submit",
};
const heading = new RegExp(
  "^(" + Object.values(headings).join("|") + ")(?:\\s*[:?]\\s*|\\s+-\\s+|$)(.*)$",
  "i",
);
const keys = Object.keys(headings) as Key[];
const patterns = keys.map((k) => new RegExp("^(?:" + headings[k] + ")$", "i"));

export function snapshot(data: Data, rules: Rules): Snapshot {
  const found: Partial<Record<Key, string[]>> = {};
  const lines = data.text
    .slice(0, 50000)
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const m = heading.exec(clean(lines[i]));
    if (!m) continue;
    const key = keys[patterns.findIndex((p) => p.test(m[1]))];
    const multi = key === "tracks" || key === "deliverables";
    const values: string[] = [];
    if (m[2]) values.push(m[2]);
    else
      for (let j = i + 1; j < lines.length && j <= i + 20; j++) {
        const line = lines[j];
        if (heading.test(clean(line)) || /:$/.test(line) || (j > i + 1 && !/^[•*-]/.test(line))) break;
        values.push(clean(line));
        if (!multi) break;
      }
    for (const value of values) {
      if (
        value &&
        value.length <= 400 &&
        !/^(?:https?:|to be announced|TBA|TBD|unknown|coming soon|in \d)/i.test(value)
      ) {
        (found[key] ??= []).push(value);
      }
    }
  }
  const first = (k: Key) => found[k]?.[0];
  const result: Snapshot = {};
  for (const k of ["registration", "submission", "starts", "ends"] as const) {
    const stamp = date(data[k]) || date(first(k));
    if (stamp) result[k] = stamp;
  }
  for (const k of ["venue", "format", "prize"] as const) {
    const value = data[k] || first(k);
    if (typeof value === "string" && value.trim() && value.length <= 240) result[k] = clean(value);
  }
  if (result.format && /^(?:offline|in[ -]person|on[ -]?site)$/i.test(result.format))
    result.format = "In person";
  if (rules.min || rules.max)
    result.team =
      rules.min && rules.max
        ? rules.min + "–" + rules.max
        : rules.max
          ? "Up to " + rules.max
          : "At least " + rules.min;
  const eligibility = list([
    ...(found.eligibility || []),
    ...rules.items
      .filter((r) => r.kind === "eligibility" && !/^eligibility[:\s]*$/i.test(r.evidence))
      .map((r) => r.evidence.replace(/^eligibility:\s*/i, "")),
  ]);
  if (eligibility) result.eligibility = eligibility;
  const tracks = list([...(found.tracks || []), data.tracks || ""].flatMap((v) => v.split(/\s*[,;|•]\s*/)));
  if (tracks) result.tracks = tracks;
  const required = list([
    ...(found.deliverables || []),
    ...rules.items.filter((r) => r.kind !== "eligibility" && r.kind !== "team").map((r) => r.evidence),
  ]);
  if (required) result.deliverables = required;
  return result;
}

export function compare(previous: Snapshot, current: Snapshot) {
  if (!Object.keys(current).length) throw new Error("No reliable event fields");
  const changes = [];
  const next = { ...previous };
  for (const k of Object.keys(current) as Key[]) {
    const after = current[k],
      before = previous[k];
    if (!after || (before && normalized(before) === normalized(after))) continue;
    next[k] = after;
    if (Object.keys(previous).length) changes.push({ label: labels[k], before: before || null, after });
  }
  // A missing field is not proof the organizer removed it.
  return { changes, next };
}
