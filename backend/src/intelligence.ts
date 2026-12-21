import type { Express } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hash } from "./guardian";
import { publicLink } from "./feeds";
import { canonicalEvent, markup } from "./overviews";
import { publicPage } from "./organizer";
import { extractRubric } from "./idea-check";

type Event = { name: string; url: string | null; start_date: string | null; description: string | null };
type Archive = { name: string; source_url: string; end_date: string; description: string | null };
type Project = { title: string; url: string; awards: string[]; tags: string[]; summary: string };
type Edition = {
  name: string;
  ended: string;
  sources: string[];
  criteria: { url: string; items: string[] }[];
  projects: Project[];
  gallery?: string;
};
type Read = (url: string) => Promise<string>;
const read: Read = async (url) => (await publicPage(url, false)).html;

// Discovery hints only. Every report checks the original pages, edition dates,
// project affiliation and awards. No result or technology is inferred from a slug.
const index: Record<string, Record<string, string[]>> = {
  makeathon: { "makeathon-7": [], makeathon6: [], makeathon5: [] },
  hackprix: { "hackprix-2025": ["medifort-afbc", "kiwi-ff4b", "phoenix-builder-db95", "airaware-8cf1"] },
  hacktu: { hacktu7: ["zero-wasted-76ae", "safe-drone-landing-88c0", "loopkart-af11"] },
  doubleslash: { doubleslash4: ["syntropy-97bf", "savepulse-bd13", "setuka-11c4"] },
  electrothon: { "electrothon-8": ["fundchain-ecf5", "arbagent-11db", "interntrack-50f3"] },
  ethindia: { ethindia2024: ["devxstark-9421", "matrix-8106", "raid-c969"] },
};
const slugPattern = /^[a-z0-9][a-z0-9-]{0,62}$/;
const projectPrefix = "https://devfolio.co/projects/";
const eventUrl = (slug: string) => "https://" + slug + ".devfolio.co/overview";
function devSlug(url: string) {
  return url.match(/^https:\/\/([a-z0-9-]+)\.devfolio\.co\/(?:overview\/?)?$/)?.[1];
}
const tidy = (s: unknown, n = 120) =>
  typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, n) : "";
const unique = (values: string[]) => [
  ...new Map(values.filter(Boolean).map((x) => [x.toLowerCase(), x])).values(),
];
const criteria = (text: string | null) => unique(extractRubric(text || "").map((x) => tidy(x, 260)));

// Only remove terminal edition markers. Preserve campus, city and track names.
function identity(name: string) {
  const normalized = tidy(name, 240).normalize("NFKC").toLowerCase();
  const match = normalized.match(
    /(?<![\d.])(?:[\s:#–—_-]*(?:season\s*|edition\s*|\bs|\bv)?(20\d{2}|\d{1,2})(?:\.0)?(?:st|nd|rd|th)?(?:\s+edition)?)$/,
  );
  const base = (match ? normalized.slice(0, match.index) : normalized)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  const n = Number(match?.[1]) || 0;
  return { base, year: n >= 2000 ? n : 0, ordinal: n < 100 ? n : 0 };
}
function first(event: Event) {
  return (
    identity(event.name).ordinal === 1 ||
    /\b(?:inaugural (?:edition|hackathon)|first(?:[- ]ever)? edition|edition (?:one|1))\b/i.test(
      event.name + " " + (event.description || ""),
    )
  );
}
function usable(base: string) {
  return (
    base.length >= 4 &&
    !/^(?:(?:the|annual|international|global|student|online|tech|national|open) )*(?:hackathon|hack|buildathon|hackfest|challenge|competition|codefest|hack day)s?$/.test(
      base,
    )
  );
}
function earlier(current: Event, row: Archive, now: number) {
  const a = identity(current.name),
    b = identity(row.name);
  const end = Date.parse(row.end_date),
    start = Date.parse(current.start_date || "");
  if (!Number.isFinite(end) || end >= now || end >= start || b.base !== a.base) return;
  if (!Number.isFinite(start) && a.year && new Date(end).getUTCFullYear() >= a.year) return;
  const year = b.year || new Date(end).getUTCFullYear();
  if (a.year && year >= a.year) return;
  if (a.ordinal && b.ordinal) {
    if (b.ordinal >= a.ordinal) return;
  } else if (year >= (a.year || new Date(start).getUTCFullYear()) || !(a.year || Number.isFinite(start)))
    return;
  return year;
}
async function propsFor(url: string, fetchPage: Read) {
  try {
    const html = await fetchPage(url);
    const payload = html.match(/<script\b[^>]*id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
    if (payload) return JSON.parse(payload)?.props?.pageProps;
  } catch {
    /* A failed source must not erase the rest of the sample. */
  }
}
async function readProject(slug: string, fetchPage: Read) {
  const url = projectPrefix + slug;
  const props = await propsFor(url, fetchPage);
  const queries = props?.dehydratedState?.queries;
  if (props?.isBanned || !Array.isArray(queries)) return;
  const p = queries.find((q) => q?.queryKey?.[0] === "publishedProject")?.state?.data;
  const event = tidy(p?.hackathon?.slug);
  if (!p || p.slug !== slug || !tidy(p.name) || !slugPattern.test(event) || p.flagged === true) return;
  const tags = unique((Array.isArray(p.hashtags) ? p.hashtags : []).map((t: any) => tidy(t?.name, 48))).slice(
    0,
    30,
  );
  const awards = unique(
    (Array.isArray(p.prizes) ? p.prizes : []).map((a: any) => {
      const sponsor = (Array.isArray(a?.sponsors) ? a.sponsors : [])
        .map((s: any) => tidy(s?.name))
        .filter(Boolean)
        .join(", ");
      return tidy(a?.name) ? tidy([sponsor, tidy(a.name)].filter(Boolean).join(" · "), 180) : "";
    }),
  ).slice(0, 20);
  return { event, project: { title: tidy(p.name), url, tags, awards, summary: tidy(p.tagline, 220) } };
}

function suggestions(slug: string, base: string) {
  const hints = Object.hasOwn(index, base) ? index[base] : {};
  const candidates = Object.keys(hints);
  const m = slug.match(/^(.+?)(20\d\d|\d{1,2})$/);
  if (m && Number(m[2]) > 1) {
    for (const offset of [1, 2]) {
      if (Number(m[2]) > offset)
        candidates.push(m[1] + String(Number(m[2]) - offset).padStart(m[2].length, "0"));
    }
  }
  return {
    hints,
    candidates: unique(candidates)
      .filter((x) => x !== slug)
      .slice(0, 3),
  };
}

// Only explicit, sourced result lines. Prize announcements and unlabeled
// technology mentions in the event description do not count as outcomes.
function linkedResults(text: string): Project[] {
  const results: Project[] = [];
  for (const line of text.slice(0, 50000).split("\n")) {
    const m = line
      .replace(/[*#]/g, "")
      .trim()
      .match(
        /^(?:[-•]\s*)?(winning project|winner|project|runner-up|first place)\s*:\s*\[?([^\]|\n]{1,100}?)\]?\s*[(|–-]?\s*(https:\/\/[^\s)|]+)\)?(?:\s*\|\s*(?:built with|technologies|stack):\s*(.+))?$/i,
      );
    if (!m) continue;
    const url = publicLink(m[3]),
      title = tidy(m[2]);
    if (!url || !title || /[$€£₹]/.test(title) || /^(?:tba|tbd|to be announced|\d+|apply now)$/i.test(title))
      continue;
    results.push({
      url,
      title,
      summary: "",
      awards: m[1].toLowerCase() === "project" ? [] : [m[1]],
      tags: unique((m[4] || "").split(",").map((x) => tidy(x, 48))).slice(0, 30),
    });
    if (results.length >= 40) break;
  }
  return results;
}
export async function intelligence(
  event: Event,
  rows: Archive[],
  extra: string[] = [],
  fetchPage: Read = read,
  now = Date.now(),
) {
  const current = canonicalEvent(event.url || "") || "";
  const { base } = identity(event.name);
  const editions: Edition[] = [];
  const notices: string[] = [];
  const checks = new Map<string, Edition>();
  const seen = new Map<string, Project>();
  const blocked = first(event) || !usable(base);
  function addProject(edition: Edition, p: Project) {
    const key = p.url.replace(/\/$/, "");
    const existing = seen.get(key);
    if (existing) {
      if (edition.projects.includes(existing)) {
        existing.tags = unique([...existing.tags, ...p.tags]);
        existing.awards = unique([...existing.awards, ...p.awards]);
        if (p.summary) existing.summary = p.summary;
      }
      return;
    }
    seen.set(key, p);
    edition.projects.push(p);
  }
  function add(row: Archive, live = false) {
    const source = canonicalEvent(row.source_url);
    const year = earlier(event, row, now);
    if (!source || source === current || !year) return;
    const ordinal = identity(row.name).ordinal;
    const key = ordinal ? "edition" + ordinal : "year" + year;
    // A mirror may use the calendar year instead of a season number.
    const day = "ended:" + new Date(row.end_date).toISOString().slice(0, 10);
    let edition = checks.get(source) || checks.get(key) || checks.get(day);
    if (!edition) {
      edition = { name: row.name, ended: row.end_date, sources: [], criteria: [], projects: [] };
      editions.push(edition);
    }
    checks.set(key, edition);
    checks.set(day, edition);
    checks.set(source, edition);
    const url = devSlug(source) ? source + "overview" : source;
    if (!edition.sources.includes(url)) edition.sources.push(url);
    const items = criteria(row.description);
    if (items.length && !edition.criteria.some((c) => c.url === url)) edition.criteria.push({ url, items });
    if (devSlug(source)) edition.gallery = source + "projects";
    if (!live) for (const p of linkedResults(row.description || "")) addProject(edition, p);
    return edition;
  }
  if (!blocked) {
    const slug = devSlug(current);
    const { hints, candidates } = slug
      ? suggestions(slug, base)
      : { hints: {} as Record<string, string[]>, candidates: [] as string[] };
    const projectSlugs = unique([
      ...extra,
      ...candidates.flatMap((x) => (Object.hasOwn(hints, x) ? hints[x] : [])),
    ]).slice(0, 7);
    const projects = await Promise.all(projectSlugs.map((x) => readProject(x, fetchPage)));
    const slugs = unique([...candidates, ...projects.map((p) => p?.event || "")]).filter((x) => x !== slug);
    const pages = await Promise.all(slugs.map((x) => propsFor(eventUrl(x), fetchPage)));
    for (const [i, host] of slugs.entries()) {
      const h = pages[i]?.hackathon;
      if (h?.slug !== host || !tidy(h.name) || typeof h.ends_at !== "string") continue;
      const edition = add(
        {
          name: tidy(h.name),
          source_url: eventUrl(host),
          end_date: h.ends_at,
          description: typeof h.desc === "string" ? markup(h.desc) : "",
        },
        true,
      );
      if (edition) for (const p of projects) if (p?.event === host) addProject(edition, p.project);
    }
    for (const row of rows) add(row);
    if (slugs.length && pages.some((p) => !p?.hackathon))
      notices.push("Some possible edition pages were unavailable or could not be verified.");
    if (projects.some((p) => !p))
      notices.push("Some project pages were unavailable or missing required details.");
  }
  if (extra.some((slug) => !seen.has(projectPrefix + slug)))
    notices.push(
      "Some supplied projects could not be tied to a finished edition of this series and were left out.",
    );
  editions.sort((a, b) => Date.parse(b.ended) - Date.parse(a.ended));
  const projects = [...seen.values()];
  const tech = new Map<string, { name: string; count: number }>();
  for (const p of projects)
    for (const name of p.tags) {
      const key = name.toLowerCase();
      const item = tech.get(key) || { name, count: 0 };
      item.count++;
      tech.set(key, item);
    }
  return {
    current: { url: current, items: criteria(event.description) },
    editions,
    notices,
    reason: first(event) ? "first" : blocked ? "ambiguous" : null,
    projects: projects.length,
    awarded: projects.filter((p) => p.awards.length).length,
    tagged: projects.filter((p) => p.tags.length).length,
    technologies: [...tech.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  };
}

export function registerIntelligence(app: Express, db: SupabaseClient) {
  app.post("/api/hackathons/:id/intelligence", async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const links = req.body?.projects ?? [];
    if (
      !Array.isArray(links) ||
      links.length > 3 ||
      links.some((x) => !/^https:\/\/devfolio\.co\/projects\/[a-z0-9-]{1,160}\/?$/.test(publicLink(x) || ""))
    )
      return res.status(422).json({ error: "Use up to three public Devfolio project links, one per line." });
    const limit = await db.rpc("guardian_budget", {
      identity_hash: hash("intelligence:" + res.locals.workspaceUser.id),
      max_uses: 10,
    });
    if (limit.error) throw limit.error;
    if (!limit.data)
      return res.status(429).json({ error: "Research limit reached. Try again in ten minutes." });
    const { data: event, error } = await db
      .from("hackathons")
      .select("name,url,start_date,description")
      .eq("id", req.params.id)
      .single();
    if (error) throw error;
    const { base } = identity(event.name);
    const token = base.match(/[\p{L}\p{N}]+/gu)?.sort((a, b) => b.length - a.length)[0];
    let rows: Archive[] = [];
    if (!first(event) && usable(base) && token) {
      const result = await db
        .from("public_hackathons")
        .select("name,source_url,description,end_date")
        .eq("is_public", true)
        .lt("end_date", new Date().toISOString())
        .ilike("name", "%" + token + "%")
        .order("end_date", { ascending: false })
        .limit(100);
      if (result.error) throw result.error;
      rows = result.data;
    }
    const report = await intelligence(
      event,
      rows,
      links.map((x) => publicLink(x)!.slice(projectPrefix.length).replace(/\/$/, "")),
    );
    if (rows.length === 100) report.notices.push("Only the latest 100 directory candidates were checked.");
    res.json(report);
  });
}
