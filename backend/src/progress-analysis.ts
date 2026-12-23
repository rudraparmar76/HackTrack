import type Groq from "groq-sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { coachRules, unsafeOutput } from "./ai-policy";
import { digest, type CommitSubject } from "./providers";

type Task = { id: string; title: string; status: string; priority: string };
type Pick = { id: string; title: string; reason: string };
type Suggestion = Pick & { sha: string };
type Day = { date: string; count: number; summary: string; ai: boolean };
export type Analysis = {
  fingerprint: string;
  generated: string;
  ai: boolean;
  days: Day[];
  suggestions: Suggestion[];
  next: Pick[];
  excluded: number;
  moreTasks: boolean;
};
export type RepoLink = { name: string; analysis?: Analysis };
const object = (properties: Record<string, object>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const array = (properties: Record<string, object>) => ({ type: "array", items: object(properties) });
const num = { type: "integer" },
  str = { type: "string" };
const format = {
  type: "json_schema" as const,
  json_schema: {
    name: "progress",
    strict: true,
    schema: object({
      days: array({ date: str, summary: str }),
      suggestions: array({ task: num, commit: num, reason: str }),
      next: array({ task: num, reason: str }),
    }),
  },
};
const instructions =
  coachRules +
  "Read only these hackathon commit subjects and open tasks. Each task and commit has a zero-based index. For days, produce one concrete short sentence (max 200 characters) for each supplied UTC date with commits, describing what the subjects report. Never claim tests passed, deployment, submission or completion without evidence. Never invent details. For suggestions, identify at most 5 likely finished tasks, only when a specific commit clearly implements the whole task. Give its task and commit indexes and a brief reason under 140 characters. Skip partial, speculative, ambiguous, reverted and work-in-progress changes. For next, prioritize up to 3 other supplied open tasks and give a short practical next step under 140 characters each. If tasks are empty both task lists must be empty. Do not include IDs, commit hashes, author names, links or markup in prose.";

function filtered(raw: string) {
  const line = raw
    .split(/[\r\n]/, 1)[0]
    .normalize("NFKC")
    .replace(/[\p{Cf}\p{Cc}]/gu, " ")
    .trim();
  if (
    !line ||
    unsafeOutput(line) ||
    /[\w.+-]+@[\w.-]+|(?:secret|token|password|key|authorization)\s*[:=]|[A-Za-z0-9_+/=-]{32,}|(?:^|\s)@[a-z\d-]+|\b(?:merge pull request|co-authored-by)\b/i.test(
      line,
    )
  )
    return "";
  return line.slice(0, 160);
}
function prose(value: unknown) {
  return typeof value === "string" && value.length <= 260 && !/[\r\n]/.test(value) && filtered(value)
    ? value.trim()
    : "";
}
const partial =
  /\b(?:wip|todo|revert(?:ed)?|incomplete|partial(?:ly)?|draft|scaffold(?:ing)?|unfinished|start(?:ing|ed)?|broken|not yet|disabled|placeholder|in progress)\b/i;
function terms(text: string) {
  return (
    text
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu)
      ?.filter(
        (w) =>
          w.length >= 3 &&
          !/^(?:add|added|fix|fixed|implement|build|update|for|the|with|and|task|create|feat|from|this|new|work|feature|done|finish|complete)$/.test(
            w,
          ),
      ) || []
  );
}
export function supports(title: string, subject: string) {
  if (partial.test(subject)) return false;
  const words = terms(subject);
  return terms(title).some((w) => words.includes(w));
}

export async function analyzeProgress(
  db: SupabaseClient,
  client: Groq | null,
  actor: string,
  workspace: string,
  commits: CommitSubject[],
  counts: number[],
  previous?: Analysis,
  now = new Date(),
): Promise<Analysis> {
  const generated = now.toISOString();
  const days: Day[] = counts.map((count, i) => ({
    date: new Date(now.getTime() - (6 - i) * 86400000).toISOString().slice(0, 10),
    count,
    ai: false,
    summary: count
      ? count + (count === 1 ? " commit" : " commits") + " recorded on the default branch."
      : "No commits recorded.",
  }));
  const safe = commits.map((c) => ({ ...c, subject: filtered(c.subject) })).filter((c) => c.subject);
  const base: Analysis = {
    days,
    generated,
    ai: false,
    excluded: commits.length - safe.length,
    moreTasks: false,
    fingerprint: "",
    suggestions: [],
    next: [],
  };
  try {
    const { data, error } = await db
      .from("tasks")
      .select("id,title,status,priority")
      .eq("hackathon_id", workspace);
    if (error || !data) throw Error();
    const rank = ["urgent", "high", "medium", "low"];
    const open = (data as Task[])
      .filter((t) => t.status !== "submitted")
      .sort((a, b) => rank.indexOf(a.priority) - rank.indexOf(b.priority) || a.id.localeCompare(b.id));
    const tasks = open.filter((t) => filtered(t.title)).slice(0, 40);
    base.moreTasks = tasks.length < open.length;
    const fingerprint = digest(JSON.stringify([generated.slice(0, 10), counts, safe, tasks]));
    base.fingerprint = fingerprint;
    if (
      previous?.fingerprint === fingerprint &&
      (previous.ai || now.getTime() - Date.parse(previous.generated) < 3600000)
    )
      return previous;
    if (!safe.length || !client) return base;
    const budget = await db.rpc("guardian_budget", {
      identity_hash: digest("ai-progress:" + actor),
      max_uses: 6,
    });
    if (budget.error || !budget.data) return base;
    const input = {
      commits: safe.map(({ subject, date }, index) => ({ index, date, subject })),
      tasks: tasks.map(({ title, status, priority }, index) => ({
        index,
        title: filtered(title),
        status,
        priority,
      })),
    };
    const result = await client.chat.completions.create(
      {
        model: "openai/gpt-oss-20b",
        reasoning_effort: "low",
        max_completion_tokens: 3200,
        response_format: format,
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: JSON.stringify(input) },
        ],
      },
      { timeout: 25000, maxRetries: 0 },
    );
    const choice = result.choices[0];
    if (choice?.finish_reason !== "stop" || !choice.message.content) return base;
    const out = JSON.parse(choice.message.content);
    if (
      !Array.isArray(out?.days) ||
      !Array.isArray(out.suggestions) ||
      !Array.isArray(out.next) ||
      unsafeOutput(out)
    )
      return base;
    const reports = days.map((d) => {
      const summary = prose(out.days.find((line: { date: string }) => line?.date === d.date)?.summary);
      return summary && safe.some((c) => c.date === d.date) ? { ...d, summary, ai: true } : d;
    });
    if (!reports.some((d) => d.ai)) return base;
    const used = new Set<string>();
    function pick(row: { task: number; reason: string }) {
      const task = tasks[row?.task],
        reason = prose(row?.reason);
      if (!Number.isInteger(row?.task) || !task || !reason || used.has(task.id)) return;
      return { id: task.id, title: task.title, reason };
    }
    const suggestions: Suggestion[] = [],
      next: Pick[] = [];
    for (const row of out.suggestions) {
      const match = pick(row),
        c = safe[row?.commit];
      if (
        match &&
        Number.isInteger(row.commit) &&
        c &&
        supports(match.title, c.subject) &&
        suggestions.length < 5
      ) {
        used.add(match.id);
        suggestions.push({ ...match, sha: c.sha });
      }
    }
    for (const row of out.next) {
      const match = pick(row);
      if (match && next.length < 3) {
        used.add(match.id);
        next.push(match);
      }
    }
    return { ...base, days: reports, ai: true, suggestions, next };
  } catch {
    // A provider failure must never prevent commit tracking or discard a valid identical report.
    return base;
  }
}
