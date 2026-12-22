import type { Express } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { publicLink } from "./feeds";
import { extractRules, hash, type Rules } from "./guardian";
import { rulesVersion } from "./guardian-api";

type Member = { id: string; name: string; role: string | null };
type Finding = { title: string; state: string; message: string };
type Edit = { minutes: number; owner: string; blocker: string; optional: boolean };
type Settings = {
  deadline: string | null;
  base: string | null;
  buffer: number;
  emergency: boolean;
  edits: Record<string, Edit>;
  confirmed?: string;
};
type Snapshot = {
  revision: string | null;
  settings: Settings | null;
  date: string | null;
  stage: string;
  url: string | null;
  description: string | null;
  min?: number;
  max?: number;
  manual?: string;
  team: Member[];
  tasks: { id: string; title: string; priority: string; stage: string; owner: string | null }[];
  list: { id: string; title: string; done: boolean }[];
  ticks: string[];
  report: { version: string; checked: string; findings: Finding[] } | null;
};
type Job = {
  key: string;
  title: string;
  source: "Progress" | "Checklist" | "Guardian";
  detail: string;
  priority: string;
  assigned?: string | null;
  failure?: string;
  estimate: number;
};
const defaults: Settings = { deadline: null, base: null, buffer: 30, emergency: false, edits: {} };
const ranks: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

function work(s: Snapshot, rules: Rules, now: number) {
  const jobs: Job[] = [];
  const report = s.report;
  const matches = !!report && report.version === rulesVersion(rules);
  const fresh = matches && now - Date.parse(report!.checked) < 3600000;
  const failures = report?.findings.filter((f) => f.state === "blocker") || [];
  const reviews = matches ? report!.findings.filter((f) => f.state === "review") : [];
  const confirmed = fresh && s.settings?.confirmed === report?.checked;
  const doneRules = rules.items.filter((rule) => s.ticks.includes(rule.id)).length;
  for (const item of rules.items) {
    if (!s.ticks.includes(item.id) && !failures.some((f) => f.title === item.title))
      jobs.push({
        key: "rule:" + item.id,
        title: item.title,
        source: "Guardian",
        priority: "high",
        detail: item.evidence,
        estimate: 15,
      });
  }
  for (const f of failures) {
    const deploy = f.title === "Live deployment";
    jobs.push({
      key: "failure:" + hash(f.title),
      title: deploy ? "Restore the live deployment" : f.title,
      detail: deploy
        ? "Roll back to a working build or redeploy. Open the public URL signed out, then rerun Submission Guardian."
        : "Fix the issue and rerun Submission Guardian.",
      source: "Guardian",
      priority: "urgent",
      failure: f.message,
      estimate: deploy ? 45 : 20,
    });
  }
  if (!fresh || failures.length || (!confirmed && reviews.length)) {
    jobs.push({
      key: "verify",
      source: "Guardian",
      title: !report
        ? "Run Submission Guardian"
        : !fresh || failures.length
          ? "Recheck the submission"
          : "Confirm the manual checks",
      priority: "high",
      estimate: 10,
      detail:
        !matches && report
          ? "Requirements changed. Recheck the latest rules and links."
          : !fresh && report
            ? "Last report is over an hour old. Recheck the final links."
            : failures.length
              ? "Verify the fixes before uploading."
              : "Check the rules, required files and public links in Checklist.",
    });
  }
  for (const item of s.list) {
    if (!item.done)
      jobs.push({
        key: "check:" + item.id,
        title: item.title,
        source: "Checklist",
        detail: "Complete and tick this shared item.",
        priority: "high",
        estimate: 15,
      });
  }
  for (const task of s.tasks) {
    if (task.stage !== "submitted")
      jobs.push({
        key: "task:" + task.id,
        title: task.title,
        source: "Progress",
        detail: task.stage || "Unstarted",
        priority: task.priority || "medium",
        estimate: 30,
        assigned: task.owner,
      });
  }
  return {
    jobs,
    guardian: {
      checked: report?.checked || null,
      fresh,
      confirmed,
      reviews,
      done: doneRules,
      total: rules.items.length,
    },
  };
}

export function warPlan(s: Snapshot, rules: Rules, now = Date.now()) {
  const settings = s.settings || defaults;
  const changed = !!settings.deadline && settings.base !== s.date;
  const deadline = changed ? null : settings.deadline;
  const remaining = deadline ? Math.floor((Date.parse(deadline) - now) / 60000) : null;
  const capacity = remaining === null ? null : Math.max(0, remaining - settings.buffer);
  const { jobs, guardian } = work(s, rules, now);
  const team = [{ id: "lead", name: "Workspace owner", role: "Lead" }, ...s.team];
  const loads = new Map(team.map((m) => [m.id, 0]));
  const items = jobs.map((job) => {
    const edit = settings.edits[job.key];
    const owner = edit?.owner || "auto";
    const pinned = loads.has(owner) ? owner : job.assigned && loads.has(job.assigned) ? job.assigned : null;
    const blocker = edit?.blocker || "";
    const canCut = job.source === "Progress" && job.priority !== "urgent";
    const blocked = !!job.failure || !!blocker;
    const optional = !!(canCut && edit?.optional && !blocked);
    return {
      ...job,
      minutes: edit?.minutes || job.estimate,
      blocker,
      blocked,
      optional,
      canCut,
      pinned,
      owner: loads.has(owner) ? owner : "auto",
    };
  });
  // Allocate protected work before optional tasks. Reserve a final verification
  // window after all parallel work, separately from the actual upload buffer.
  const verify = items.find((i) => i.key === "verify");
  const window = capacity === null ? null : Math.max(0, capacity - (verify?.minutes || 0));
  const queue = items
    .filter((i) => i !== verify)
    .sort(
      (a, b) =>
        Number(a.optional) - Number(b.optional) ||
        Number(b.blocked) - Number(a.blocked) ||
        Number(!!b.pinned) - Number(!!a.pinned) ||
        (ranks[a.priority] ?? 2) - (ranks[b.priority] ?? 2) ||
        b.minutes - a.minutes,
    );
  function assign(job: (typeof items)[number]) {
    const preferred = /deploy|hosting|server/i.test(job.title)
      ? /devops|developer/i
      : /slides|pitch|demo video/i.test(job.title)
        ? /presenter|designer/i
        : null;
    const id =
      job.pinned ||
      team.reduce((best, candidate) => {
        const diff = loads.get(candidate.id)! - loads.get(best.id)!;
        return diff < 0 ||
          (diff === 0 && preferred?.test(candidate.role || "") && !preferred.test(best.role || ""))
          ? candidate
          : best;
      }).id;
    const start = job === verify ? Math.max(...loads.values()) : loads.get(id)!;
    const end = start + job.minutes;
    const cut = job.optional && (settings.emergency || (window !== null && end > window));
    if (!cut) loads.set(id, end);
    return {
      ...job,
      id,
      start,
      end,
      cut,
      late: !cut && capacity !== null && end > (job === verify ? capacity : window!),
    };
  }
  const scheduled = queue.map(assign);
  if (verify) scheduled.push(assign(verify));
  const workMinutes = Math.max(...loads.values());
  const blockers = items.filter((i) => i.blocked).length;
  const closed = [
    "submitted",
    "won",
    "lost",
    "completed",
    "finished",
    "closed",
    "archived",
    "withdrew",
    "result",
  ].includes(s.stage);
  const required = items.filter((i) => !i.optional).length;
  return {
    now,
    revision: s.revision,
    date: s.date,
    deadline,
    changed,
    buffer: settings.buffer,
    emergency: settings.emergency,
    team: team.map((m) => ({
      ...m,
      // Waiting for other owners before the final check is not work time.
      load: scheduled.reduce((minutes, job) => minutes + (job.id === m.id && !job.cut ? job.minutes : 0), 0),
    })),
    remaining,
    capacity,
    workMinutes,
    blockers,
    guardian,
    required,
    closed,
    stage: s.stage,
    tasks: { total: s.tasks.length, done: s.tasks.filter((t) => t.stage === "submitted").length },
    list: { total: s.list.length, done: s.list.filter((t) => t.done).length },
    items: scheduled,
  };
}

function update(
  s: Snapshot,
  plan: ReturnType<typeof warPlan>,
  body: Record<string, unknown>,
): Settings | undefined {
  const next = { ...(s.settings || defaults) };
  // Don't retain notes or assignments for deleted work. Keep the settings for completed tasks if reopened.
  const valid = new Set([
    ...s.tasks.map((t) => "task:" + t.id),
    ...s.list.map((t) => "check:" + t.id),
    ...plan.items.map((t) => t.key),
  ]);
  next.edits = Object.fromEntries(Object.entries(next.edits).filter(([key]) => valid.has(key)));
  if (body.action === "clock") {
    const deadline = body.deadline;
    if (
      typeof deadline !== "string" ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(deadline) ||
      !Number.isFinite(Date.parse(deadline)) ||
      new Date(deadline).toISOString() !== deadline ||
      typeof body.buffer !== "number" ||
      !Number.isInteger(body.buffer) ||
      body.buffer < 5 ||
      body.buffer > 120
    )
      return;
    return { ...next, deadline, base: s.date, buffer: body.buffer };
  }
  if (body.action === "mode" && typeof body.emergency === "boolean")
    return { ...next, emergency: body.emergency };
  if (
    body.action === "confirm" &&
    plan.guardian.fresh &&
    plan.guardian.reviews.length &&
    body.checked === plan.guardian.checked &&
    typeof body.confirmed === "boolean"
  )
    return { ...next, confirmed: body.confirmed ? plan.guardian.checked! : undefined };
  if (body.action === "item") {
    const item = plan.items.find((i) => i.key === body.key);
    const { owner, minutes, blocker, optional } = body;
    if (
      !item ||
      typeof owner !== "string" ||
      !(owner === "auto" || plan.team.some((m) => m.id === owner)) ||
      typeof minutes !== "number" ||
      !Number.isInteger(minutes) ||
      minutes < 1 ||
      minutes > 1440 ||
      typeof blocker !== "string" ||
      blocker.length > 240 ||
      blocker.includes("\0") ||
      typeof optional !== "boolean" ||
      (optional && (!item.canCut || blocker.trim()))
    )
      return;
    next.edits[item.key] = { owner, minutes, blocker: blocker.trim(), optional };
    return next;
  }
}

export async function readWarRoom(db: SupabaseClient, workspace: string, actor: string) {
  const { data, error } = await db.rpc("war_room_snapshot", { workspace, actor });
  if (error) throw error;
  if (!data) return;
  const s: Snapshot = data;
  const source = publicLink(s.url) || "";
  let rules: Rules | undefined;
  if (s.manual) rules = extractRules(s.manual, source, "manual");
  else if (source) {
    const cache = await db
      .from("guardian_rules")
      .select("rules")
      .eq("event_hash", hash(source))
      .maybeSingle();
    if (cache.error) throw cache.error;
    rules = cache.data?.rules;
  }
  rules ??= extractRules(
    s.description || "",
    source,
    s.description || s.min || s.max ? "saved" : "unavailable",
    s.min ?? undefined,
    s.max ?? undefined,
  );
  return { s, plan: warPlan(s, rules) };
}

export function registerWarRoom(app: Express, db: SupabaseClient) {
  const path = "/api/hackathons/:id/war-room";
  const read = (workspace: string, actor: string) => readWarRoom(db, workspace, actor);
  app.get(path, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const room = await read(req.params.id, res.locals.workspaceUser.id);
    if (!room) return res.status(404).json({ error: "Workspace not found" });
    res.json(room.plan);
  });
  app.post(path, async (req, res) => {
    const workspace = req.params.id,
      actor = res.locals.workspaceUser.id;
    const room = await read(workspace, actor);
    if (!room) return res.status(404).json({ error: "Workspace not found" });
    const stale = () =>
      res.status(409).json({ error: "The team changed this plan. Refresh and review the latest version." });
    if (req.body?.revision !== room.s.revision) return stale();
    const plan = update(room.s, room.plan, req.body);
    if (!plan)
      return res.status(422).json({
        error: "Check the deadline, owner and estimate. Required and blocked items must stay in the plan.",
      });
    const { data, error } = await db.rpc("save_war_room", {
      workspace,
      actor,
      expected: room.s.revision,
      plan,
    });
    if (error) throw error;
    if (!data) return stale();
    res.sendStatus(204);
  });
}
