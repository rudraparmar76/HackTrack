import type { Express } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";
import { safeLink, InvalidSubmission, extractRules } from "./guardian";
import { plan } from "./idea-check";
import { buildReport } from "./prize-matcher";
import { parsePrizeText } from "./prize-rules";

function suggestStack(text: string) {
  const stack = [/\b(android|ios|mobile)\b/i.test(text) ? "React Native" : "Next.js"];
  if (/\b(python|ml|model|classifier|prediction)\b/i.test(text)) stack.push("Python", "FastAPI");
  if (/\b(map|maps|routes?|geolocation)\b/i.test(text)) stack.push("OpenStreetMap");
  if (/\b(users?|accounts?|database|profile|team|save|history|sync|chat)\b/i.test(text))
    stack.push("Supabase");
  return stack.join(", ");
}

function parse(raw: Record<string, unknown>) {
  function field(key: string, max: number, min = 0) {
    const value = raw?.[key] ?? "";
    if (typeof value !== "string" || value.trim().length < min || value.length > max || value.includes("\0"))
      throw new InvalidSubmission("Check the " + key + " field (" + min + "–" + max + " characters).");
    return value.trim();
  }
  function count(key: string, max: number) {
    const n = raw?.[key];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > max)
      throw new InvalidSubmission("Enter a whole number from 1 to " + max + " for " + key + ".");
    return n;
  }
  const title = field("title", 100, 1),
    problem = field("problem", 550),
    solution = field("solution", 900, 8);
  const features = field("features", 800)
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (features.length > 8 || features.some((s) => s.length > 180))
    throw new InvalidSubmission("Add up to eight features, one per line, up to 180 characters each.");
  const stack = field("stack", 400);
  return {
    title,
    problem,
    solution,
    features: features.join("\n"),
    stack: stack || suggestStack([title, solution, ...features].join(" ")),
    suggested: !stack,
    hours: count("hours", 168),
    people: count("people", 30),
    repository: safeLink(field("repository", 1024)),
    deployment: safeLink(field("deployment", 1024)),
    video: safeLink(field("video", 1024), true),
  };
}

function prepare(brief: ReturnType<typeof parse>, event: Parameters<typeof plan>[1]) {
  const { title, problem, solution, stack, hours, people, features } = brief;
  const idea = [title, problem, solution].filter(Boolean).join("\n");
  const { mvp, level, budget, reserve, extras, warnings } = plan(
    { idea, skills: stack, features, hours, people, rubric: "", keywords: "" },
    event,
  );
  const text = (event.description || "").slice(0, 50000);
  const { matches } = buildReport(
    { idea, stack, manual: "", evidence: "" },
    { origin: "saved", checked: new Date().toISOString(), url: "", prizes: parsePrizeText(text) },
  );
  const rules = extractRules(text, "", "saved", event.team_size_min, event.team_size_max);
  const tasks = [
    "Choose a real example to demonstrate " + title,
    level === "prototype"
      ? "Sketch the main interaction for " + title
      : "Build the core flow for " + title + " with " + stack.slice(0, 80),
    ...extras.filter((x) => x.keep).map((x) => "Build and test " + x.label),
    "Rehearse the " + title + " demo from start to finish",
  ];
  const checks = [
    ...rules.items.map(({ title, evidence }) =>
      title === "Organizer requirement" ? evidence : title + " · " + evidence,
    ),
    ...(brief.repository ? ["Check repository access and setup instructions"] : []),
    ...(brief.deployment ? ["Open the live demo in a signed-out browser"] : []),
    ...(brief.video ? ["Verify video playback and duration"] : []),
    "Confirm required files, team details and deadline on the organizer site",
    "Submit on the organizer site and save confirmation",
  ];
  const pitch = [
    problem,
    "Our project is " + title + ".",
    solution,
    extras.find((x) => x.keep)
      ? "[Demonstrate " + extras.find((x) => x.keep)!.label + " with a real example.]"
      : "[Show the main workflow with one example.]",
    !brief.suggested && "[Explain how " + stack + " supports the demo.]",
    "[Explain what changed for the user and what you measured.]",
  ]
    .filter(Boolean)
    .join("\n\n");
  return {
    brief,
    idea,
    pitch,
    mvp,
    budget,
    reserve,
    warnings,
    deferred: extras.filter((x) => !x.keep).map((x) => x.label),
    tasks: [...new Set(tasks)],
    checks: [...new Set(checks)],
    matches: matches
      .filter((x) => x.score > 0 && x.status !== "incompatible")
      .slice(0, 3)
      .map(({ title, reasons }) => ({ title, reasons })),
  };
}

export function registerProjectBrief(app: Express, db: SupabaseClient) {
  app.post("/api/hackathons/:id/brief", async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    try {
      const { operation, revision = null } = req.body ?? {};
      if (
        !["read", "save", "apply", "clear"].includes(operation) ||
        (revision !== null &&
          (typeof revision !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(revision)))
      )
        throw new InvalidSubmission("Invalid project request.");
      const workspace = req.params.id;
      let payload: unknown = {};
      if (operation === "save") {
        const brief = parse(req.body.brief);
        const { data, error } = await db
          .from("hackathons")
          .select("url,description,team_size_min,team_size_max")
          .eq("id", workspace)
          .single();
        if (error || !data) throw new Error();
        payload = prepare(brief, data);
      }
      if (operation === "apply") {
        const { tasks, checks } = req.body;
        if (
          ![tasks, checks].every(
            (list) =>
              Array.isArray(list) &&
              list.length <= 32 &&
              list.every((s) => typeof s === "string" && s.length <= 500),
          )
        )
          throw new InvalidSubmission("Select suggestions from the saved project.");
        payload = { tasks, checks };
      }
      const { data, error } = await db.rpc("project_brief_action", {
        workspace,
        actor: res.locals.workspaceUser.id,
        operation,
        expected: revision,
        payload,
      });
      if (error) throw error;
      if (!data) return res.status(404).json({ error: "Workspace not found." });
      if (data.conflict)
        return res
          .status(409)
          .json({ error: "A teammate changed this project. Reload and review their changes." });
      return res.json(data);
    } catch (e) {
      if (e instanceof InvalidSubmission) return res.status(422).json({ error: e.message });
      return res.status(503).json({ error: "Could not access the shared project. Try again." });
    }
  });
}
