import { publicLink, validDate } from "./feeds";

export const defaults = {
  audience: "any",
  format: "any",
  city: "",
  travel: "any",
  fee: "any",
  team: "",
  from: "",
  until: "",
  dateField: "start",
  topics: "",
  exclude: "",
};
export type Filters = typeof defaults;
const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#]+/gu, " ")
    .trim();
const place = (s: string) =>
  normalize(s)
    .replace(/\bbengaluru\b/g, "bangalore")
    .replace(/\bgurgaon\b/g, "gurugram")
    .replace(/\bbombay\b/g, "mumbai");
const list = (s: string) => s.split(",").map(normalize).filter(Boolean);
const has = (s: string, key: string) => !!key && (" " + s + " ").includes(" " + key + " ");
export function filtersFor(raw: unknown): Filters | undefined {
  if (!raw || typeof raw !== "object") return;
  const f = { ...defaults };
  for (const k of Object.keys(f) as (keyof Filters)[]) {
    const v = (raw as Record<string, unknown>)[k] ?? f[k];
    if (typeof v !== "string" || v.length > 120 || /[\x00-\x1f]/.test(v)) return;
    f[k] = v.trim();
  }
  if (
    !["any", "student", "college", "school", "professional", "everyone"].includes(f.audience) ||
    !["any", "online", "in-person", "hybrid"].includes(f.format) ||
    !["any", "yes", "no"].includes(f.travel) ||
    !["any", "free", "paid"].includes(f.fee) ||
    !["start", "registration"].includes(f.dateField) ||
    (f.team && !/^(?:[1-9]|[12]\d|30)$/.test(f.team)) ||
    [f.from, f.until].some((d) => d && (d.length !== 10 || !validDate(d))) ||
    (f.from && f.until && f.until < f.from) ||
    [f.city, f.topics, f.exclude].some((v) => v && !list(v).length)
  )
    return;
  return f;
}
export const active = (f: Filters) =>
  Object.keys(defaults).some(
    (key) => key !== "dateField" && f[key as keyof Filters] !== defaults[key as keyof Filters],
  );

const iso = (date: Date) => date.toISOString().slice(0, 10);
const numberWords = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const months = "january february march april may june july august september october november december".split(
  " ",
);
export function interpret(request: string, now = new Date()) {
  const f = { ...defaults };
  const s = request
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b(?:no|exclude|excluding|avoid|without|not) paid\b/g, "free")
    .replace(/\b(?:avoid|excluding|exclude|no|without) online\b/g, "in-person")
    .replace(/\b(?:avoid|excluding|exclude|no|without|not) (?:offline|in[- ]person|onsite)\b/g, "online")
    .replace(/\bartificial intelligence\b/g, "ai");
  const team = s.match(
    /\b(?:teams?(?: size)?(?: of)?|group of|we are)\s*[:=-]?\s*(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b|\b(\d{1,2}|two|three|four|five|six)[ -](?:person|member|people|students?|developers?)\b/,
  );
  const n = team?.[1] || team?.[2];
  if (n) f.team = String(Number(n) || numberWords.indexOf(n));
  else if (/\b(solo|alone|individual participation)\b/.test(s)) f.team = "1";
  if (/\b(?:high school|school student|school pupil)\b/.test(s)) f.audience = "school";
  else if (/\b(?:college|university|undergrads?|undergraduate|postgraduate)\b/.test(s))
    f.audience = "college";
  else if (/\b(?:professionals?|non[- ]students?|not a student)\b/.test(s)) f.audience = "professional";
  else if (/\bstudents?\b/.test(s)) f.audience = "student";
  else if (/\b(?:everyone|anyone|open to all)\b/.test(s)) f.audience = "everyone";
  if (/\b(?:offline|in[- ]person|onsite|on-site|not online)\b/.test(s)) f.format = "in-person";
  else if (/\bhybrid\b/.test(s)) f.format = "hybrid";
  else if (/\b(?:online|virtual|remote)\b/.test(s)) f.format = "online";
  if (
    /\b(?:free(?! travel)|no (?:entry |registration )?fees?|without (?:an? )?(?:entry |registration )?fees?|zero fees?)\b/.test(
      s,
    )
  )
    f.fee = "free";
  else if (/\bpaid (?:entry|hackathon|events?|registration)/.test(s)) f.fee = "paid";
  if (/\b(?:no|without) travel (?:support|reimbursement|grants?|funding)\b/.test(s)) f.travel = "no";
  else if (
    /\b(?:travel (?:support|reimburs\w*|grants?|covered|stipend|funding|assistance|expenses)|reimburs\w* travel|covers? travel|free travel|sponsored travel)\b/.test(
      s,
    )
  )
    f.travel = "yes";
  if (/\b(?:registration|register by|apply by|deadlines?)\b/.test(s.replace(/registration fees?/g, "")))
    f.dateField = "registration";
  const named = months.map((m) => m.slice(0, 3) + "(?:" + m.slice(3) + ")?").join("|");
  const dateText = s.replace(
    new RegExp(
      "\\b(?:(\\d{1,2})(?:st|nd|rd|th)? (" +
        named +
        ")|(" +
        named +
        ") (\\d{1,2})(?:st|nd|rd|th)?)(?:,? (20\\d\\d))?\\b",
      "g",
    ),
    (_, first, before, after, last, year) => {
      const month = months.findIndex((m) => m.startsWith(before || after));
      const y = year || now.getUTCFullYear() + Number(month < now.getUTCMonth());
      return y + "-" + String(month + 1).padStart(2, "0") + "-" + (first || last).padStart(2, "0");
    },
  );
  const dates: string[] = dateText.match(/\b\d{4}-\d\d-\d\d\b/g) || [];
  const relative = s.match(/\bnext (\d{1,3}) (days?|weeks?)\b/);
  const month = months.findIndex((m) => new RegExp("\\b(" + m + "|" + m.slice(0, 3) + ")\\b").test(s));
  if (dates.length) {
    if (dates.length === 1 && /\b(?:before|until|by|through|to|ending)\s+\d{4}-/.test(dateText))
      f.until = dates[0];
    else if (dates.length === 1 && /\bon \d{4}-/.test(dateText)) f.from = f.until = dates[0];
    else {
      f.from = dates[0];
      f.until = dates[1] || "";
    }
  } else if (relative) {
    f.from = iso(now);
    f.until = iso(
      new Date(now.getTime() + 86400000 * Number(relative[1]) * (relative[2].startsWith("week") ? 7 : 1)),
    );
  } else if (month >= 0 || /\b(next|this) month\b/.test(s)) {
    const m = month >= 0 ? month : now.getUTCMonth() + Number(s.includes("next month"));
    const y = Number(s.match(/\b20\d\d\b/)?.[0]) || now.getUTCFullYear() + Number(m < now.getUTCMonth());
    f.from = iso(new Date(Date.UTC(y, m, 1)));
    f.until = iso(new Date(Date.UTC(y, m + 1, 0)));
  }
  const locations = dateText.matchAll(
    /\b(?:near|in|around|at|based in)\s+(?=([\p{L}][\p{L}.-]*(?:\s+[\p{L}.-]+){0,3}))/gu,
  );
  for (const hit of locations) {
    const city = hit[1].split(
      /\s+(?:in|for|with|without|during|by|on|next|this|and|from|between|to|that|which|starting|before|after|only|offering|open|teams?|hackathons?|events?|including|excluding|or)\b/,
    )[0];
    if (
      /^(?:the|a|teams?|next|this|person|hybrid|online|college|school|university|january|february|march|april|may|june|july|august|september|october|november|december)\b/.test(
        city,
      ) ||
      months.some((m) => m.slice(0, 3) === city)
    )
      continue;
    f.city = city.replace(/\.$/, "").replace(/\b\w/g, (c) => c.toUpperCase());
    break;
  }
  const excluded = s.match(
    /\b(?:excluding|exclude|avoid|except|no|without|not)\s+(?!fees?\b|travel\b|registration\b|entry\b|a student\b|online\b|paid\b)([\p{L}\d+#.-]+(?:\s*,\s*[\p{L}\d+#.-]+)*)/u,
  );
  if (excluded) f.exclude = excluded[1].replace(/[.]$/, "");
  const topics = [
    "ai",
    "machine learning",
    "web3",
    "blockchain",
    "fintech",
    "healthcare",
    "climate",
    "sustainability",
    "education",
    "cybersecurity",
    "robotics",
    "iot",
    "open source",
    "gaming",
    "social good",
    "python",
    "react",
    "rust",
    "ethereum",
    "healthtech",
    "edtech",
    "data science",
  ];
  f.topics = topics.filter((t) => has(normalize(s), t) && !list(f.exclude).includes(t)).join(", ");
  return f;
}

export type Listing = {
  id: string;
  name: string;
  platform: string | null;
  description: string | null;
  tags: string[] | null;
  source_url: string;
  start_date: string | null;
  registration_deadline: string | null;
  end_date: string | null;
  revision: string;
};
type Range = { low: number; high: number };
function sizes(text: string): Range | undefined {
  const range = text.match(
    /\b(?:teams?(?: size)?(?: of)?|group of|team members?)\s*(?:is |must (?:have|be) |can have |from |between )?[:=-]?\s*(\d{1,2})\s*(?:-|to|and)\s*(\d{1,2})\b|\b(\d{1,2})\s*(?:-|to)\s*(\d{1,2})\s*(?:members|participants|people|students)\b/,
  );
  if (range) return { low: +(range[1] || range[3]), high: +(range[2] || range[4]) };
  if (/\b(?:solo only|individual participation only|individual only|no teams)\b/.test(text))
    return { low: 1, high: 1 };
  const max = text.match(
    /(?:maximum|max)\s+team size\s*[:=-]?\s*(\d+)|teams?(?: size)?(?: of)?\s*[:=-]?\s*up to (\d+)/,
  );
  const min = text.match(/(?:minimum|min)\s+team size\s*[:=-]?\s*(\d+)/);
  if (max)
    return {
      low: min ? +min[1] : /\b(?:no solo|solo (?:is )?not allowed)\b/.test(text) ? 2 : 1,
      high: +(max[1] || max[2]),
    };
  const exact = text.match(/\b(?:team size|teams? of)\s*[:=-]?\s*(\d{1,2})\b(?!\s*(?:-|to|\+))/);
  if (exact && !min) return { low: +exact[1], high: +exact[1] };
  if (/\bsolo (?:participation )?(?:is )?(?:allowed|welcome|permitted)\b/.test(text))
    return { low: 1, high: 1 };
}
export function facts(e: Listing) {
  const tags = (e.tags || []).filter((s) => typeof s === "string").map((s) => s.trim().toLowerCase());
  const text = (e.description || "")
    .slice(0, 30000)
    .toLowerCase()
    .replace(/[*_#]/g, "")
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/\bwon['’]t\b/g, "will not")
    .replace(/\bdon['’]t\b/g, "do not");
  const all = normalize([e.name, e.platform, ...tags, text].join(" "));
  const explicitNo =
    /\b(?:no ta\s*\/\s*da|no travel(?:ling|ing)? allowance|(?:cannot|unable to|not able to) (?:offer|provide|cover|reimburse) travel)\b/.test(
      text,
    ) ||
    /\b(?:do not|will not) (?:offer|provide|reimburse|cover) (?:any )?travel\b/.test(text) ||
    /\b(?:(?:no|without) (?:financial )?travel (?:support|grants?|reimbursement|assistance|stipend|funding|coverage)|travel (?:costs?|expenses?|reimbursement|support|assistance|grants?|funding|stipends?)?[: ]*(?:will |is |are |be |can |shall )*(?:not (?:be )?(?:provided|covered|reimbursed|offered|available|supported)|never|unavailable|no)|(?:do|will|can) not (?:be )?(?:cover|reimburse|provide) travel|travel (?:at|on) (?:your|their) own)\b/.test(
      text,
    );
  const policy = text
    .replace(/(?:^|[.!?])[^.!?]*\?/g, ".")
    .split(/[.!?]/)
    .filter(
      (sentence) =>
        !/\b(?:if|whether|may|might|pending|tbd|unconfirmed|not|never|cannot|unable|subject to|possible|possibly|hope to|plan to|can we|do you|will you|is travel|are travel)\b/.test(
          sentence,
        ),
    )
    .join(". ");
  const travel = explicitNo
    ? "no"
    : /\b(?:travel (?:support|expenses?|costs?|reimbursement|grants?|funding|stipend|assistance) (?:is |are |will be )?(?:provided|offered|available|covered|reimbursed)|(?:we |organizers? |and )(?:will )?(?:cover|reimburse|provide|offer) travel (?:costs?|expenses?|reimbursements?|grants?|support|assistance|allowance)|travel (?:reimbursement|support|assistance|grants?)\s*:\s*yes)\b/.test(
          policy,
        )
      ? "yes"
      : "unknown";
  const free =
    tags.includes("free") ||
    /\b(?:free (?:registration|entry|to (?:enter|join|participate|attend)|participation|of charge)|(?:registration|entry|participation|event|hackathon) (?:fee )?(?:is |: |:\s*)?(?:completely )?free|no (?:registration|participation|entry) fees?|(?:registration|entry|participation) fees?\s*[:=-]?\s*(?:free|none|nil|(?:rs\.?|inr|\$|₹)?\s*0\b))/.test(
      text,
    );
  const paid =
    tags.includes("paid") ||
    /\b(?:(?:registration|entry|participation) fees?\s*(?:is|of|:|=|-)?\s*(?:rs\.?|inr|usd|\$|₹)?\s*[1-9]\d*|paid (?:registration|entry)|not free to (?:enter|participate|attend))\b/.test(
      text,
    );
  const fee = paid
    ? "paid"
    : free &&
        !/\b(?:not free|free (?:entry|registration) (?:for|only|until)|registration is not free)\b/.test(text)
      ? "free"
      : "unknown";
  const online =
    tags.some((t) => /^(?:online|virtual|remote)$/.test(t)) ||
    /\b(?:online|virtual|remote) (?:hackathon|event|competition|mode)|\b(?:mode|location|format|venue|held|fully|completely|entirely|100%)\s*[:=-]?\s*(?:online|virtual|remote)\b/.test(
      text,
    );
  const offline =
    tags.some((t) => /^(?:physical|offline|in.person|onsite)$/.test(t)) ||
    /\b(?:in.person|offline|on.site|onsite|physical) (?:hackathon|event|competition|mode|finals?)|\b(?:mode|format|held)\s*[:=-]?\s*(?:in.person|offline|on.site|onsite|physical)\b/.test(
      text,
    );
  const format =
    tags.includes("hybrid") ||
    /\bhybrid (?:hackathon|event|mode|format)|(?:mode|format)\s*:\s*hybrid/.test(text) ||
    (online && offline)
      ? "hybrid"
      : online
        ? "online"
        : offline
          ? "in-person"
          : "unknown";
  const barred =
    /\b(?:no students|students (?:are )?(?:ineligible|not eligible|not allowed)|professionals only|only (?:working )?professionals)\b/.test(
      text,
    );
  const school = tags.includes("high school") || /\bhigh school(?:ers| students?)?\b/.test(text);
  const college =
    /\b(?:college|university|undergraduate|postgraduate) students?\b|\benrolled (?:at|in) (?:a )?(?:college|university)/.test(
      text,
    );
  const everyone =
    /\b(?:open to (?:everyone|anyone|all\b(?! (?:students|college|university|high school|professionals|undergraduates)))|anyone can participate|everyone (?:is )?welcome)\b/.test(
      text,
    );
  const students =
    /\b(?:students? only|only (?:for )?students?|must be (?:a )?students?|(?:open to|for|eligibility[: ]+|eligible[: ]+|all) (?:all )?students?|students (?:are )?(?:welcome|eligible|allowed))\b/.test(
      text,
    );
  const pro =
    /\bprofessionals? (?:are )?(?:eligible|welcome|allowed)|\bstudents and (?:working )?professionals|open to (?:working )?professionals/.test(
      text,
    );
  const studentOnly =
    (students || college || school) &&
    /\b(?:only|must be|restricted to)\b.{0,38}\bstudents?\b|\bstudents only\b/.test(text);
  const audience = studentOnly
    ? "restricted"
    : everyone && !barred
      ? "everyone"
      : students || college || school
        ? "restricted"
        : pro || /\b(?:professionals only|only (?:working )?professionals)\b/.test(text)
          ? "professional"
          : "unknown";
  return {
    all,
    locations: place([e.name, ...tags, text].join(" ")),
    text,
    travel,
    fee,
    format,
    team: sizes(text),
    audience,
    school,
    college,
    students,
    pro,
    barred,
  };
}
export function prepare(events: Listing[], today = iso(new Date())) {
  const seen = new Set<string>();
  return events.flatMap((e) => {
    const url = publicLink(e.source_url);
    const start = e.start_date?.slice(0, 10) || "";
    const deadline = e.registration_deadline?.slice(0, 10) || "";
    if (
      !url ||
      seen.has(url) ||
      (deadline && deadline < today) ||
      (e.end_date && e.end_date.slice(0, 10) < today) ||
      (!deadline && start && start < today)
    )
      return [];
    seen.add(url);
    return [
      {
        id: e.id,
        url,
        name: e.name,
        platform: e.platform,
        start,
        deadline,
        revision: e.revision,
        details: facts(e),
      },
    ];
  });
}
export function matchRadar(events: ReturnType<typeof prepare>, f: Filters) {
  const topics = list(f.topics),
    excluded = list(f.exclude),
    cities = list(placeList(f.city));
  return events
    .flatMap(({ details: d, ...event }) => {
      const mentions = (x: string) => has(d.all, x) || (x === "ai" && has(d.all, "artificial intelligence"));
      if (excluded.some(mentions) || (topics.length && !topics.some(mentions))) return [];
      const missing: string[] = [];
      const checks: string[] = [];
      if (topics.length) checks.push("Topic · " + topics.filter(mentions).join(", "));
      const date = f.dateField === "registration" ? event.deadline : event.start;
      if (f.from || f.until) {
        if (!date) missing.push(f.dateField === "registration" ? "registration date" : "start date");
        else if ((f.from && date < f.from) || (f.until && date > f.until)) return [];
        else checks.push(f.dateField === "registration" ? "Deadline in range" : "Starts in range");
      }
      if (cities.length) {
        const city = cities.find((c) => has(d.locations, c));
        if (!city) return [];
        checks.push("Mentions " + city);
      }
      for (const k of ["fee", "travel", "format"] as const) {
        if (f[k] === "any") continue;
        if (d[k] === "unknown") missing.push(k);
        else if (d[k] !== f[k]) return [];
        else
          checks.push(k === "travel" ? (d.travel === "yes" ? "Travel support" : "No travel support") : d[k]);
      }
      if (f.team) {
        const n = Number(f.team);
        if (
          n === 1 &&
          /\b(?:no solo|solo (?:is )?not allowed|individuals? (?:are )?not allowed)\b/.test(d.text)
        )
          return [];
        if (!d.team) missing.push("team size");
        else if (n < d.team.low || n > d.team.high) return [];
        else checks.push("Team of " + n);
      }
      if (f.audience !== "any") {
        if (
          f.audience === "professional" &&
          /\b(?:no professionals|professionals (?:are )?(?:not allowed|ineligible|not eligible)|students only)\b/.test(
            d.text,
          )
        )
          return [];
        if (f.audience !== "professional" && d.barred) return [];
        if (d.audience === "unknown") missing.push("eligibility");
        else if (d.audience === "everyone") checks.push("Open to all");
        else if (f.audience === "everyone" || (d.barred && f.audience !== "professional")) return [];
        else if (
          f.audience === "professional"
            ? d.pro || d.audience === "professional"
            : f.audience === "school"
              ? d.school || (d.students && !d.college)
              : f.audience === "college"
                ? d.college || (d.students && !d.school)
                : d.students || d.college || d.school
        )
          checks.push("Eligibility · " + f.audience);
        else return [];
      }
      return [{ ...event, missing, checks, fee: d.fee, travel: d.travel, format: d.format }];
    })
    .sort(
      (a, b) =>
        a.missing.length - b.missing.length || (a.deadline || "9999").localeCompare(b.deadline || "9999"),
    );
}
function placeList(text: string) {
  return text.split(",").map(place).join(",");
}
