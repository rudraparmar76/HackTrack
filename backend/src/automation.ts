import { coachRules, inScope, parsePlan, planFormat, redirectAnswer } from "./ai-policy";
import type { Express } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import type Groq from "groq-sdk";
import { hash } from "./guardian";
import { readWarRoom, type warPlan } from "./war-room";

export function readiness(plan: ReturnType<typeof warPlan>) {
  const { closed, stage, blockers, required, guardian, tasks, list, date } = plan;
  const first = plan.items.find((i) => i.blocked) || plan.items.find((i) => !i.optional);
  const next = closed
    ? stage === "withdrew"
      ? "Review your notes."
      : "Review your Passport draft."
    : stage === "interested"
      ? "Confirm registration with the organizer."
      : first?.title ||
        (!guardian.fresh ? "Run Submission Guardian." : "Verify the final upload on the organizer site.");
  const route = closed
    ? stage === "withdrew"
      ? "notes"
      : "passport"
    : stage === "interested"
      ? "overview"
      : first?.source === "Progress"
        ? "progress"
        : "checklist";
  return {
    stage,
    closed,
    blockers,
    required,
    checked: guardian.checked,
    fresh: guardian.fresh,
    tasks,
    list,
    date,
    next,
    route,
  };
}

type Alert = {
  id: string;
  user_id: string;
  hackathon_id: string | null;
  automation_kind?: string;
  readiness_at?: string;
  message: string;
};
export async function prepareAlert(db: SupabaseClient, alert: Alert) {
  if (!alert.hackathon_id) return;
  if (alert.automation_kind === "submission" && !alert.readiness_at) {
    const room = await readWarRoom(db, alert.hackathon_id, alert.user_id);
    if (!room || room.plan.closed) return;
    const r = readiness(room.plan);
    const message =
      alert.message +
      " " +
      r.blockers +
      " blockers · " +
      r.required +
      " required steps left. " +
      (r.fresh ? "Review the latest Guardian report." : "Run Submission Guardian before uploading.");
    // Freeze the first due snapshot so a retry has the same email body and key.
    const write = await db
      .from("reminders")
      .update({ message, readiness_at: new Date().toISOString() })
      .eq("id", alert.id)
      .eq("sent", false)
      .is("readiness_at", null);
    if (write.error) throw write.error;
  }
  const { data, error } = await db
    .from("reminders")
    .select("message")
    .eq("id", alert.id)
    .eq("sent", false)
    .maybeSingle();
  if (error) throw error;
  return data?.message as string | undefined;
}

export function registerAutomation(app: Express, db: SupabaseClient, client: Groq | null) {
  const path = "/api/hackathons/:id/automation";
  app.post(path, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const workspace = req.params.id,
      actor = res.locals.workspaceUser.id;
    const { operation, channel, question } = req.body || {};
    if (!["check", "settings", "ask"].includes(operation))
      return res.status(422).json({ error: "Unknown automation." });
    if (operation === "settings" && !["both", "off", "in-app"].includes(channel))
      return res.status(422).json({ error: "Choose a reminder channel." });
    try {
      if (operation === "ask") {
        if (typeof question !== "string" || !question.trim() || question.length > 700)
          return res.status(422).json({ error: "Ask a question in 700 characters or fewer." });
        if (!inScope(question)) return res.json(redirectAnswer);
        const budget = await db.rpc("guardian_budget", {
          identity_hash: hash("copilot:" + actor),
          max_uses: 8,
        });
        if (budget.error) throw budget.error;
        if (!budget.data)
          return res.status(429).json({ error: "Copilot limit reached. Try again in ten minutes." });
      }
      const room = await readWarRoom(db, workspace, actor);
      if (!room) return res.status(404).json({ error: "Workspace not found." });
      const report = readiness(room.plan);
      if (operation === "ask") {
        // No notes, repository contents, links, team names, or task titles leave the workspace.
        const { stage, blockers, required, fresh, tasks, list, date } = report;
        const context = { stage, blockers, required, fresh, tasks, list, submissionDate: date };
        const fallback =
          report.next +
          " " +
          required +
          " required steps remain with " +
          blockers +
          " blockers. " +
          (fresh
            ? "Check your latest report in Checklist."
            : "Run Submission Guardian for current link checks.");
        if (client)
          try {
            const answer = await client.chat.completions.create(
              {
                model: "openai/gpt-oss-20b",
                reasoning_effort: "low",
                max_completion_tokens: 1400,
                response_format: planFormat,
                messages: [
                  {
                    role: "system",
                    content:
                      coachRules +
                      "If the question is unrelated or mixes topics, return relevant=false and empty fields. Otherwise return relevant=true, a one-sentence summary and 1 to 4 short actionable steps, without numbering. You are HackTrack's read-only hackathon coach. Give practical advice in under 120 words using the supplied status and counts. Tools are Overview, Idea check, Prizes, Checklist with Submission Guardian, Progress, War Room, Pitch practice and Passport. Never claim to execute actions, certify readiness, make up dates or invent event facts. Fresh means a recent Guardian check, not a successful submission. No links or Markdown.",
                  },
                  { role: "user", content: JSON.stringify({ context, question }) },
                ],
              },
              { timeout: 12000, maxRetries: 0 },
            );
            const choice = answer.choices[0];
            if (choice?.finish_reason === "stop" && choice.message.content?.trim()) {
              const plan = parsePlan(choice.message.content);
              if (plan) return res.json(plan);
            }
          } catch {
            /* Show the verified local report on quota or provider failure. */
          }
        return res.json({ answer: fallback, ai: false });
      }
      const alerts = await db.rpc("event_alerts", {
        workspace,
        actor,
        preference: operation === "settings" ? channel : null,
      });
      if (alerts.error) throw alerts.error;
      if (!alerts.data && operation === "settings")
        return res.status(403).json({ error: "Only the event owner can change alerts." });
      return res.json({ report, alerts: alerts.data });
    } catch {
      return res.status(503).json({ error: "Could not update automation. Try again." });
    }
  });
}
