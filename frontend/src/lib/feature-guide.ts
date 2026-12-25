import {
  AlarmClock,
  AudioLines,
  Bell,
  BookOpen,
  Brain,
  CircleCheck,
  ClipboardCheck,
  Compass,
  FileText,
  FolderPlus,
  Gauge,
  CalendarDays,
  Github,
  MessageSquare,
  ListTodo,
  Plug,
  Inbox,
  Lightbulb,
  ListChecks,
  NotebookPen,
  PanelsTopLeft,
  Radar,
  Search,
  Settings,
  ShieldCheck,
  Trophy,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

export const groups = ["Find events", "Plan", "Team up", "Submit", "Share & manage", "Automate"] as const;
export type Tool = {
  title: string;
  detail: string;
  icon: LucideIcon;
  group: number;
  path?: string;
  tab?: string;
  section?: string;
  keywords?: string;
};
// Only these internal destinations can be opened by a guide link.
export const tools = {
  discover: {
    group: 0,
    title: "Discover",
    detail: "Browse open hackathons by city, platform and deadline. Choose Track to save one.",
    path: "/discover",
    icon: Compass,
    keywords: "search near me location browse",
  },
  track: {
    group: 0,
    title: "Track New",
    detail: "Import an event link, PDF, screenshot or organizer message, or enter the name yourself.",
    path: "/hackathon/new",
    icon: FolderPlus,
    keywords: "import add url manual email image",
  },
  radar: {
    group: 0,
    title: "Personal Opportunity Radar",
    detail: "Describe your ideal event, preview matches and save alerts for new opportunities.",
    path: "/radar",
    icon: Radar,
    keywords: "recommendations filter preferences",
  },
  intelligence: {
    group: 1,
    title: "Hackathon Intelligence",
    detail: "Research past editions, winners and judging criteria before you commit.",
    tab: "intelligence",
    icon: Search,
    keywords: "history previous research",
  },
  ideas: {
    group: 1,
    title: "AI Project Ideas",
    detail: "Add a problem statement in Overview, then generate ideas for that track.",
    tab: "overview",
    section: "project-ideas",
    icon: Lightbulb,
    keywords: "brainstorm themes inspiration",
  },
  "idea-check": {
    group: 1,
    title: "Idea Reality Check",
    detail: "Test the scope of your idea against available hours, team skills and the rubric.",
    tab: "idea-check",
    icon: Brain,
    keywords: "feasibility similar projects",
  },
  prizes: {
    group: 1,
    title: "Prize & Sponsor Matcher",
    detail: "Compare sponsor requirements with your stack and add missing tasks to Checklist.",
    tab: "prizes",
    icon: Trophy,
    keywords: "award bounty money",
  },
  overview: {
    group: 1,
    title: "Event overview",
    detail: "Review dates, rules and resources. Update your stage as you go.",
    tab: "overview",
    icon: FileText,
    keywords: "description timeline registration",
  },
  project: {
    group: 1,
    title: "Smart Project Workspace",
    detail: "Describe your project once to prepare tasks, a submission checklist and a pitch draft.",
    tab: "overview",
    section: "project-brief",
    icon: FileText,
    keywords: "automation autofill brief stack project plan pitch passport drafts",
  },
  teammates: {
    group: 2,
    title: "Find teammates · Teammate Compatibility",
    detail: "Create a post and opt in to matching by skills, goals and shared hours.",
    tab: "teammates",
    icon: UsersRound,
    keywords: "matching availability find team collaborators",
  },
  team: {
    group: 2,
    title: "Team invitations",
    detail: "See who’s on the team. Workspace owners can invite people by email.",
    tab: "team",
    icon: Users,
    keywords: "invite members roles",
  },
  progress: {
    group: 2,
    title: "Progress board",
    detail: "Break work into tasks, prioritize them and move them through stages.",
    tab: "progress",
    icon: PanelsTopLeft,
    keywords: "kanban track tasks sprint",
  },
  github: {
    group: 5,
    title: "GitHub activity",
    detail: "Choose a public or private repository and check seven days of commits.",
    tab: "progress",
    section: "github-activity",
    keywords: "connect repo tracking integration",
    icon: Github,
  },
  analysis: {
    group: 5,
    title: "AI progress analysis",
    detail: "Get private daily summaries from GitHub commits and review suggested task completions.",
    tab: "progress",
    section: "progress-analysis",
    keywords: "summary report done remaining work",
    icon: ListTodo,
  },
  calendar: {
    group: 5,
    title: "Google Calendar sync",
    detail: "Sync saved dates, download a calendar or manage your subscription.",
    tab: "overview",
    section: "event-calendar",
    keywords: "automatic dates deadlines ics",
    icon: CalendarDays,
  },
  copilot: {
    group: 5,
    title: "AI Hackathon Copilot",
    detail: "Ask what to prioritize based on your stage and submission readiness.",
    tab: "overview",
    section: "event-copilot",
    keywords: "chat question plan",
    icon: MessageSquare,
  },
  automation: {
    group: 5,
    title: "Automatic reminders",
    detail: "Review readiness and manage scheduled reminders for events you own.",
    tab: "overview",
    section: "event-automation",
    keywords: "alerts email",
    icon: AlarmClock,
  },
  connections: {
    group: 5,
    title: "Connected apps",
    detail: "Connect GitHub or Google Calendar and manage automatic sync.",
    path: "/settings",
    section: "connections",
    keywords: "integration private repository access",
    icon: Plug,
  },
  notes: {
    group: 2,
    title: "Notes",
    detail: "Save decisions, ideas and links in the shared team notebook.",
    tab: "notes",
    icon: NotebookPen,
    keywords: "draft",
  },
  changes: {
    group: 2,
    title: "Hackathon Change Detection",
    detail: "Follow changes in Overview to get alerts when the organizer updates the event.",
    tab: "overview",
    section: "event-changes",
    icon: Bell,
    keywords: "deadline updates monitor watch",
  },
  checklist: {
    group: 3,
    title: "Submission Guardian",
    detail: "Open Checklist to check rules, repository access, deployment and demo links.",
    tab: "checklist",
    icon: ShieldCheck,
    keywords: "verify github video submission check",
  },
  tasks: {
    group: 3,
    title: "Team checklist",
    detail: "Tick off deliverables and add your own requirements.",
    tab: "checklist",
    section: "team-checklist",
    icon: ListChecks,
    keywords: "todo tasks",
  },
  pitch: {
    group: 3,
    title: "AI Judge & Pitch Simulator",
    detail: "Open Pitch practice to rehearse by voice or text and get feedback on your answers.",
    tab: "pitch",
    icon: AudioLines,
    keywords: "presentation timer mock questions",
  },
  "war-room": {
    group: 3,
    title: "Hackathon War Room",
    detail: "Set the exact deadline, resolve blockers and protect time for the final upload.",
    tab: "war-room",
    icon: Gauge,
    keywords: "emergency submit countdown late broken deployment",
  },
  guest: {
    group: 3,
    title: "Guest submission check",
    detail: "Check public links without saving a team report.",
    path: "/check",
    icon: ClipboardCheck,
  },
  passport: {
    group: 4,
    title: "Hackathon Passport",
    detail: "Write a case study. Publish after marking the event submitted, won or lost.",
    tab: "passport",
    icon: BookOpen,
    keywords: "portfolio share project contribution proof endorsement",
  },
  profile: {
    group: 4,
    title: "My Profile",
    detail: "Review your activity, participation and wins.",
    path: "/profile",
    icon: UserRound,
    keywords: "history statistics",
  },
  reminders: {
    group: 4,
    title: "Reminders",
    detail: "Schedule a personal email or in-app reminder for a deadline.",
    path: "/reminders",
    icon: AlarmClock,
    keywords: "alerts",
  },
  notifications: {
    group: 4,
    title: "Notifications",
    detail: "Review alerts and follow updates back to the event.",
    path: "/notifications",
    icon: Inbox,
  },
  settings: {
    group: 4,
    title: "Settings",
    detail: "Control profile visibility, social links and email preferences.",
    path: "/settings",
    icon: Settings,
    keywords: "privacy digest account public",
  },
  help: {
    group: 4,
    title: "Help",
    detail: "Read common questions, report a bug or contact support.",
    path: "/help",
    icon: CircleCheck,
    keywords: "faq",
  },
} satisfies Record<string, Tool>;

export type ToolKey = keyof typeof tools;
export const entries = Object.entries(tools) as [ToolKey, Tool][];
export function findTool(key: string | null): Tool | undefined {
  return key && Object.hasOwn(tools, key) ? tools[key as ToolKey] : undefined;
}
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export function matches(query: string, group: number) {
  const words = normalize(query).split(" ").filter(Boolean);
  return entries.filter(([, tool]) => {
    if (!query.trim()) return tool.group === group;
    const search = normalize([tool.title, tool.detail, tool.keywords, tool.tab].join(" "));
    return words.length > 0 && words.every((word) => search.includes(word));
  });
}

export function suggestion(
  stage: string,
  solo: boolean,
  hasTeam: boolean,
  hasTracks: boolean,
  submission: string | null,
): ToolKey {
  if (["submitted", "won", "lost"].includes(stage)) return "passport";
  if (["withdrew", "finished", "closed", "archived", "completed"].includes(stage)) return "overview";
  const days = submission ? (Date.parse(submission) - Date.now()) / 86400000 : NaN;
  if (days >= -1 && days <= 2) return "war-room";
  if (stage === "building") return "checklist";
  if (stage === "ideating") return "idea-check";
  if (stage === "registered") return hasTeam || solo ? (hasTracks ? "ideas" : "prizes") : "teammates";
  return "intelligence";
}
