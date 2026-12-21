import type { Express, RequestHandler } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { hash } from "./guardian";
import { prizeSource } from "./prize-rules";
import { buildReport, type Report } from "./prize-matcher";

const versionPattern = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
function reportView(report: Report, version: string) {
  const { prizes, ...source } = report.source;
  return {
    version,
    project: report.project,
    source,
    matches: report.matches.map(({ clauses, score, ...match }) => match),
  };
}

// Mounted only after guardWorkspace. All readers and writers must be current team members.
export function registerPrizes(app: Express, db: SupabaseClient) {
  const path = "/api/hackathons/:id/prizes";
  app.use(path, (_req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    next();
  });
  const budget: RequestHandler = async (req, res, next) => {
    const match = req.method === "POST" && !req.path.endsWith("/tasks");
    const { data, error } = await db.rpc("guardian_budget", {
      identity_hash: hash((match ? "prize-read:" : "prize-edit:") + res.locals.workspaceUser.id),
      max_uses: match ? 12 : 90,
    });
    if (error) throw error;
    if (!data) return res.status(429).json({ error: "Prize check limit reached. Try again in ten minutes." });
    next();
  };
  async function existing(id: string) {
    const { data, error } = await db
      .from("prize_reports")
      .select("report,version")
      .eq("hackathon_id", id)
      .maybeSingle();
    if (error) throw error;
    return data as { report: Report; version: string } | null;
  }
  const conflict = "The team report changed. Reload the latest results.";
  app.get(path, async (req, res) => {
    const saved = await existing(req.params.id);
    res.json(saved ? reportView(saved.report, saved.version) : null);
  });
  app.post(path, budget, async (req, res) => {
    const { idea, stack = "", evidence = "", manual = "", version } = req.body || {};
    if (
      typeof idea !== "string" ||
      !idea.trim() ||
      idea.length > 2000 ||
      typeof stack !== "string" ||
      stack.length > 500 ||
      typeof evidence !== "string" ||
      evidence.length > 4000 ||
      typeof manual !== "string" ||
      manual.length > 16000 ||
      [idea, stack, evidence, manual].some((s) => s.includes("\0"))
    )
      return res.status(422).json({ error: "Enter a project idea and keep the fields within their limits." });
    const id = String(req.params.id);
    const prev = await existing(id);
    if ((prev?.version || null) !== (version || null)) return res.status(409).json({ error: conflict });
    const { data: event, error } = await db
      .from("hackathons")
      .select("url,description")
      .eq("id", id)
      .single();
    if (error) throw error;
    const project = {
      idea: idea.trim(),
      stack: stack.trim(),
      evidence: evidence.trim(),
      manual: manual.trim(),
    };
    const source = await prizeSource(event, project.manual);
    if (!source.prizes.length)
      return res
        .status(422)
        .json({
          error: project.manual
            ? "No prize headings found. Start each award with ## followed by its title on a new line."
            : "No clear prize rules found on the event page. Paste the organizer’s prize details below to continue.",
        });
    const unchanged =
      prev &&
      Object.keys(project).every(
        (k) => project[k as keyof typeof project] === prev.report.project[k as keyof typeof project],
      ) &&
      prev.report.source.url === source.url &&
      prev.report.source.origin === source.origin;
    const answers: Report["answers"] = {};
    if (unchanged)
      for (const p of source.prizes)
        for (const c of p.clauses) {
          if (prev.report.answers[c.id]) answers[c.id] = prev.report.answers[c.id];
        }
    const report = buildReport(project, source, answers);
    const row = { hackathon_id: id, report, version: randomUUID(), updated_at: new Date().toISOString() };
    const query = prev
      ? db.from("prize_reports").update(row).eq("hackathon_id", id).eq("version", prev.version)
      : db.from("prize_reports").insert(row);
    const saved = await query.select("version").maybeSingle();
    if (saved.error?.code === "23505" || (!saved.error && !saved.data))
      return res.status(409).json({ error: conflict });
    if (saved.error) throw saved.error;
    res.json(reportView(report, row.version));
  });
  app.patch(path, budget, async (req, res) => {
    const { version, clause, answer } = req.body || {};
    if (!["met", "unknown", "blocked"].includes(answer) || typeof clause !== "string")
      return res.status(422).json({ error: "Choose a condition and its status." });
    const prev = await existing(String(req.params.id));
    if (!prev || prev.version !== version) return res.status(409).json({ error: conflict });
    const { source, project, answers } = prev.report;
    if (!source.prizes.some((p) => p.clauses.some((c) => c.id === clause)))
      return res.status(422).json({ error: "Invalid prize condition." });
    const report = buildReport(project, source, { ...answers, [clause]: answer });
    const next = randomUUID();
    const saved = await db
      .from("prize_reports")
      .update({ report, version: next, updated_at: new Date().toISOString() })
      .eq("hackathon_id", req.params.id)
      .eq("version", version)
      .select("version")
      .maybeSingle();
    if (saved.error) throw saved.error;
    if (!saved.data) return res.status(409).json({ error: conflict });
    res.json(reportView(report, next));
  });
  app.post(path + "/tasks", budget, async (req, res) => {
    const { version, prize } = req.body || {};
    if (
      typeof version !== "string" ||
      !versionPattern.test(version) ||
      typeof prize !== "string" ||
      !/^[a-f0-9]{24}$/.test(prize)
    )
      return res.status(422).json({ error: "Select a prize from the latest report." });
    const { data, error } = await db.rpc("add_prize_tasks", {
      workspace: req.params.id,
      expected: version,
      prize_id: prize,
    });
    if (error) throw error;
    if (data < 0) return res.status(409).json({ error: conflict });
    res.json({ added: data });
  });
}
