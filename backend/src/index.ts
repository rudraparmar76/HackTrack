import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import crypto from "crypto";
import Groq from "groq-sdk";
import { directListings, publicLink } from "./feeds";
import { canonicalEvent, enrichListings, providerDetails } from "./overviews";
import { indexedListings } from "./search";
import { generateIdeas } from "./ideas";
import { registerGuardian } from "./guardian-api";
import { registerEventChanges } from "./event-changes";
import { registerPrizes } from "./prize-api";
import { registerProjectBrief } from "./project-brief";
import { registerConnections } from "./connections";
import { registerAutomation, prepareAlert } from "./automation";
import { compatibility, registerCompatibility } from "./compatibility";
import { registerPassport, listedPassports } from "./passport";
import { registerIntelligence } from "./intelligence";
import { registerPitch } from "./pitch";
import { registerWarRoom } from "./war-room";
import { registerIdeaCheck } from "./idea-check";
import { registerRadar } from "./radar-api";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const resendFrom = process.env.RESEND_FROM_EMAIL || "HackTrack <info@hack-track.tech>";
const groq = process.env.GROQ_API_KEY ? new Groq({ apiKey: process.env.GROQ_API_KEY }) : null;

const allowedOrigins = new Set([
  ...(process.env.VERCEL_ENV === "production" ? [] : ["http://localhost:3000"]),
  "https://hack-track.tech", "https://www.hack-track.tech",
  ...(process.env.FRONTEND_URL || "").split(",").map(url => url.trim()),
]);

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser requests (no Origin header).
    if (!origin) return callback(null, true);

    if (allowedOrigins.has(origin)) {
      return callback(null, true);
    }

    return callback(null, false);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

// Supabase admin client
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function isCronAuthorized(req: express.Request): boolean {
  const configuredSecret = process.env.CRON_SECRET;
  if (!configuredSecret) {
    return false;
  }

  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7);
    if (token === configuredSecret) return true;
  }

  const secretHeader = req.headers["x-cron-secret"];
  if (typeof secretHeader === "string" && secretHeader === configuredSecret) {
    return true;
  }

  return false;
}

function formatDeadline(value: string | null | undefined): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function daysUntil(value: string | null | undefined): number | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const now = new Date();
  const deadlineDay = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const todayDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.floor((deadlineDay - todayDay) / 86400000);
}

function isHackathonParticipated(status: string | null | undefined, won: boolean | null | undefined): boolean {
  const normalizedStatus = (status || "").trim().toLowerCase();
  return Boolean(won) || ["submitted", "won", "completed", "finished", "closed", "archived", "lost", "withdrew"].includes(normalizedStatus);
}

function toIsoDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function derivePublicHackathonStatus(
  rawStatus: string | null | undefined,
  registrationDeadline: string | null | undefined,
  endDate: string | null | undefined
): "open" | "closed" {
  const todayIsoDate = new Date().toISOString().slice(0, 10);
  const registrationIsoDate = toIsoDate(registrationDeadline);
  const endIsoDate = toIsoDate(endDate);
  const normalizedStatus = (rawStatus || "").trim().toLowerCase();

  if (["closed", "ended", "archived"].includes(normalizedStatus)) {
    return "closed";
  }

  if (registrationIsoDate && registrationIsoDate < todayIsoDate) {
    return "closed";
  }

  if (endIsoDate && endIsoDate < todayIsoDate) {
    return "closed";
  }

  return "open";
}

const DEFAULT_CHECKLIST_ITEMS = [
  "Read all problem statements",
  "Form team & assign roles",
  "Finalise project idea",
  "Set up GitHub repository",
  "Build working prototype",
  "Record a demo within the organizer’s time limit",
  "Write project README",
  "Deploy project (Vercel/Railway/etc)",
  "Submit project link on platform",
  "Complete the organizer’s submission form",
];

async function insertDefaultChecklist(hackathonId: string) {
  const rows = DEFAULT_CHECKLIST_ITEMS.map((label, idx) => ({
    hackathon_id: hackathonId,
    label,
    checked: false,
    order_index: idx,
  }));
  const { data } = await supabase.from("checklist_items").insert(rows).select("*");
  return data || [];
}

async function getUserEmail(userId: string): Promise<string | null> {
  const { data, error } = await supabase.auth.admin.getUserById(userId);
  if (error) throw error;
  if (!data?.user?.email) return null;
  return data.user.email;
}

type ReminderRow = {
  automation_kind?: string;
  readiness_at?: string;
  id: string;
  user_id: string;
  hackathon_id: string | null;
  message: string;
  remind_at: string;
  type: string;
  hackathons?: { name: string | null }[] | { name: string | null } | null;
};

type HackathonDeadlineRow = {
  id: string;
  user_id: string;
  name: string;
  registration_deadline: string | null;
  submission_deadline: string | null;
  status?: string | null;
  won?: boolean | null;
};

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendEmail(to: string, subject: string, html: string, key: string) {
  if (!resend) throw new Error("Configure RESEND_API_KEY to send email");
  const deliveryKey = crypto.createHash("sha256").update(key + "/" + to.toLowerCase()).digest("hex");
  const { data: previous, error: readError } = await supabase.from("email_deliveries")
    .select("delivery_key").eq("delivery_key", deliveryKey).maybeSingle();
  if (readError) throw readError;
  if (previous) return false;
  const { data, error } = await resend.emails.send({ from: resendFrom, to, subject, html }, { idempotencyKey: deliveryKey });
  if (error || !data?.id) throw new Error(error?.message || "Email provider did not accept the message");
  const { error: writeError } = await supabase.from("email_deliveries")
    .upsert({ delivery_key: deliveryKey }, { onConflict: "delivery_key", ignoreDuplicates: true });
  if (writeError) throw writeError;
  return true;
}

async function teammateEmails(ids: string[]) {
  const grouped = new Map<string, string[]>();
  for (let i = 0; i < ids.length; i += 50) {
    const batch = ids.slice(i, i + 50);
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase.from("team_members").select("id, hackathon_id, email")
        .in("hackathon_id", batch).not("member_user_id", "is", null).not("email", "is", null).order("id").range(offset, offset + 499);
      if (error) throw error;
      for (const row of data || []) {
        if (!row.email) continue;
        const list = grouped.get(row.hackathon_id) || [];
        list.push(row.email.toLowerCase());
        grouped.set(row.hackathon_id, list);
      }
      if (!data || data.length < 500) break;
    }
  }
  return grouped;
}

async function sendDueReminderEmails() {
  const { data, error } = await supabase.from("reminders")
    .select("id,user_id,hackathon_id,message,remind_at,type,automation_kind,readiness_at,hackathons(name)")
    .eq("sent", false).lte("remind_at", new Date().toISOString()).order("remind_at").limit(200);
  if (error) throw error;
  const reminders = (data || []) as ReminderRow[];
  let completed = 0, failed = 0;
  for (const reminder of reminders) {
    try {
      if(reminder.automation_kind){
        const current = await prepareAlert(supabase, reminder);
        if(!current) continue;
        reminder.message = current;
      }
      if (reminder.type !== "in-app") {
        const owner = await getUserEmail(reminder.user_id);
        if (!owner) throw new Error("Missing reminder recipient");
        const joined = reminder.hackathons;
        const name = (Array.isArray(joined) ? joined[0] : joined)?.name || "Your hackathon";
        await sendEmail(owner, `Reminder: ${name}`, `<h2>${escapeHtml(name)}</h2><p>${escapeHtml(reminder.message)}</p>`, `reminder/${reminder.id}`);
      }
      const { error } = await supabase.rpc("complete_due_reminder", { reminder_id: reminder.id });
      if (error) throw error;
      completed++;
    } catch (error) {
      console.error("Reminder dispatch failed", reminder.id);
      failed++;
    }
  }
  return { completed, failed };
}

async function sendDeadlines(mode: "digest" | "today") {
  if (!resend) throw new Error("RESEND_API_KEY missing");
  const today = new Date().toISOString().slice(0, 10);
  const recipients = new Map<string, HackathonDeadlineRow[]>();
  const owners = new Map<string, string | null>();
  for (let offset = 0; ; offset += 500) {
    const operator = mode === "today" ? "eq" : "gte";
    // Use a day range for alerts so both DATE and TIMESTAMPTZ columns work.
    const tomorrow = new Date(Date.parse(today) + 86400000).toISOString().slice(0, 10);
    const dateFilter = (field: string) => operator === "eq"
      ? `and(${field}.gte.${today},${field}.lt.${tomorrow})` : `${field}.gte.${today}`;
    const { data, error } = await supabase.from("hackathons")
      .select("id,user_id,name,registration_deadline,submission_deadline,status,won")
      .or([dateFilter("registration_deadline"), dateFilter("submission_deadline")].join(","))
      .order("id").range(offset, offset + 499);
    if (error) throw error;
    const rows = (data || []).filter(row => !isHackathonParticipated(row.status, row.won));
    const teams = await teammateEmails(rows.map(row => row.id));
    for (const row of rows) {
      if (!owners.has(row.user_id)) owners.set(row.user_id, await getUserEmail(row.user_id));
      const owner = owners.get(row.user_id);
      const emails = new Set(teams.get(row.id) || []);
      if (owner) emails.add(owner.toLowerCase());
      for (const email of emails) {
        const list = recipients.get(email) || [];
        list.push(row);
        recipients.set(email, list);
      }
    }
    if (!data || data.length < 500) break;
  }

  let sent = 0, failed = 0;
  const subject = mode === "digest" ? "HackTrack Daily Deadlines Digest" : "HackTrack deadlines today";
  for (const [email, rows] of recipients) {
    const deadlines = rows.flatMap(row => [
      { label: "Registration", date: row.status && row.status !== "interested" ? null : row.registration_deadline, name: row.name },
      { label: "Submission", date: row.submission_deadline, name: row.name },
    ]).filter(item => item.date && (mode === "today" ? item.date.slice(0, 10) === today : item.date.slice(0, 10) >= today))
      .sort((a, b) => a.date!.localeCompare(b.date!) || a.name.localeCompare(b.name));
    if (!deadlines.length) continue;
    const items = deadlines.map(d => `<li><strong>${escapeHtml(d.name)}</strong> — ${d.label}, ${formatDeadline(d.date)}</li>`).join("");
    try {
      if (await sendEmail(email, subject, `<h2>${subject}</h2><ul>${items}</ul>`, `${mode}/${today}`)) sent++;
    } catch (error) {
      console.error("Deadline delivery failed", mode);
      failed++;
    }
  }
  return { sent, failed, recipients: recipients.size };
}

app.use((_req, res, next) => {
  res.set({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    "Referrer-Policy": "no-referrer",
  });
  next();
});
app.use(cors(corsOptions));

app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// ============ SCRAPER PROXY ============
function scraperHeaders() {
  const secret = process.env.SCRAPER_SECRET;
  if (!secret) throw new Error("SCRAPER_SECRET is required");
  return {
    "Content-Type": "application/json", "X-Scraper-Secret": secret,
    ...(process.env.SCRAPER_HOST_TOKEN ? { Authorization: `Bearer ${process.env.SCRAPER_HOST_TOKEN}` } : {}),
  };
}

async function withinBudget(account: string, operation: "import" | "invite") {
  const { data, error } = await supabase.rpc("consume_request_budget", { account, operation });
  if (error) throw error;
  return data === true;
}

async function directoryEvent(link: string) {
  const { data, error } = await supabase.from("public_hackathons")
    .select("name,platform,banner_url,description,start_date,end_date,registration_deadline,submission_deadline,prize_pool")
    .eq("is_public", true).eq("status", "open").eq("source_url", link).maybeSingle();
  if (error) throw error;
  return data;
}

app.post("/api/scrape", async (req, res) => {
  try {
    const user = await getUserFromToken(req.headers.authorization);
    if (!user) return res.status(401).json({ error: "Sign in to import a hackathon." });
    const { url } = req.body;
    if (typeof url !== "string" || !url || url.length > 2048) return res.status(400).json({ error: "Enter an event URL" });
    if (!await withinBudget(user.id, "import")) return res.status(429).json({ error: "Import limit reached. Try again in ten minutes." });

    const raw = url.trim();
    const link = canonicalEvent(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
    if (!link) return res.status(422).json({ error: "Enter a public HTTPS event URL." });
    const host = new URL(link).hostname;
    const devfolio = /^https:\/\/[a-z0-9-]+\.devfolio\.co\/$/.test(link);
    const devpost = /^https:\/\/[a-z0-9-]+\.devpost\.com\/$/.test(link);
    const unstop = host === "unstop.com";
    const browserSource = /(^|\.)(devfolio\.co|devpost\.com|unstop\.com|dorahacks\.io)$/.test(host);

    // Organizer links are directory lookups only. New imports are limited to
    // recognized provider event routes, never a general URL fetch.
    if (!browserSource || devpost) {
      const saved = await directoryEvent(link);
      const canReadPage = devpost || ["internshala.com", "hack2skill.com", "ethglobal.com"].includes(host);
      if (saved?.description && (saved.description.length > 60 || !canReadPage)) {
        return res.json({ ...saved, scrape_success: true });
      }
      const details = await providerDetails(link).catch(() => undefined);
      const related = details?.platform === "MLH" && details.source_url
        ? await directoryEvent(details.source_url) : null;
      const event = related || saved;
      if (event || details?.name) {
        const description = (event?.description?.length || 0) > (details?.description?.length || 0)
          ? event?.description : details?.description;
        return res.json({ ...details, ...event, description, scrape_success: true });
      }
      if (!browserSource) return res.status(422).json({ error: "No matching event found. Paste an event page from a supported platform or enter details below." });
    }

    const scraperUrl = process.env.SCRAPER_URL || "http://127.0.0.1:8000";
    const canUseDirectory = devfolio || devpost || unstop || host.endsWith("dorahacks.io");
    let response: Response | undefined;
    let data: { scrape_success?: boolean; description?: string } | undefined;
    try {
      response = await fetch(`${scraperUrl}/scrape`, {
        method: "POST",
        redirect: "error",
        headers: scraperHeaders(),
        body: JSON.stringify({ url: link }),
        signal: AbortSignal.timeout(canUseDirectory ? 28000 : 55000),
      });
      data = await response.json() as typeof data;
    } catch (error) {
      if (!canUseDirectory) throw error;
    }
    if (canUseDirectory && (!response?.ok || !data?.scrape_success || !data.description?.trim())) {
      const event = await directoryEvent(link);
      if (event?.description) return res.json({ ...event, scrape_success: true });
      if (unstop) {
        const details = await providerDetails(link).catch(() => undefined);
        if (details?.name && details.description) return res.json({ ...details, scrape_success: true });
      }
    }
    if (response?.status === 422) {
      return res.status(422).json({ error: "Paste a supported HTTPS hackathon page or enter the details below." });
    }
    if (response?.ok && data) return res.json(data);
    res.status(502).json({ error: "Import unavailable. You can enter the details manually." });
  } catch (error: any) {
    console.error("Scraper error:", error.message);
    res.status(503).json({
      scrape_success: false,
      name: "",
      platform: "",
      error: "Scraper service unavailable. Please enter details manually.",
    });
  }
});

// ============ STATS ============
app.get("/api/stats", async (req, res) => {
  const user = await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data: ownedData, error } = await supabase
    .from("hackathons")
    .select("id, status, won, registration_deadline, submission_deadline")
    .eq("user_id", user.id);

  if (error) throw error;

  const owned = ownedData || [];
  const ownedIds = new Set(owned.map((h: any) => h.id));

  let shared: any[] = [];
  {
    const { data: memberships } = await supabase
      .from("team_members")
      .select("hackathon_id")
      .eq("member_user_id", user.id);

    const sharedIds = (memberships || [])
      .map((r: any) => r.hackathon_id)
      .filter((id: string) => id && !ownedIds.has(id));

    const uniqueSharedIds = [...new Set(sharedIds)] as string[];

    if (uniqueSharedIds.length > 0) {
      const { data: sharedData } = await supabase
        .from("hackathons")
        .select("id, status, won, registration_deadline, submission_deadline")
        .in("id", uniqueSharedIds);
      shared = sharedData || [];
    }
  }

  const hackathons = [...owned, ...shared];
  const isParticipatedItem = (h: { status: string; won: boolean }) => isHackathonParticipated(h.status, h.won);

  const wins = hackathons.filter(h => h.won === true || h.status === "won").length;
  const active = hackathons.filter((h) => !isParticipatedItem(h)).length;
  const participated = hackathons.filter(isParticipatedItem).length;

  res.json({ wins, active, participated, total: hackathons.length });
});

// ============ HACKATHONS ============
// Middleware to extract user from auth header
async function getUserFromToken(authHeader: string | undefined) {
  if (!authHeader?.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7);
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return null;
  return user;
}

// The service-role client bypasses RLS. Authorize the parent workspace before any child query.
async function workspaceRole(id: string, user: { id: string }) {
  const { data: hack, error } = await supabase.from("hackathons").select("user_id").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!hack) return null;
  if (hack.user_id === user.id) return "owner";
  const { data, error: memberError } = await supabase.from("team_members").select("id")
    .eq("hackathon_id", id).eq("member_user_id", user.id).limit(1);
  if (memberError) throw memberError;
  return data?.length ? "member" : null;
}

const guardWorkspace: express.RequestHandler = async (req, res, next) => {
  try {
    const user = await getUserFromToken(req.headers.authorization);
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    let id = req.params.id || req.body?.hackathon_id;
    const base = req.baseUrl.toLowerCase();
    const action = req.path.toLowerCase().replace(/\/+$/, "");
    const childTable = base.startsWith("/api/tasks/") ? "tasks"
      : base.startsWith("/api/checklist/") ? "checklist_items" : null;
    if (childTable) {
      const { data, error } = await supabase.from(childTable).select("hackathon_id").eq("id", req.params.id).maybeSingle();
      if (error) throw error;
      id = data?.hackathon_id;
    }
    const role = id && await workspaceRole(id, user);
    if (!role) return res.status(404).json({ error: "Workspace not found" });
    if (role !== "owner" && ((req.method === "POST" && ["/team", "/invites"].includes(action))
      || (action === "" && (req.method === "DELETE" || req.body?.is_public !== undefined)))) {
      return res.status(403).json({ error: "Only the owner can change workspace access" });
    }
    res.locals.workspaceUser = user;
    next();
  } catch (error) { next(error); }
};

app.use("/api/hackathons/:id", guardWorkspace);
registerGuardian(app, supabase);
registerEventChanges(app, supabase, isCronAuthorized);
registerPrizes(app, supabase);
registerProjectBrief(app, supabase);
registerAutomation(app, supabase, groq);
registerConnections(app,supabase,getUserFromToken,workspaceRole,isCronAuthorized,groq);
registerIdeaCheck(app, supabase);
registerPitch(app, supabase, groq);
registerWarRoom(app, supabase);
registerIntelligence(app, supabase);
registerPassport(app, supabase);
registerCompatibility(app, supabase);
registerRadar(app, supabase, getUserFromToken, isCronAuthorized);
app.use("/api/tasks/:id", guardWorkspace);
app.use("/api/checklist/:id", guardWorkspace);
app.post("/api/reminders", (req, res, next) => req.body?.hackathon_id ? guardWorkspace(req, res, next) : next());

const hackathonFields = ["name", "url", "platform", "banner_url", "description", "start_date", "end_date",
  "registration_deadline", "submission_deadline", "result_date", "prize_pool", "team_size_min", "team_size_max",
  "status", "won", "placement", "is_public", "tags"];
const taskFields = ["title", "description", "status", "priority", "due_date", "assignee_id", "position"];
function fields(body: Record<string, unknown>, allowed: string[]) {
  return Object.fromEntries(allowed.filter(key => Object.hasOwn(body, key)).map(key => [key, body[key]]));
}

app.get("/api/hackathons", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  // Fetch hackathons owned by the user
  const { data: ownedData, error: ownedError } = await supabase
    .from("hackathons")
    .select("*, team_members(id, name), problem_statements(*)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (ownedError) throw ownedError;

  const owned = ownedData || [];
  const ownedIds = new Set(owned.map((h: any) => h.id));

  // Also fetch hackathons where the user is a team member
  let shared: any[] = [];
  {
    const { data: memberships } = await supabase
      .from("team_members")
      .select("hackathon_id")
      .eq("member_user_id", user.id);

    const sharedIds = (memberships || [])
      .map((r: any) => r.hackathon_id)
      .filter((id: string) => id && !ownedIds.has(id));

    const uniqueSharedIds = [...new Set(sharedIds)] as string[];

    if (uniqueSharedIds.length > 0) {
      const { data: sharedData } = await supabase
        .from("hackathons")
        .select("*, team_members(id, name), problem_statements(*)")
        .in("id", uniqueSharedIds)
        .order("created_at", { ascending: false });
      shared = sharedData || [];
    }
  }

  res.json([...owned, ...shared]);
});

app.post("/api/hackathons", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase
    .from("hackathons")
    .insert({ ...fields(req.body, hackathonFields), user_id: user.id })
    .select()
    .single();

  if (error) throw error;

  // Auto-insert default checklist items for new hackathon
  if (data?.id) {
    await insertDefaultChecklist(data.id);
  }

  res.json(data);
});

app.get("/api/hackathons/:id", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase
    .from("hackathons")
    .select("*, team_members(*), problem_statements(*), tasks(*), notes(*)")
    .eq("id", req.params.id)
    .single();

  if (error || !data) return res.status(404).json({ error: "Not found" });

  res.json(data);
});

app.put("/api/hackathons/:id", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase
    .from("hackathons")
    .update(fields(req.body, hackathonFields))
    .eq("id", req.params.id)
    .select()
    .single();

  if (error) throw error;
  res.json(data);
});

app.delete("/api/hackathons/:id", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { error } = await supabase
    .from("hackathons")
    .delete()
    .eq("id", req.params.id)
    .eq("user_id", user.id);

  if (error) throw error;
  res.json({ success: true });
});

// ============ TASKS ============
app.get("/api/hackathons/:id/tasks", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .eq("hackathon_id", req.params.id)
    .order("position");

  if (error) throw error;
  res.json(data);
});

app.post("/api/hackathons/:id/tasks", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase
    .from("tasks")
    .insert({ ...fields(req.body, taskFields), hackathon_id: req.params.id })
    .select()
    .single();

  if (error) throw error;
  res.json(data);
});

app.put("/api/tasks/:id", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase
    .from("tasks")
    .update(fields(req.body, taskFields))
    .eq("id", req.params.id)
    .select()
    .single();

  if (error) throw error;
  res.json(data);
});

// ============ TEAM ============
app.get("/api/hackathons/:id/team", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase
    .from("team_members")
    .select("*")
    .eq("hackathon_id", req.params.id);

  if (error) throw error;
  res.json(data);
});

app.post("/api/hackathons/:id/team", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  if (req.body?.email) return res.status(400).json({ error: "Use an invitation to add a teammate by email." });
  const { data, error } = await supabase
    .from("team_members")
    .insert({ ...fields(req.body, ["name", "role"]), hackathon_id: req.params.id })
    .select()
    .single();

  if (error) throw error;
  res.json(data);
});

const previewInvite: express.RequestHandler = async (req, res) => {
  const user = await getUserFromToken(req.headers.authorization);
  if (!user?.email_confirmed_at || !user.email) return res.status(401).json({ error: "Sign in with your verified email." });
  const token = req.params.token || req.body?.token;
  if (typeof token !== "string" || !token || token.length > 128) return res.status(400).json({ error: "Invalid invitation." });
  const { data, error } = await supabase.from("team_invites")
    .select("role, expires_at, hackathons(name)")
    .eq("token", token).eq("email", user.email.toLowerCase()).eq("status", "pending")
    .gt("expires_at", new Date().toISOString()).maybeSingle();
  if (error) throw error;
  if (!data) return res.status(404).json({ error: "This invitation is unavailable for your account." });
  const event = Array.isArray(data.hackathons) ? data.hackathons[0] : data.hackathons;
  res.json({ role: data.role, expires_at: data.expires_at, status: "pending", hackathon_name: event?.name || "Hackathon" });
};

app.get("/api/team-invites/:token", previewInvite);
app.post("/api/team-invites/preview", previewInvite);

app.post("/api/hackathons/:id/invites", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const hackathonId = req.params.id;
  const postId = req.body?.post_id;
  let emailRaw = String(req.body?.email || "").trim().toLowerCase();
  const role = String(req.body?.role || "Member").trim() || "Member";
  let name = req.body?.name ? String(req.body.name).trim() : null;

  if (!user.email_confirmed_at) return res.status(403).json({ error: "Verify your email to invite teammates." });
  if (postId !== undefined) {
    if (typeof postId !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(postId) || emailRaw || name) {
      return res.status(400).json({ error: "Select a teammate post without entering an address or name." });
    }
    const { data: post, error } = await supabase.rpc("teammate_posts", {
      workspace: hackathonId, viewer: user.id, target_post: postId,
    }).maybeSingle<{ card: { invite_status: string; display_name: string }; recipient: string | null }>();
    if (error) throw error;
    if (!post) return res.status(404).json({ error: "This post is no longer available for this event." });
    if (post.card.invite_status === "pending") return res.json({ status: "pending", already_invited: true });
    if (post.card.invite_status !== "available" || !post.recipient) {
      return res.status(409).json({ error: "This teammate cannot be invited. Refresh the posts and try again." });
    }
    if (req.body?.from_match === true) {
      const current = await compatibility(supabase, hackathonId, user.id);
      if (!current?.matches.some(m => m.id === postId)) {
        return res.status(409).json({ error: "This match is no longer available. Refresh your recommendations." });
      }
    }
    emailRaw = post.recipient.trim().toLowerCase();
    name = post.card.display_name;
  }
  if (role.length > 80 || (name && name.length > 120)) return res.status(400).json({ error: "Shorten the name or role." });
  if (emailRaw.length > 254 || !isValidEmail(emailRaw)) {
    return res.status(400).json({ error: "Valid email is required" });
  }

  // Prevent owner from inviting themselves
  const ownerEmail = (user.email || "").toLowerCase();
  if (emailRaw === ownerEmail) {
    return res.status(400).json({ error: "You cannot invite yourself to your own team" });
  }

  const { data: hackathon, error: hackathonError } = await supabase
    .from("hackathons")
    .select("id, name, user_id")
    .eq("id", hackathonId)
    .eq("user_id", user.id)
    .single();

  if (hackathonError || !hackathon) {
    return res.status(404).json({ error: "Hackathon not found" });
  }

  const { data: existingMember, error: memberError } = await supabase
    .from("team_members")
    .select("id")
    .eq("hackathon_id", hackathonId)
    .eq("email", emailRaw)
    .maybeSingle();

  if (memberError) throw memberError;
  if (existingMember) {
    return res.status(409).json({ error: "This email is already a team member" });
  }

  if (!resend) return res.status(503).json({ error: "Invitation email is unavailable" });
  if (!await withinBudget(user.id, "invite")) return res.status(429).json({ error: "Invitation limit reached. Try again in an hour." });
  const { data: previous, error: lookupError } = await supabase.from("team_invites")
    .select("*").eq("hackathon_id", hackathonId).eq("email", emailRaw).eq("status", "pending").maybeSingle();
  if (lookupError) throw lookupError;
  let data = previous;
  if (data && data.expires_at && new Date(data.expires_at).getTime() <= Date.now()) {
    const { error } = await supabase.from("team_invites").update({ status: "expired" }).eq("id", data.id).eq("status", "pending");
    if (error) throw error;
    data = null;
  }
  if (!data) {
    const result = await supabase.from("team_invites").insert({
      hackathon_id: hackathonId, email: emailRaw, name, role, invited_by: user.id, via_post: postId !== undefined,
      token: crypto.randomBytes(24).toString("hex"), status: "pending",
      expires_at: new Date(Date.now() + 7 * 86400000).toISOString(),
    }).select().single();
    if (result.error?.code === "23505") return res.status(409).json({ error: "An invitation is already in progress." });
    if (result.error) throw result.error;
    data = result.data;
  }
  {
    const token = encodeURIComponent(data.token);
    const frontendUrl = process.env.FRONTEND_URL || "https://www.hack-track.tech";
    const inviteUrl = `${frontendUrl}/invite/accept?token=${token}`;
    const safeHackathonName = escapeHtml(hackathon.name || "Hackathon");
    const safeInviterName = escapeHtml((user.user_metadata?.full_name as string) || (user.user_metadata?.name as string) || user.email || "Your teammate");

    try {
      await sendEmail(emailRaw, `You're invited to join ${hackathon.name}`, `
          <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111;">
            <h2 style="margin-bottom: 8px;">HackTrack Team Invite</h2>
            <p style="margin: 0 0 8px 0;"><strong>${safeInviterName}</strong> invited you to join <strong>${safeHackathonName}</strong>.</p>
            <p style="margin: 0 0 14px 0;">Role: <strong>${escapeHtml(data.role || "Member")}</strong></p>
            <a href="${inviteUrl}" style="display: inline-block; padding: 10px 14px; background: #7b2fff; color: #fff; text-decoration: none; border-radius: 8px; font-weight: 600;">Accept Invite</a>
            <p style="margin-top: 12px; color: #555; font-size: 12px;">This invite expires in 7 days.</p>
          </div>
        `, `invite/${data.id}`);
    } catch (emailError) {
      console.error("Team invite email failed");
      return res.status(502).json({ error: "Invitation created, but email delivery failed" });
    }
  }

  res.json({ id: data.id, status: data.status, expires_at: data.expires_at });
});

app.post("/api/team-invites/accept", async (req, res) => {
  const user = await getUserFromToken(req.headers.authorization);
  if (!user?.email_confirmed_at) return res.status(401).json({ error: "Sign in with your verified email." });
  const token = req.body?.token;
  if (typeof token !== "string" || !token || token.length > 128) return res.status(400).json({ error: "Invalid invitation." });
  const { data, error } = await supabase.rpc("accept_team_invite", { invitation: token, account: user.id });
  if (error) throw error;
  if (!data) return res.status(404).json({ error: "This invitation is unavailable for your account." });
  res.json({ success: true, hackathon_id: data });
});

// ============ REMINDERS ============
app.get("/api/reminders", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase
    .from("reminders")
    .select("*, hackathons(name)")
    .eq("user_id", user.id)
    .order("remind_at");

  if (error) throw error;
  res.json(data);
});

app.post("/api/reminders", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase
    .from("reminders")
    .insert({ ...fields(req.body, ["message", "type", "remind_at", "hackathon_id"]), user_id: user.id })
    .select()
    .single();

  if (error) throw error;
  res.json(data);
});

app.delete("/api/reminders/:id", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { error } = await supabase
    .from("reminders")
    .delete()
    .eq("id", req.params.id)
    .eq("user_id", user.id);

  if (error) throw error;
  res.json({ success: true });
});

// ============ NOTIFICATIONS ============
app.get("/api/notifications", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  res.json(data);
});

app.patch("/api/notifications/read-all", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { error } = await supabase
    .from("notifications")
    .update({ read: true })
    .eq("user_id", user.id)
    .eq("read", false);

  if (error) throw error;
  res.json({ success: true });
});

// ============ SUBMISSION CHECKLIST ============
app.get("/api/hackathons/:id/checklist", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase
    .from("checklist_items")
    .select("*")
    .eq("hackathon_id", req.params.id)
    .order("order_index", { ascending: true });

  if (error) throw error;
  
  // If no items exist, this might be an older tracked hackathon. Auto-populate!
  if (!data || data.length === 0) {
    const insertedItems = await insertDefaultChecklist(req.params.id);
    return res.json(insertedItems.length > 0 ? insertedItems : []);
  }

  // Keep legacy task IDs, custom tasks, ordering and completion history intact.
  res.json(data.map(item => item.label === "Record demo video (max 3 min)"
    ? { ...item, label: "Record a demo within the organizer’s time limit" } : item));
});

app.post("/api/hackathons/:id/checklist", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const label = String(req.body?.label || "").trim();
  if (!label) return res.status(400).json({ error: "Label is required" });

  // Get highest order_index for this hackathon
  const { data: existing } = await supabase
    .from("checklist_items")
    .select("order_index")
    .eq("hackathon_id", req.params.id)
    .order("order_index", { ascending: false })
    .limit(1);

  const nextIndex = (existing && existing.length > 0 ? existing[0].order_index : -1) + 1;

  const { data, error } = await supabase
    .from("checklist_items")
    .insert({
      hackathon_id: req.params.id,
      label,
      checked: false,
      order_index: nextIndex,
    })
    .select()
    .single();

  if (error) throw error;
  res.json(data);
});

app.patch("/api/checklist/:itemId", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const updates: Record<string, any> = {};
  if (typeof req.body.checked === "boolean") updates.checked = req.body.checked;
  if (typeof req.body.label === "string") updates.label = req.body.label.trim();

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "Nothing to update" });
  }

  const { data, error } = await supabase
    .from("checklist_items")
    .update(updates)
    .eq("id", req.params.itemId)
    .select()
    .single();

  if (error) throw error;
  res.json(data);
});

app.delete("/api/checklist/:itemId", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { error } = await supabase
    .from("checklist_items")
    .delete()
    .eq("id", req.params.itemId);

  if (error) throw error;
  res.json({ success: true });
});

// Reorder checklist items (batch update order_index)
app.patch("/api/hackathons/:id/checklist/reorder", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const items: { id: string; order_index: number }[] = req.body?.items;
  if (!Array.isArray(items) || !items.length || items.length > 100 || items.some(item =>
    typeof item?.id !== "string" || !Number.isSafeInteger(item.order_index) || item.order_index < 0)) {
    return res.status(400).json({ error: "Provide up to 100 checklist items with valid positions" });
  }

  const updates = items.map((item) =>
    supabase
      .from("checklist_items")
      .update({ order_index: item.order_index })
      .eq("id", item.id)
      .eq("hackathon_id", req.params.id)
  );

  const results = await Promise.all(updates);
  if (results.some(result => result.error)) return res.status(500).json({ error: "Could not reorder checklist" });
  res.json({ success: true });
});

// ============ LOOKING FOR TEAM (LFT) ============
app.get("/api/hackathons/:id/lft", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase.rpc("teammate_posts", { workspace: req.params.id, viewer: user.id });
  if (error) throw error;
  const cards = (data || []).map(({ card }: {card: Record<string, unknown>}) => card);
  // Private settings belong only on the viewer's post in this workspace.
  if (cards.some((card: {is_own?: boolean}) => card.is_own)) {
    const match = await compatibility(supabase, req.params.id, user.id);
    for (const card of cards) {
      if (card.is_own && card.id === match?.post) card.matching = match;
    }
  }
  res.json(cards);
});

app.post("/api/hackathons/:id/lft", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const skills = Array.isArray(req.body.skills) ? req.body.skills.map((s: any) => String(s).trim()).filter(Boolean) : [];
  const lookingFor = Array.isArray(req.body.looking_for) ? req.body.looking_for.map((s: any) => String(s).trim()).filter(Boolean) : [];
  const message = String(req.body.message || "").trim().slice(0, 300);
  const discordHandle = req.body.discord_handle ? String(req.body.discord_handle).trim() : null;
  const twitterHandle = req.body.twitter_handle ? String(req.body.twitter_handle).trim() : null;

  if (skills.length === 0) return res.status(400).json({ error: "At least one skill is required" });
  if (lookingFor.length === 0) return res.status(400).json({ error: "At least one role needed is required" });
  if (!message) return res.status(400).json({ error: "Message is required" });

  const { data, error } = await supabase
    .from("lft_posts")
    .upsert(
      {
        hackathon_id: req.params.id,
        user_id: user.id,
        skills,
        looking_for: lookingFor,
        message,
        discord_handle: discordHandle,
        twitter_handle: twitterHandle,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "hackathon_id,user_id" }
    )
    .select()
    .single();

  if (error) throw error;
  res.json(data);
});

app.delete("/api/lft/:postId", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase
    .from("lft_posts")
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq("id", req.params.postId)
    .eq("user_id", user.id)
    .select()
    .single();

  if (error) throw error;
  if (!data) return res.status(404).json({ error: "Post not found" });
  res.json({ success: true });
});

app.get("/api/lft/mine", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase
    .from("lft_posts")
    .select("*, hackathons(name)")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  res.json(data || []);
});

// ============ AI IDEA GENERATOR ============
app.post("/api/hackathons/:id/generate-ideas", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  if (!groq) return res.status(503).json({ error: "Idea generation is not configured. Contact the workspace administrator." });

  const hackathonId = req.params.id;

  try {
    // Verify hackathon access
    const { data: hackathon, error: hackError } = await supabase
      .from("hackathons")
      .select("id, name, prize_pool, user_id")
      .eq("id", hackathonId)
      .single();

    if (hackError || !hackathon) return res.status(404).json({ error: "Hackathon not found" });

    // Rate limit: max 3 generations per user per hackathon
    const { count, error: countError } = await supabase
      .from("hackathon_ideas")
      .select("id", { count: "exact", head: true })
      .eq("hackathon_id", hackathonId)
      .eq("user_id", user.id);

    if (countError) throw countError;
    if ((count || 0) >= 3) {
      return res.status(429).json({ error: "Generation limit reached (3/3). You've used all your idea generations for this hackathon." });
    }

    const { data: problems, error: problemError } = await supabase
      .from("problem_statements")
      .select("title, track")
      .eq("hackathon_id", hackathonId)
      .limit(16);

    if (problemError) throw problemError;
    if (!problems?.length) {
      return res.status(400).json({ error: "Add problem statements first to get targeted ideas" });
    }

    const result = await generateIdeas(groq, hackathon, problems);
    if (result.error) return res.status(result.status).json({ error: result.error });
    const { ideas } = result;

    // Save to database
    const { data: saved, error: saveError } = await supabase
      .from("hackathon_ideas")
      .insert({
        hackathon_id: hackathonId,
        user_id: user.id,
        ideas: ideas,
      })
      .select()
      .single();

    if (saveError) {
      console.error("Failed to save ideas:", saveError.code);
      return res.status(500).json({ error: "Could not save ideas" });
    }

    res.json({ ideas, model: result.model, id: saved.id, generation: (count || 0) + 1 });
  } catch (error: any) {
    console.error("Generate ideas error:");
    res.status(500).json({ error: "Failed to generate ideas" });
  }
});

app.get("/api/hackathons/:id/ideas", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase
    .from("hackathon_ideas")
    .select("*")
    .eq("hackathon_id", req.params.id)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  res.json(data || []);
});

// ============ PUBLIC HACKATHON DISCOVERY ============
app.get("/api/public/hackathons", async (req, res) => {
  try {
    res.setHeader("Cache-Control", "no-store, max-age=0");

    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 20));
    const offset = (page - 1) * limit;

    const platform = (req.query.platform as string)?.trim();
    const status = (req.query.status as string)?.trim() || "open";
    const liveOnly = ((req.query.liveOnly as string)?.trim().toLowerCase() || "true") !== "false";
    const search = (req.query.search as string)?.trim();
    const sort = (req.query.sort as string)?.trim() || "newest";
    const todayIsoDate = new Date().toISOString().slice(0, 10);

    let query = supabase
      .from(platform ? "public_hackathons" : "discovery_directory")
      .select("id, name, platform, banner_url, description, start_date, end_date, registration_deadline, submission_deadline, prize_pool, tags, source_url, status", { count: "exact" })
      .eq("is_public", true);

    if (status) query = query.eq("status", status);
    if (platform) query = query.ilike("platform", platform);
    for (const term of (search || "").match(/[\p{L}\p{N}-]+/gu)?.slice(0, 8) || []) {
      query = query.or(`name.ilike.%${term}%,description.ilike.%${term}%`);
    }
    if (liveOnly) {
      // Keep live discovery resilient when platforms don't expose registration deadlines.
      // Include events with a future registration deadline, or no registration deadline
      // but a future end date, or unknown dates that are still marked open.
      query = query.or(
        `registration_deadline.gte.${todayIsoDate},and(registration_deadline.is.null,end_date.gte.${todayIsoDate}),and(registration_deadline.is.null,end_date.is.null)`
      );
    }

    // Sorting
    switch (sort) {
      case "deadline":
        query = query.order("registration_deadline", { ascending: true, nullsFirst: false });
        break;
      case "prize":
        query = query.order("prize_pool", { ascending: false, nullsFirst: false });
        break;
      case "newest":
      default:
        query = query.order("scraped_at", { ascending: false });
        break;
    }

    query = query.order("id").range(offset, offset + limit - 1);

    const { data, error, count } = await query;
    if (error) throw error;

    const seenUrls = new Set();
    const deduped = (data || []).filter((h: any) => {
      if (!h.source_url || seenUrls.has(h.source_url)) return false;
      seenUrls.add(h.source_url);
      return true;
    });

    res.json({
      hackathons: deduped,
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit),
      },
    });
  } catch (err: any) {
    console.error("Public hackathons error:");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Cron: Scrape hackathons from all platforms and upsert into public_hackathons
app.all("/api/cron/scrape-hackathons", async (req, res) => {
  if (!isCronAuthorized(req)) return res.status(401).json({ error: "Unauthorized cron request" });

  try {
    const scraperUrl = process.env.SCRAPER_URL;
    if (!scraperUrl) return res.status(500).json({ error: "SCRAPER_URL not configured" });

    const response = await fetch(`${scraperUrl}/crawl/all`, {
      method: "POST",
      redirect: "error",
      headers: scraperHeaders(),
      signal: AbortSignal.timeout(120000), // 2 min timeout for crawling
    });

    if (!response.ok) throw new Error("Discovery scraper unavailable");
    const crawlData: any = await response.json();
    const hackathons = crawlData.hackathons;
    if (!Array.isArray(hackathons) || !hackathons.length) throw new Error("No listings returned");
    const output = await persistListings(hackathons, crawlData.complete_platforms || [], crawlData.by_platform || {});
    res.status(output.ok ? 200 : 503).json({ job: "scrape-hackathons", ...output });
  } catch (error: any) {
    console.error("Cron scrape-hackathons failed");
    res.status(500).json({ ok: false, job: "scrape-hackathons", error: "Unknown error" });
  }
});

// Direct and optional indexed jobs run separately. A search failure never
// prevents trusted feeds from refreshing or triggers stale-listing cleanup.
for (const source of ["direct", "firecrawl", "tinyfish"] as const) {
  const job = "discover-" + source;
  app.post("/api/cron/" + job, async (req, res) => {
    if (!isCronAuthorized(req)) return res.status(401).json({ error: "Unauthorized cron request" });
    try {
      const manual = source === "tinyfish" && req.get("X-HackTrack-Manual") === "true";
      const result = source === "direct" ? await directListings() : await indexedListings(source, supabase, new Date(), manual);
      const { listings, ...report } = result;
      const failures = "failures" in result ? result.failures.length : result.failed;
      const byPlatform: Record<string, number> = {};
      for (const h of listings) byPlatform[h.platform] = (byPlatform[h.platform] || 0) + 1;
      const output = await persistListings(listings, [], byPlatform);
      const ok = output.ok && !failures;
      return res.status(ok ? 200 : 503).json({ job, ...output, ok, report });
    } catch {
      return res.status(503).json({ job, ok: false, error: "Discovery unavailable" });
    }
  });
}

async function persistListings(hackathons: any[], completePlatforms: string[], byPlatform: Record<string, number>) {
  const staleDaysRaw = parseInt(process.env.PUBLIC_HACKATHON_STALE_DAYS || "3", 10);
  const staleDays = Number.isFinite(staleDaysRaw) && staleDaysRaw > 0 ? staleDaysRaw : 3;
  const staleBeforeIso = new Date(Date.now() - staleDays * 24 * 60 * 60 * 1000).toISOString();

  let upserted = 0;
  let failed = 0;
  let cleanupCandidates = 0;
  let cleanupClosed = 0;
  let cleanupStatus: "completed" | "skipped" | "failed" = "completed";
  let cleanupReason = "";
  const refreshedSources = new Set<string>();
  const refreshedPlatforms = new Set<string>();

  const rows = new Map<string, Record<string, any>>();
  const platforms = [...new Set(hackathons.map(h => h.platform).filter(Boolean))];
  if (platforms.length) {
    const { data, error } = await supabase.from("public_hackathons")
      .select("source_url,description").in("platform", platforms).eq("status", "open").eq("is_public", true);
    if (error) throw error;
    await enrichListings(hackathons, new Map((data || []).map(h => [h.source_url, h.description || ""])));
  }
  for (const h of hackathons) {
    const registrationDeadline = h.registration_deadline || null;
    const endDate = h.end_date || null;

    if (!h.name || !h.source_url || !h.platform) { failed++; continue; }

    const row: Record<string, any> = {
      name: h.name,
      platform: h.platform || null,
      banner_url: h.banner_url || null,
      description: h.description || null,
      start_date: h.start_date || null,
      end_date: endDate,
      registration_deadline: registrationDeadline,
      submission_deadline: h.submission_deadline || null,
      prize_pool: h.prize_pool || null,
      tags: [...new Set(h.tags || [])].filter(Boolean),
      source_url: h.source_url,
      status: derivePublicHackathonStatus(h.status, registrationDeadline, endDate),
      is_public: true,
      scraped_at: new Date().toISOString(),
    };

    rows.set(h.source_url, row);
  }
  const events = [...rows.values()];
  for (let i = 0; i < events.length; i += 100) {
    const batch = events.slice(i, i + 100);
    const { error } = await supabase.from("public_hackathons").upsert(batch, { onConflict: "source_url" });
    if (error) {
      failed += batch.length;
      console.error("Discovery write failed", error.code);
      continue;
    }
    for (const row of batch) {
      refreshedSources.add(row.source_url);
      if (completePlatforms.includes(row.platform)) refreshedPlatforms.add(row.platform);
    }
    upserted += batch.length;
  }

  // Close stale rows that are still marked open but were not seen in recent successful crawls.
  if (failed || refreshedSources.size === 0 || refreshedPlatforms.size === 0) {
    cleanupStatus = "skipped";
    cleanupReason = "incomplete-refresh";
  } else {
    const { data: staleOpenRows, error: staleFetchError } = await supabase
      .from("public_hackathons")
      .select("id, source_url")
      .eq("is_public", true)
      .eq("status", "open")
      .in("platform", [...refreshedPlatforms])
      .lt("scraped_at", staleBeforeIso)
      .limit(5000);

    if (staleFetchError) {
      cleanupStatus = "failed";
      cleanupReason = staleFetchError.message;
      console.error("Cleanup fetch failed:", staleFetchError.message);
    } else {
      const staleIds = (staleOpenRows || [])
        .filter((row: any) => row.source_url && !refreshedSources.has(row.source_url))
        .map((row: any) => row.id as string);

      cleanupCandidates = staleIds.length;

      if (staleIds.length > 0) {
        const { error: closeError } = await supabase
          .from("public_hackathons")
          .update({ status: "closed" })
          .lt("scraped_at", staleBeforeIso)
          .in("id", staleIds);

        if (closeError) {
          cleanupStatus = "failed";
          cleanupReason = closeError.message;
          console.error("Cleanup close failed:", closeError.message);
        } else {
          cleanupClosed = staleIds.length;
        }
      }
    }
  }

  const ok = !failed && cleanupStatus !== "failed" && !Object.values(byPlatform).includes(0);
  return {
    ok,
    result: {
      crawled: hackathons.length,
      upserted,
      failed,
      by_platform: byPlatform,
      cleanup: {
        status: cleanupStatus,
        reason: cleanupReason || null,
        stale_days: staleDays,
        candidates: cleanupCandidates,
        closed: cleanupClosed,
      },
    },
    timestamp: new Date().toISOString(),
  };
}

// ============ PROFILE ============
app.get("/api/profile/me", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, name, avatar_url, username, display_name, bio, github_url, linkedin_url, twitter_url, is_public, created_at")
    .eq("id", user.id)
    .single();

  if (error) throw error;
  res.json(data);
});

app.put("/api/profile/me", async (req, res) => {
  const user = (res.locals.workspaceUser as Awaited<ReturnType<typeof getUserFromToken>>) ?? await getUserFromToken(req.headers.authorization);
  if (!user) return res.status(401).json({ error: "Unauthorized" });

  const { username, display_name, bio, github_url, linkedin_url, twitter_url, is_public } = req.body;

  // Validate username
  if (username !== undefined && username !== null) {
    if (typeof username !== "string" || username.length < 3 || username.length > 30) {
      return res.status(400).json({ error: "Username must be 3–30 characters" });
    }
    if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(username) && username.length > 2) {
      return res.status(400).json({ error: "Username must be lowercase alphanumeric with hyphens, cannot start/end with hyphen" });
    }
    // Check uniqueness
    const { data: existing } = await supabase
      .from("profiles")
      .select("id")
      .eq("username", username)
      .neq("id", user.id)
      .maybeSingle();
    if (existing) {
      return res.status(409).json({ error: "Username is already taken" });
    }
  }

  // Validate bio
  if (bio !== undefined && typeof bio === "string" && bio.length > 200) {
    return res.status(400).json({ error: "Bio must be 200 characters or less" });
  }

  for (const link of [github_url, linkedin_url, twitter_url]) {
    if (!link) continue;
    if (typeof link !== "string" || !URL.canParse(link) || !["https:", "http:"].includes(new URL(link).protocol))
      return res.status(400).json({ error: "Profile links must be web addresses" });
  }
  const updates: Record<string, any> = {};
  if (username !== undefined) updates.username = username;
  if (display_name !== undefined) updates.display_name = display_name;
  if (bio !== undefined) updates.bio = bio;
  if (github_url !== undefined) updates.github_url = github_url || null;
  if (linkedin_url !== undefined) updates.linkedin_url = linkedin_url || null;
  if (twitter_url !== undefined) updates.twitter_url = twitter_url || null;
  if (is_public !== undefined) updates.is_public = Boolean(is_public);

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "No fields to update" });
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", user.id)
    .select()
    .single();

  if (error) throw error;
  res.json(data);
});

app.get("/api/public/profile/:username", async (req, res) => {
  try {
    const { username } = req.params;

    // Load only public profile fields.
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, username, display_name, bio, github_url, linkedin_url, twitter_url, is_public, created_at")
      .eq("username", username)
      .eq("is_public", true)
      .single();

    if (profileError || !profile) {
      return res.status(404).json({ error: "Profile not found" });
    }

    // Fetch user's public OWNED hackathons
    const { data: ownedHacks } = await supabase
      .from("hackathons")
      .select("id, name, status, won, placement, platform, tags, start_date, end_date, created_at")
      .eq("user_id", profile.id)
      .eq("is_public", true)
      .order("created_at", { ascending: false });

    const owned = ownedHacks || [];
    const shared: any[] = [];

    // Fetch user's public SHARED hackathons
    {
      const { data: teamMemberships } = await supabase
        .from("team_members")
        .select("hackathon_id")
        .eq("member_user_id", profile.id);

      const sharedIds = (teamMemberships || [])
        .map((row: any) => row.hackathon_id)
        .filter((id: string) => Boolean(id));

      const ownedIdSet = new Set(owned.map((hack: any) => hack.id));
      const uniqueSharedIds = Array.from(new Set(sharedIds)).filter((id) => !ownedIdSet.has(id));

      if (uniqueSharedIds.length > 0) {
        const { data: sharedHacks } = await supabase
          .from("hackathons")
          .select("id, name, status, won, placement, platform, tags, start_date, end_date, created_at")
          .in("id", uniqueSharedIds)
          .eq("is_public", true)
          .order("created_at", { ascending: false });

        if (sharedHacks) {
          shared.push(...sharedHacks);
        }
      }
    }

    const allHackathons = [...owned, ...shared].sort(
      (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    // Compute stats
    const participated = allHackathons.filter(
      (h: any) => h.status && h.status.toLowerCase() !== "interested"
    );
    const wins = allHackathons.filter(
      (h: any) => h.won === true || h.status === "won"
    );
    const winRate =
      participated.length > 0
        ? Math.round((wins.length / participated.length) * 100) + "%"
        : "0%";

    // Unique platforms
    const platforms = [
      ...new Set(
        allHackathons
          .map((h: any) => h.platform)
          .filter(Boolean)
      ),
    ] as string[];

    // Top domains from tags
    const tagCounts = new Map<string, number>();
    for (const h of allHackathons) {
      const tags = (h as any).tags || [];
      for (const tag of tags) {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
    }
    const topDomains = [...tagCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([tag]) => tag);

    // Also pull tracks from problem_statements as fallback domains
    if (topDomains.length < 5) {
      const hackathonIds = allHackathons.map((h: any) => h.id);
      if (hackathonIds.length > 0) {
        const { data: problems } = await supabase
          .from("problem_statements")
          .select("track")
          .in("hackathon_id", hackathonIds)
          .not("track", "is", null);
        if (problems) {
          for (const p of problems) {
            const track = (p as any).track;
            if (track && !topDomains.includes(track)) {
              topDomains.push(track);
              if (topDomains.length >= 5) break;
            }
          }
        }
      }
    }

    // Streak: consecutive calendar months with at least one hackathon
    let streak = 0;
    if (allHackathons.length > 0) {
      const months = new Set<string>();
      for (const h of allHackathons) {
        const date = (h as any).start_date || (h as any).created_at;
        if (date) {
          const d = new Date(date);
          months.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
        }
      }
      const sortedMonths = [...months].sort().reverse();
      if (sortedMonths.length > 0) {
        streak = 1;
        for (let i = 1; i < sortedMonths.length; i++) {
          const [y1, m1] = sortedMonths[i - 1].split("-").map(Number);
          const [y2, m2] = sortedMonths[i].split("-").map(Number);
          const diff = (y1 - y2) * 12 + (m1 - m2);
          if (diff === 1) {
            streak++;
          } else {
            break;
          }
        }
      }
    }

    // Recent hackathons (last 6)
    const recentHackathons = allHackathons.slice(0, 6).map((h: any) => ({
      name: h.name,
      status: h.status,
      placement: h.placement,
      platform: h.platform,
    }));

    res.json({
      display_name: profile.display_name,
      username: profile.username,
      bio: profile.bio,
      github_url: profile.github_url,
      linkedin_url: profile.linkedin_url,
      twitter_url: profile.twitter_url,
      created_at: profile.created_at,
      stats: {
        total_participated: participated.length,
        wins: wins.length,
        win_rate: winRate,
        platforms,
        top_domains: topDomains,
        streak,
      },
      recent_hackathons: recentHackathons,
      passports: await listedPassports(supabase, profile.id),
    });
  } catch (err: any) {
    console.error("Public profile error:");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ============ EMAIL CRON JOBS ============
app.all("/api/cron/reminder-dispatch", async (req, res) => {
  if (!isCronAuthorized(req)) return res.status(401).json({ error: "Unauthorized cron request" });
  if (process.env.SCHEDULED_EMAILS_ENABLED !== "true") return res.status(503).json({ ok: false, error: "Scheduled email delivery is paused" });

  try {
    const [reminders, deadlinesToday] = await Promise.all([
      sendDueReminderEmails(),
      sendDeadlines("today"),
    ]);
    const ok = reminders.failed + deadlinesToday.failed === 0;
    res.status(ok ? 200 : 503).json({
      ok,
      job: "reminder-dispatch",
      result: { reminders, deadlinesToday },
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("Cron reminder-dispatch failed");
    res.status(500).json({ ok: false, job: "reminder-dispatch", error: "Unknown error" });
  }
});

app.all("/api/cron/daily-deadlines", async (req, res) => {
  if (!isCronAuthorized(req)) return res.status(401).json({ error: "Unauthorized cron request" });
  if (process.env.SCHEDULED_EMAILS_ENABLED !== "true") return res.status(503).json({ ok: false, error: "Scheduled email delivery is paused" });

  try {
    const result = await sendDeadlines("digest");
    res.status(result.failed ? 503 : 200).json({ ok: !result.failed, job: "daily-deadlines", result, timestamp: new Date().toISOString() });
  } catch (error: any) {
    console.error("Cron daily-deadlines failed");
    res.status(500).json({ ok: false, job: "daily-deadlines", error: "Unknown error" });
  }
});

app.use((error: Error & { status?: number }, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) return next(error);
  const status = error.status || 500;
  console.error("Request failed", error.name || "Storage error");
  res.status(status).json({ error: status >= 500 ? "Service unavailable" : "Invalid request" });
});

// Only start a local server outside Vercel Serverless runtime.
if (require.main === module) {
  app.listen(Number(PORT), process.env.HOST || "127.0.0.1", () => {
    console.log("HackTrack API running on port " + PORT);
  });
}

export default app;
