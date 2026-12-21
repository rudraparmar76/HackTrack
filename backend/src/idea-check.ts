import type { Express } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hash } from "./guardian";
import { readEvent } from "./event-snapshot";
import { publicLink } from "./feeds";
import { comparePublic, normalize } from "./idea-examples";

type Event = {
  url: string | null;
  description: string | null;
  team_size_min?: number;
  team_size_max?: number;
};
type Draft = {
  idea: string;
  features: string;
  skills: string;
  rubric: string;
  keywords: string;
  people: number;
  hours: number;
};
const limits = { idea: 1600, features: 800, skills: 400, rubric: 3200, keywords: 64 };
function draft(body: unknown): Draft | undefined {
  if (!body || typeof body !== "object") return;
  const input = body as Record<string, unknown>;
  const { people, hours } = input;
  if (
    typeof people !== "number" ||
    !Number.isInteger(people) ||
    people < 1 ||
    people > 30 ||
    typeof hours !== "number" ||
    !Number.isInteger(hours) ||
    hours < 1 ||
    hours > 168
  )
    return;
  const value = { people, hours, idea: "", features: "", skills: "", rubric: "", keywords: "" };
  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    const s = input[key] ?? "";
    if (typeof s !== "string" || s.length > limits[key] || s.includes("\0")) return;
    value[key] = s.trim();
  }
  if (normalize(value.idea).length < 8 || lines(value.features).length > 8 || lines(value.rubric).length > 15)
    return;
  // Only deliberately supplied, short public search terms may leave HackTrack.
  if (value.keywords && !/^[\p{L}\p{N}]{2,18}(?: [\p{L}\p{N}]{2,18}){1,4}$/u.test(value.keywords)) return;
  return value;
}
const lines = (s: string) => [
  ...new Set(
    s
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];
const splitCriteria = (s: string) =>
  s
    .split(/;|\s+[•|]\s+|,(?!\d)|\s+and\s+(?=[A-Z])/)
    .map((x) => x.trim())
    .filter(Boolean);
export function extractRubric(text: string) {
  const result: string[] = [];
  let inSection = false;
  for (const raw of lines(text.slice(0, 50000))) {
    const line = raw
      .replace(/[*_#]/g, "")
      .replace(/^[-•\d.)\s]+(?=[A-Za-z])/, "")
      .trim();
    const heading = line.match(
      /^(?:(?:judging|scoring|evaluation|assessment|selection) (?:rubric|criteria|parameters|guidelines)|rubric|how (?:we judge|you(?:'ll| will) be judged)|(?:projects|submissions|entries) (?:will be|are) (?:scored|judged|evaluated) (?:based )?on)\s*[:–-]?\s*(.*)$/i,
    );
    if (heading) {
      if (
        /\b(?:tbd|to be (?:decided|announced)|will be (?:released|announced|shared|published)|coming soon|not available)\b/i.test(
          heading[1],
        )
      )
        break;
      inSection = true;
      if (heading[1]) result.push(...splitCriteria(heading[1]));
      continue;
    }
    if (!inSection) continue;
    if (
      line.length > 280 ||
      /^(?:sponsors?|prizes?|schedule|rules|timeline|eligibility|submissions?|dates|judges|tracks|contact|resources|faqs?|requirements|awards?|about|how to|registration|team size|deadlines?)\b/i.test(
        line,
      ) ||
      /https?:\/\//i.test(line)
    )
      break;
    if (/^(?:tbd|coming soon|to be announced|not available)[.!]?$/i.test(line)) break;
    if (line.length > 2) result.push(...splitCriteria(line));
    if (result.length >= 15) break;
  }
  return [...new Set(result.filter((x) => /\p{L}/u.test(x)))].slice(0, 15);
}
export async function rubricFor(event: Event, pasted: string) {
  const url = publicLink(event.url);
  if (pasted) return { origin: "pasted", rows: lines(pasted) };
  const saved = extractRubric(event.description || "");
  if (saved.length) return { origin: "saved", rows: saved, url };
  if (url) {
    const live = await readEvent(url).catch(() => null);
    if (live) {
      const rows = extractRubric(live.text);
      if (rows.length) return { origin: "organizer", rows, url };
    }
  }
  return { origin: "missing", rows: [], url };
}

// Signals are prompts for a judge-facing demo, not predictions of a score.
const signals: [RegExp, RegExp, string][] = [
  [
    /\b(?:sustainability|environment|climate|environmental)\b/i,
    /\b(?:emissions?|waste|carbon|recycl\w*|energy|water|pollution)\b/i,
    "Compare resource use for one task before and after the change. Include the unit and assumptions.",
  ],
  [
    /\b(?:innovation|originality|novelty|creativity|uniqueness|unique)\b/i,
    /\b(?:unlike|instead of|compared (?:with|to)|in contrast|first to|different from)\b/i,
    "Compare your flow with one existing alternative on the same input.",
  ],
  [
    /\b(?:impact|value|usefulness|problem|benefit|relevance)\b/i,
    /\d+\s*(?:%|hours?|mins?|minutes?|seconds?|users?|people|students?)|\b(?:reduces?|saves?|cuts?|improves?)\b/i,
    "Name the people affected and measure one outcome before and after.",
  ],
  [
    /\b(?:usability|ux|ui|design|accessibility|experience)\b/i,
    /\b(?:keyboard|screen reader|accessible|accessibility|usability|user test|voice control|contrast|one tap)\b/i,
    "Show a first-time user completing the main task, including an error or accessibility case.",
  ],
  [
    /\b(?:technical|implementation|execution|engineering|quality|architecture|complexity)\b/i,
    /\b(?:api|database|model|algorithm|backend|frontend|server|offline|encryption|pipeline|integration|prototype)\b/i,
    "Trace a real input through the implementation. Explain one trade-off and failure case.",
  ],
  [
    /\b(?:viability|business|market|scalability|feasibility)\b/i,
    /\b(?:cost|pilot|prototype|latency|pricing|budget|customers?|revenue|validated)\b/i,
    "Estimate one operating cost and test the riskiest dependency before expanding.",
  ],
  [
    /\b(?:demo|presentation|pitch)\b/i,
    /\b(?:demo|pitch|walkthrough|presentation|screencast)\b/i,
    "Rehearse one end-to-end example and keep a recording as backup.",
  ],
];
export function assess(criterion: string, idea: string) {
  const signal = signals.find(([pattern]) => pattern.test(criterion));
  const keywords = normalize(criterion)
    .split(" ")
    .filter(
      (t) =>
        t.length >= 3 &&
        !/^(?:the|with|must|use|using|your|and|for|project|solution|criteria|points|based|integration|include|that|from|should|team|build|app)$/.test(
          t,
        ) &&
        !/^(\d+)$/.test(t),
    );
  let evidence = "";
  for (const sentence of idea.split(/[\n.!?]+(?:\s+|$)/)) {
    const words = normalize(sentence).split(" ");
    const term = signal ? sentence.match(signal[1])?.[0] : keywords.find((k) => words.includes(k));
    if (!term) continue;
    const index = sentence.toLowerCase().indexOf(term.toLowerCase());
    if (
      index < 0 ||
      /\b(?:no|never|without|not|won't|cannot|doesn't|can't)\b[^,;]{0,40}$/i.test(
        sentence.slice(0, index).replaceAll("’", "'"),
      )
    )
      continue;
    const start = Math.max(0, index - 48);
    const end = index + term.length + 55;
    evidence = (start ? "…" : "") + sentence.slice(start, end).trim() + (end < sentence.length ? "…" : "");
    break;
  }
  return {
    criterion,
    evidence: evidence || null,
    action:
      signal?.[2] ||
      "Show where this appears in the working demo and check the exact wording with the organizer.",
  };
}

const risks: [RegExp, RegExp, string, number][] = [
  [
    /\b(?:train(?:ing)? (?:a |an |our |custom )*(?:model|llm|neural network)|fine tune|fine tuning)\b/,
    /\b(?:ml|python|pytorch|tensorflow|machine learning)\b/,
    "Custom model training",
    16,
  ],
  [
    /\b(?:chatbot|chat bot|llm|ai|gemini|openai|rag|gpt)\b/,
    /\b(?:ai|api|llm|python|ml|rag)\b/,
    "Model integration",
    5,
  ],
  [
    /\b(?:hardware|sensor|iot|arduino|robotics|esp32)\b/,
    /\b(?:iot|hardware|arduino|embedded|esp32)\b/,
    "Hardware setup",
    10,
  ],
  [
    /\b(?:real time|realtime|multiplayer|collaborative|websocket|live sync)\b/,
    /\b(?:websocket|realtime|firebase|supabase)\b/,
    "Live synchronization",
    6,
  ],
  [
    /\b(?:oauth|authentication|accounts|login|sign in)\b/,
    /\b(?:auth|oauth|supabase|firebase)\b/,
    "Sign-in and accounts",
    3,
  ],
  [
    /\b(?:blockchain|web3|smart contract|ethereum)\b/,
    /\b(?:solidity|ethereum|web3|blockchain)\b/,
    "Blockchain integration",
    8,
  ],
  [/\b(?:payments?|checkout|stripe)\b/, /\b(?:stripe|payments|backend)\b/, "Payment sandbox", 6],
  [/\b(?:maps?|geolocation|gps|navigation)\b/, /\b(?:maps|gps|gis|mapbox)\b/, "Location and maps", 4],
  [
    /\b(?:ocr|recognition|computer vision|transcription)\b/,
    /\b(?:ocr|vision|python|ml)\b/,
    "Media processing",
    6,
  ],
];
function estimate(scope: string, skills: string, base: number) {
  const work = risks
    .filter(([pattern]) => pattern.test(normalize(scope)))
    .map(([, skill, name, hours]) => ({ name, hours, gap: !skill.test(normalize(skills)) }));
  return { hours: work.reduce((n, w) => n + w.hours + (w.gap ? 2 : 0), base), work };
}

export function plan(input: Draft, event: Event, example?: string) {
  const { people, hours, skills, idea } = input;
  const total = people * hours;
  const budget = Math.floor(total * 0.75);
  const core = estimate(idea, skills, 4);
  const warnings: string[] = [];
  if (event.team_size_min && people < event.team_size_min)
    warnings.push("Below the saved team minimum of " + event.team_size_min + ". Check eligibility.");
  if (event.team_size_max && people > event.team_size_max)
    warnings.push("Above the saved team maximum of " + event.team_size_max + ". Check eligibility.");
  const features = lines(input.features).map((label) => ({ label, ...estimate(label, skills, 2) }));
  const full = features.reduce((sum, x) => sum + x.hours, core.hours);
  // Keep an entire feature or defer it. Never count a partial integration as shipped.
  let remaining = budget - core.hours;
  const extras = features.map((f) => {
    const keep = remaining >= f.hours;
    if (keep) remaining -= f.hours;
    return { ...f, keep };
  });
  const level = budget < core.hours ? "prototype" : budget < full ? "reduce" : "fits";
  const focus = idea.split(/[\n!?]|[.] (?=[A-Z])/)[0].slice(0, 180);
  const main = example || "Use one example input to demonstrate the main outcome of “" + focus + "”.";
  const mvp =
    level === "prototype"
      ? budget < 2
        ? "Sketch the input and expected result only. There is too little time for a working build."
        : "Make a clickable walkthrough with one saved example. Label every simulated step."
      : "Build a single working path first.";
  return { total, budget, reserve: total - budget, core, extras, full, level, main, mvp, warnings };
}

export async function checkIdea(input: Draft, event: Event) {
  const [source, publicData] = await Promise.all([
    rubricFor(event, input.rubric),
    comparePublic(input.idea, input.keywords),
  ]);
  const { rows, ...rubric } = source;
  const { examples, size, search, core, angle } = publicData;
  const criteria = rows.map((row) => assess(row, input.idea));
  const weight = (s: string) => Number(s.match(/(\d{1,3})\s*%/)?.[1] || 0);
  const gap = criteria
    .filter((c) => !c.evidence)
    .sort((a, b) => weight(b.criterion) - weight(a.criterion))[0];
  const differentiator =
    angle ||
    (examples.length
      ? "Compare your main action with " +
        examples[0].repo +
        " on the same sample. Show one step a user can skip and measure the time saved."
      : "Pick one underserved user for “" +
        input.idea.slice(0, 110) +
        "”. Show the same task with and without your prototype and count the steps saved.");
  return {
    rubric,
    criteria,
    examples,
    size,
    search,
    differentiator,
    experiment: gap
      ? "Address “" + gap.criterion + "” first. " + gap.action
      : "Run the comparison with one teammate who has not seen the demo. Record the result.",
    plan: plan(input, event, core),
  };
}

export function registerIdeaCheck(app: Express, db: SupabaseClient) {
  app.post("/api/hackathons/:id/idea-check", async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const input = draft(req.body);
    if (!input)
      return res
        .status(422)
        .json({
          error:
            "Describe the idea in at least 8 characters. Use up to 8 extras, 15 criteria and 2–5 plain words for optional search.",
        });
    const limit = await db.rpc("guardian_budget", {
      identity_hash: hash("idea-check:" + res.locals.workspaceUser.id),
      max_uses: 15,
    });
    if (limit.error) throw limit.error;
    if (!limit.data)
      return res.status(429).json({ error: "Check limit reached. Please try again in ten minutes." });
    const { data, error } = await db
      .from("hackathons")
      .select("url,description,team_size_min,team_size_max")
      .eq("id", req.params.id)
      .single();
    if (error) throw error;
    res.json(await checkIdea(input, data));
  });
}
