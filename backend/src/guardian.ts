import { createHash } from "node:crypto";
import { publicLink } from "./feeds";
import { publicPage, type PublicPage } from "./organizer";

export const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export class InvalidSubmission extends Error {}

const artifacts = {
  repository: {
    title: "Source repository",
    pattern: /\b(?:github|gitlab|code repository|source code|repo(?:sitory)?)\b/i,
  },
  deployment: {
    title: "Live deployment",
    pattern:
      /\b(?:deployed (?:app|project|site|url)|live (?:demo|url|link|website|app)|working (?:url|link)|deployment link)\b/i,
  },
  video: { title: "Demo video", pattern: /\b(?:video|demo recording|screencast)\b/i },
  slides: { title: "Presentation slides", pattern: /\b(?:slides?|pitch deck|pptx?|presentation deck)\b/i },
  readme: { title: "Project README", pattern: /\breadme\b/i },
  screenshots: { title: "Project screenshots", pattern: /\bscreen ?shots?\b/i },
  description: {
    title: "Project description",
    pattern: /\b(?:project description|project write-?up|description of your project)\b/i,
  },
  prototype: { title: "Working prototype", pattern: /\b(?:functional|working) prototype\b/i },
  documentation: { title: "Project documentation", pattern: /\bproject documentation\b/i },
};
type Kind = keyof typeof artifacts | "team" | "eligibility" | "other";
type Rule = { id: string; kind: Kind; title: string; evidence: string };
export type Rules = {
  source: string;
  origin: "organizer" | "saved" | "manual" | "unavailable";
  checked: string;
  items: Rule[];
  maxSeconds?: number;
  exclusive?: boolean;
  min?: number;
  max?: number;
};
type LinkField = "repository" | "deployment" | "video";
export type Submission = Record<LinkField, string> & { seconds?: number; team?: number };
type Finding = { title: string; state: "blocker" | "review" | "pass" | "suggestion"; message: string };
export const linkFields: LinkField[] = ["repository", "deployment", "video"];

export function safeLink(raw: unknown, video = false) {
  if (typeof raw !== "string" || !raw.trim()) return "";
  const clean = publicLink(raw.trim());
  if (!clean)
    throw new InvalidSubmission("Use a public HTTPS link without credentials, IP addresses or custom ports.");
  const url = new URL(raw.trim());
  if (video && /^(?:(?:www\.|m\.)?youtube\.com|youtu\.be)$/.test(url.hostname)) {
    const id =
      url.hostname === "youtu.be"
        ? url.pathname.slice(1)
        : url.pathname === "/watch"
          ? url.searchParams.get("v")
          : url.pathname.match(/^\/(?:shorts|embed)\/([\w-]+)/)?.[1];
    if (!id || !/^[\w-]{11}$/.test(id)) throw new InvalidSubmission("Paste a YouTube video link.");
    return "https://www.youtube.com/watch?v=" + id;
  }
  if ([...url.searchParams.keys()].some((k) => !/^(?:utm_\w+|ref|fbclid|gclid|si|t)$/i.test(k))) {
    throw new InvalidSubmission("Remove private or signed query parameters from the link.");
  }
  return clean;
}

export function submission(body: Record<string, unknown>): Submission {
  function number(key: string, limit: number) {
    const n = body[key];
    if (n == null || n === "") return;
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > limit)
      throw new InvalidSubmission("Check the team size and video duration.");
    return n;
  }
  return {
    repository: safeLink(body.repository),
    deployment: safeLink(body.deployment),
    video: safeLink(body.video, true),
    seconds: number("seconds", 86400),
    team: number("team", 1000),
  };
}

export function extractRules(
  text: string,
  source: string,
  origin: Rules["origin"],
  min?: number,
  max?: number,
): Rules {
  const rules: Rules = { source, origin, checked: new Date().toISOString(), items: [] };
  const limits = new Set<number>();
  const sizes = new Set<string>();
  const add = (kind: Kind, title: string, evidence: string) => {
    const id = hash(JSON.stringify([source, kind, evidence.toLowerCase()]));
    if (rules.items.length < 25 && !rules.items.some((item) => item.id === id))
      rules.items.push({ id, kind, title, evidence });
  };
  let section = false;
  const normalized = text
    .slice(0, 50000)
    .replace(/[*#_]/g, "")
    .replace(/team size:?\s*\n\s*(?=\d)/gi, "Team size: ")
    .replace(/\b(one|two|three|four|five)(?=[ -](?:minutes?|mins?)\b)/gi, (word) =>
      String(["one", "two", "three", "four", "five"].indexOf(word.toLowerCase()) + 1),
    );
  for (const row of normalized.split(/\n|(?<=[.!?])\s+/)) {
    const line = row
      .trim()
      .replace(/^[-•]\s*/, "")
      .replace(/\s+/g, " ")
      .slice(0, 450);
    if (!line) continue;
    if (
      /^(?:what to submit|submission (?:requirements|guidelines|criteria)|deliverables|required materials|requirements|(?:each team|teams?|you|participants) must (?:provide|include|submit))\s*:?$/i.test(
        line,
      )
    ) {
      section = true;
      continue;
    }
    if (
      /^(?:participation guidelines|prizes|judg\w*|sponsors|resources|faq|awards|schedule|about|timeline|what to build)\b/i.test(
        line,
      )
    )
      section = false;
    if (
      /\b(?:optional|not (?:needed|required|mandatory)|no need|encouraged|suggested|recommend\w*|if (?:possible|available)|may (?:include|submit)|must not (?:include|use|submit)|do not (?:include|submit))\b/i.test(
        line,
      )
    )
      continue;
    const size = line.match(
      /(?:team(?:s| size)?(?: of| can (?:have|include)| must (?:have|include))?[:\s]*|^)(\d{1,3})\s*(?:[-–—]|to)\s*(\d{1,3})(?=\s*(?:members?|people|participants?|students?|per team|$|[.,]))/i,
    );
    const cap = line.match(
      /(?:teams? (?:of )?(?:up to|can have up to)|max(?:imum)? team size|team size[: ]+(?:max(?:imum)?|up to))\s*[:=-]?\s*(\d{1,3})\b(?!\s*[-–—])/i,
    );
    if (size && /team|member|participant/i.test(line) && +size[1] > 0 && +size[1] <= +size[2]) {
      sizes.add(size[1] + "-" + size[2]);
      add("team", "Team size", line);
    } else if (cap && +cap[1]) {
      sizes.add("0-" + cap[1]);
      add("team", "Team size", line);
    } else if (
      /\b(?:eligib(?:le|ility)|open (?:only )?to|students only|students .{0,110}are welcome|must be (?:a |an )?(?:student|enrolled|at least)|team size|solo (?:only|participation))\b/i.test(
        line,
      )
    ) {
      add("eligibility", "Confirm eligibility", line);
    }
    const required =
      section ||
      /\b(?:must|mandatory|required?|requires|submit|include|provide|upload|attach|deliverables|what to submit|compulsory)\b/i.test(
        line,
      );
    let matched = false;
    for (const key of Object.keys(artifacts) as (keyof typeof artifacts)[]) {
      const a = artifacts[key];
      if (!a.pattern.test(line)) continue;
      const video = key === "video";
      const duration =
        video && line.match(/\b(\d{1,3}(?:\.\d+)?)\s*[-–]?\s*(minutes?|mins?|seconds?|secs?)\b/i);
      const limit =
        duration &&
        !/\b(?:minimum|min\.? of|at least|longer than the|no less than)\b/i.test(line) &&
        /\b(?:max(?:imum)?|limit(?:ed)?|up to|under|shorter than|less than|no longer than|not (?:exceed|longer)|no more than|at most|or less|or shorter|within|cannot exceed|mustn't exceed)\b/i.test(
          line,
        );
      if (limit && duration) {
        const seconds = Math.round(+duration[1] * (/^m/i.test(duration[2]) ? 60 : 1));
        if (seconds) limits.add(seconds);
        if (/\b(?:under|shorter than|less than)\s+\d/i.test(line)) rules.exclusive = true;
      }
      if (required || limit) {
        add(key, a.title, line);
        matched = true;
      }
    }
    if (
      !matched &&
      /\b(?:must (?:choose|use|integrate|include|submit)|mandatory integration|submit (?:a |your |original work))\b/i.test(
        line,
      )
    )
      add("other", "Organizer requirement", line);
  }
  if (limits.size === 1) rules.maxSeconds = [...limits][0];
  if (sizes.size === 1) {
    const [low, high] = [...sizes][0].split("-").map(Number);
    rules.min = low || undefined;
    rules.max = high;
  } else if (!sizes.size && (min || max)) {
    rules.min = min || undefined;
    rules.max = max || undefined;
    add("team", "Team size", [min && "Minimum " + min, max && "Maximum " + max].filter(Boolean).join(" · "));
  }
  return rules;
}

function videoSeconds(html: string) {
  const time = html.match(/"lengthSeconds"\s*:\s*"?(\d{1,6})\b/);
  if (time) return +time[1];
  const iso = html.match(
    /(?:itemprop=["']duration["']\s+content=["']|"duration"\s*:\s*")PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/i,
  );
  if (iso) return Number(iso[1] || 0) * 3600 + Number(iso[2] || 0) * 60 + Number(iso[3] || 0);
}

export async function evaluate(rules: Rules, input: Submission, read = publicPage) {
  const findings: Finding[] = [];
  const add = (title: string, state: Finding["state"], message: string) =>
    findings.push({ title, state, message });
  const official = rules.origin === "organizer";
  const fail = official ? "blocker" : "review";
  if (!official || !rules.items.length) {
    add(
      "Organizer rules",
      "review",
      "Check the official submission page. Missing, saved or pasted rules need confirmation.",
    );
  }
  const pages = await Promise.all(
    linkFields.map(async (key) => {
      try {
        if (input[key]) return await read(input[key]);
      } catch {
        /* private address, timeout or unreachable host */
      }
    }),
  );
  let detected: number | undefined;
  linkFields.forEach((key, i) => {
    const title = artifacts[key].title;
    const page: PublicPage | undefined = pages[i];
    const required = rules.items.some((item) => item.kind === key);
    if (!input[key]) {
      add(
        title,
        required ? "review" : "suggestion",
        required
          ? "Add this link to verify access before submitting."
          : "Add a link if you plan to share one with judges.",
      );
    } else if (
      !page ||
      page.status === 403 ||
      page.status === 429 ||
      (page && /captcha-delivery|verify you are human|just a moment\.\.\./i.test(page.html))
    ) {
      add(
        title,
        "review",
        "Could not verify access. Open the link in a private window and confirm judges can reach it.",
      );
    } else if (
      page.login ||
      [401, 404, 410].includes(page.status) ||
      (key === "video" &&
        /"playabilityStatus"\s*:\s*\{\s*"status"\s*:\s*"(?:LOGIN_REQUIRED|UNPLAYABLE|ERROR)"|<title>[^<]*private video/i.test(
          page.html,
        ))
    ) {
      add(
        title,
        "blocker",
        "The link requires sign-in or is unavailable to visitors. Fix the URL or grant the access allowed by the event, then recheck.",
      );
    } else if (
      page.status !== 200 ||
      (!page.html && !(key === "video" && page.media)) ||
      /<input\b[^>]*type=["']password|<title>[^<]*(?:sign in|log in|login|access denied|page not found)/i.test(
        page.html,
      )
    ) {
      add(title, "review", "Could not confirm a public page. Check the final link without signing in.");
    } else {
      if (key === "video") detected = videoSeconds(page.html);
      if (key === "video" && !detected && !page.media) {
        add(title, "review", "Page opens, but playback is unverified. Test the video while signed out.");
      } else if (
        key === "repository" &&
        !/^https:\/\/(?:www\.)?(?:github\.com|gitlab\.com|bitbucket\.org)\/[^/]+\/[^/]+\/?$/i.test(input[key])
      ) {
        add(
          title,
          "review",
          "Page opens. Confirm this is the project repository and judges can see the code.",
        );
      } else add(title, "pass", "Accessible without signing in. Test the contents before submitting.");
    }
  });
  const seconds = detected || input.seconds;
  const limit = rules.maxSeconds;
  if (!limit)
    add("Video length", "review", "Needs confirmation. Check the organizer’s limit before recording.");
  else if (!seconds)
    add("Video length", "review", "Enter the duration to compare it with the published limit.");
  else {
    const exceeds = rules.exclusive ? seconds >= limit : seconds > limit;
    const delta = seconds - limit + (rules.exclusive ? 1 : 0);
    add(
      "Video length",
      exceeds ? fail : "pass",
      (detected ? "Detected " : "Entered ") +
        seconds +
        "s. " +
        (rules.exclusive ? "Under " : "Maximum ") +
        limit +
        "s. " +
        (exceeds ? "Trim at least " + delta + "s and recheck." : "Within the limit."),
    );
  }
  if (rules.min || rules.max) {
    const size = input.team;
    const ok = size && size >= (rules.min || 1) && size <= (rules.max || Infinity);
    add(
      "Team size",
      !size ? "review" : ok ? "pass" : fail,
      !size
        ? "Enter your full team size, including yourself."
        : ok
          ? "Your entered team size fits the stated range."
          : "Adjust your roster to fit the event’s team limits.",
    );
  } else add("Team size", "review", "Confirm the permitted team size with the organizer.");
  const actions = {
    prototype: "Run the prototype from a clean start and prepare the live demonstration.",
    screenshots: "Attach the requested screenshots to the submission.",
    slides: "Check the slide count, format and viewing permissions before uploading.",
    readme: "Verify that your README includes the requested details and working setup instructions.",
    documentation: "Include the project documentation and confirm judges can read it.",
    eligibility: "Check every team member against the organizer’s participation criteria.",
    description: "Check the project description against the submission instructions.",
    other: "Review this requirement in the event checklist and confirm how your team met it.",
  };
  for (const item of rules.items) {
    if (Object.hasOwn(actions, item.kind))
      add(item.title, "review", actions[item.kind as keyof typeof actions]);
  }
  return { checked: new Date().toISOString(), findings };
}
