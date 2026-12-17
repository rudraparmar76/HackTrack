// Only these fixed public endpoints are fetched. Event links are data, never fetch targets.
export interface Listing {
  platform: string;
  name: string;
  source_url: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  registration_deadline?: string;
  submission_deadline?: string;
  banner_url?: string;
  tags: string[];
}

export async function requestText(url: string, options: RequestInit = {}) {
  const res = await fetch(url, { ...options, redirect: "error", signal: AbortSignal.timeout(14000) });
  if (!res.ok || !res.body) throw new Error("Source HTTP " + res.status);
  const reader = res.body.getReader();
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 5000000) throw new Error("Source too large");
      chunks.push(Buffer.from(value));
    }
  } finally { await reader.cancel(); }
  return Buffer.concat(chunks).toString("utf8");
}

export function publicLink(raw: unknown): string | undefined {
  if (typeof raw !== "string" || raw.length > 1024) return;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.port || url.password || url.username ||
        !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(url.hostname) ||
        /\.(?:internal|localhost|local|invalid|test)$/.test(url.hostname)) return;
    // Internshala indexes both URL forms for one competition. Use the
    // same key for search, page verification and pasted directory links.
    if (/^(?:www\.)?internshala\.com$/.test(url.hostname) && /^\/competitions\/[\w-]+\/?$/i.test(url.pathname)) {
      url.hostname = "internshala.com";
      url.pathname = url.pathname.replace(/\/?$/, "/");
    }
    url.search = "";
    url.hash = "";
    return url.href;
  } catch { return; }
}

export function validDate(value: unknown): string | undefined {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T[\d:.]+(?:Z|[+-]\d\d:\d\d))?$/.test(value)) return;
  const day = value.slice(0, 10);
  if (!Number.isFinite(Date.parse(value)) || !Number.isFinite(Date.parse(day)) ||
      new Date(day).toISOString().slice(0, 10) !== day) return;
  return value;
}

export function current(item: Listing, now: Date): boolean {
  const boundary = item.registration_deadline || item.start_date || item.end_date;
  const today = now.toISOString().slice(0, 10);
  return !!item.name?.trim() && item.name.length <= 220 && !!publicLink(item.source_url) &&
    !!boundary && [item.start_date, item.end_date, item.registration_deadline, item.submission_deadline]
      .every(d => !d || !!validDate(d)) &&
    (boundary.length === 10 ? boundary >= today : Date.parse(boundary) > now.getTime()) &&
    (!item.end_date || item.end_date.slice(0, 10) >= today) &&
    (!item.end_date || !item.start_date || Date.parse(item.start_date) <= Date.parse(item.end_date));
}

function event(platform: string, name: string, url: string, fields: Partial<Listing>): Listing {
  return { platform, name, source_url: publicLink(url) || "", tags: [], ...fields };
}

// Read embedded JSON only. No JavaScript from the listing sites is executed.
export function parseMlh(html: string): Listing[] {
  const payload = html.match(/<script\b[^>]*data-page="app"[^>]*>([\s\S]*?)<\/script>/i);
  if (!payload) throw new Error("MLH data missing");
  return JSON.parse(payload[1]).props.upcomingEvents.map((h: any) =>
    event("MLH", h.name, h.websiteUrl, {
      start_date: h.startsAt, end_date: h.endsAt, banner_url: publicLink(h.logoUrl),
      description: [h.location, h.formatLabel, h.organizationName].filter(Boolean).join(" · "),
      tags: [h.formatType === "physical" ? "In person" : h.formatLabel, h.region].filter(Boolean),
    }));
}

export function parseEth(html: string): Listing[] {
  for (const script of html.matchAll(/<script\b[^>]*>self\.__next_f\.push\((.*?)\)<\/script>/gs)) {
    if (!script[1].includes("startTime")) continue;
    const data = JSON.parse(script[1])[1];
    for (const line of data.split("\n")) {
      if (!line.includes('"events":[')) continue;
      const list = JSON.parse(line.slice(line.indexOf(":") + 1)).at(-1)?.events;
      if (!Array.isArray(list)) continue;
      return list.filter(h => h.type === "hackathon" && h.status === "future" && /^[\w-]+$/.test(h.slug))
        .map(h => event("ETHGlobal", h.name, "https://ethglobal.com/events/" + h.slug, {
          start_date: h.startTime, end_date: h.endTime, registration_deadline: h.signupDeadline || undefined,
          description: [h.tagline, [h.city?.name, h.city?.country?.name, h.medium === "physical" ? "In person" : h.medium]
            .filter(Boolean).join(" · "), h.startTime && h.endTime && `Event dates: ${h.startTime.slice(0, 10)} – ${h.endTime.slice(0, 10)}`]
            .filter(Boolean).join("\n"),
          tags: ["Web3", h.medium === "physical" ? "In person" : "Online"],
        }));
    }
  }
  throw new Error("ETHGlobal data missing");
}

export function parseClub(json: string): Listing[] {
  return JSON.parse(json).map((h: any) => event("Hack Club", h.name, h.website, {
    start_date: h.start, end_date: h.end,
    description: [h.city, h.state, h.country].filter(Boolean).join(", "),
    tags: ["High school", h.hybrid ? "Hybrid" : h.virtual ? "Online" : "In person"],
  }));
}

export function parseHack2Skill(json: string): Listing[] {
  return JSON.parse(json).data.filter((h: any) => typeof h.eventUrl === "string" && /^[\w-]+$/.test(h.eventUrl))
    .map((h: any) => event("Hack2Skill", h.title, "https://hack2skill.com/event/" + h.eventUrl + "/", {
      banner_url: publicLink(h.thumbnail), registration_deadline: h.registrationEnd,
      submission_deadline: h.submissionEnd && h.submissionEnd >= h.registrationEnd ? h.submissionEnd : undefined,
      description: [h.ticket, h.mode, h.participation].filter(Boolean).join(" · ") +
        (h.registrationStart && h.registrationEnd ? `\nRegistration: ${h.registrationStart.slice(0, 10)} – ${h.registrationEnd.slice(0, 10)}` : ""),
      tags: [h.ticket, h.mode, h.participation].filter(Boolean),
    }));
}

export async function directListings(now = new Date()) {
  const year = now.getUTCFullYear();
  const sources: [string, string, (text: string) => Listing[]][] = [
    ["MLH", "https://www.mlh.com/seasons/" + year + "/events", parseMlh],
    ["ETHGlobal", "https://ethglobal.com/events", parseEth],
    ["Hack Club", "https://hackathons.hackclub.com/api/events/all/", parseClub],
    ["Hack2Skill", "https://hack2skill.com/api/v1/innovator/public/event/public-list", parseHack2Skill],
  ];
  if (now.getUTCMonth() >= 6) sources.push(["MLH", "https://www.mlh.com/seasons/" + (year + 1) + "/events", parseMlh]);
  const results = await Promise.allSettled(sources.map(async ([, url, parse]) =>
    parse(await requestText(url)).filter(h => current(h, now))));
  const rows = new Map<string, Listing>();
  const failures: string[] = [];
  results.forEach((result, i) => {
    if (result.status === "rejected") failures.push(sources[i][0]);
    else for (const row of result.value) rows.set(row.source_url, row);
  });
  return { listings: [...rows.values()], failures };
}
