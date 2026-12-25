"use client";

import LoadingState from "@/components/loading-state";

import EventMark from "@/components/event-mark";
import EventDescription from "@/components/event-description";
import styles from "@/components/workspace.module.css";
import { safeWebUrl } from "@/lib/urls";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import FeatureGuide, { WorkspaceTip } from "@/components/feature-guide";
import { findTool, suggestion, type ToolKey } from "@/lib/feature-guide";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { WorkspaceNav } from "@/components/workspace-nav";
import { EventAutomation } from "@/components/event-automation";
import { Completion, EmptyPanel, WorkspaceHeader } from "@/components/workspace-ui";
import CountdownTimer from "@/components/countdown-timer";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/utils";
import {
  ArrowLeft,
  Trophy,
  Users,
  Clock,
  ExternalLink,
  Trash2,
  Plus,
  Loader2,
  Edit,
  Pencil,
  RefreshCw,
  Save,
  Play,
  Flag,
  ClipboardCheck,
  Send,
  Award,
} from "lucide-react";
import SubmissionChecklist from "@/components/submission-checklist";
import Guardian from "@/components/guardian";
import EventChanges from "@/components/event-changes";
import { ProjectProvider, ProjectBrief, UseProjectIdea } from "@/components/project-brief";
import { GithubProgress } from "@/components/github-progress";
import PrizeMatcher from "@/components/prize-matcher";
import WarRoom from "@/components/war-room";
import PitchSimulator from "@/components/pitch-simulator";
import Passport from "@/components/passport";
import Intelligence from "@/components/intelligence";
import IdeaCheck from "@/components/idea-check";
import FindTeammates from "@/components/find-teammates";
import { HackathonPipeline, PipelineStatus } from "@/components/hackathon-pipeline";
import { stageIndex } from "@/lib/event-stages";

interface Hackathon {
  id: string; name: string; url: string | null; platform: string | null;
  banner_url: string | null; description: string | null;
  start_date: string | null; end_date: string | null;
  registration_deadline: string | null; submission_deadline: string | null;
  result_date: string | null; prize_pool: string | null;
  team_size_min: number | null; team_size_max: number | null;
  resource_links?: { url: string; text: string }[];
  status: string; created_at: string; user_id: string;
}

interface TeamMember {
  id: string; name: string; email: string | null; role: string;
}

interface TeamInvite {
  id: string;
  email: string | null;
  name: string | null;
  role: string;
  status: string;
  created_at?: string;
}

interface Task {
  id: string; title: string; description: string | null;
  status: string; priority: string; due_date: string | null;
  assignee_id: string | null; position: number;
}

interface ProblemStatement {
  id: string; title: string; description: string | null; track: string | null;
}

interface Note {
  id: string; content: string; updated_at: string;
}

interface GeneratedIdea {
  title: string;
  tagline: string;
  track: string;
  tech_stack: string[];
  wow_factor: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  feasibility_hours: number;
}

interface IdeaGeneration {
  id: string;
  hackathon_id: string;
  user_id: string;
  ideas: GeneratedIdea[];
  created_at: string;
}

const KANBAN_COLUMNS = [
  { key: "idea", label: "Idea", color: "bg-[#98613e]" },
  { key: "design", label: "Design", color: "bg-[#7859a1]" },
  { key: "building", label: "Building", color: "bg-[#28617a]" },
  { key: "testing", label: "Testing", color: "bg-[#d48645]" },
  { key: "submitted", label: "Done", color: "bg-[#398065]" },
];

const priorities: Record<string, string> = {
  low: "bg-[#eaf5ed] text-[#286342]",
  medium: "bg-[#e9f1fc] text-[#315783]",
  high: "bg-[#fff0dd] text-[#8d4318]",
  urgent: "bg-[#ffe9e5] text-[#96332b]",
};

const ROLES = ["Member", "Leader", "Developer", "Designer", "ML Engineer", "Data Scientist", "DevOps", "Presenter"];

export default function HackathonDetailPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();
  const hackathonId = params.id as string;

  const [hackathon, setHackathon] = useState<Hackathon | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [problems, setProblems] = useState<ProblemStatement[]>([]);
  const [note, setNote] = useState<Note | null>(null);
  const [invites, setInvites] = useState<TeamInvite[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const [loading, setLoading] = useState(true);

  // AI Ideas state
  const [aiIdeas, setAiIdeas] = useState<GeneratedIdea[]>([]);
  const [generatingIdeas, setGeneratingIdeas] = useState(false);
  const [ideasError, setIdeasError] = useState("");
  const [generationCount, setGenerationCount] = useState(0);
  const [savingIdeaIdx, setSavingIdeaIdx] = useState<number | null>(null);

  // Dialogs
  const [showAddMember, setShowAddMember] = useState(false);
  const [showAddTask, setShowAddTask] = useState(false);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberEmail, setNewMemberEmail] = useState("");
  const [newMemberRole, setNewMemberRole] = useState("Developer");
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState("medium");
  const [newTaskStatus, setNewTaskStatus] = useState("idea");
  const [addingMember, setAddingMember] = useState(false);
  const [addingTask, setAddingTask] = useState(false);
  const [account,setAccount] = useState("");
  const paramsForGuide = useSearchParams();
  const selected = findTool(paramsForGuide.get("tool"));
  const activeTab = selected?.tab ?? findTool(paramsForGuide.get("tab"))?.tab ?? "overview";
  const [draft, setDraft] = useState<string | null>(null);
  const noteContent = draft ?? note?.content ?? "";
  const dirty = noteContent !== (note?.content ?? "");
  const words = noteContent.trim() ? noteContent.trim().split(/\s+/).length : 0;
  const [savingNote, setSavingNote] = useState(false);

  // Edit States
  const [showEditHackathon, setShowEditHackathon] = useState(false);
  const [editHackathonData, setEditHackathonData] = useState<Partial<Hackathon>>({});
  const [showEditMember, setShowEditMember] = useState(false);
  const [editMemberData, setEditMemberData] = useState<{id: string, name: string, role: string} | null>(null);
  const [showAddProblem, setShowAddProblem] = useState(false);
  const [newProblemTitle, setNewProblemTitle] = useState("");
  const [newProblemTrack, setNewProblemTrack] = useState("");

  const fetchAll = useCallback(async () => {
    const { data: authData } = await supabase.auth.getUser();
    const currentUser = authData.user;
    if (!currentUser) {
      router.push("/login");
      return;
    }

    const hackRes = await supabase.from("hackathons").select("*").eq("id", hackathonId).single();
    if (!hackRes.data) {
      setHackathon(null);
      setLoading(false);
      return;
    }

    const hackathonData = hackRes.data;

    const ownerAccess = hackathonData.user_id === currentUser.id;
    let memberAccess = false;
    if (!ownerAccess && currentUser.email) {
      const membership = await supabase
        .from("team_members")
        .select("id")
        .eq("hackathon_id", hackathonId)
        .eq("member_user_id", currentUser.id)
        .maybeSingle();
      memberAccess = Boolean(membership.data);
    }

    if (!ownerAccess && !memberAccess) {
      toast({ title: "Access denied", description: "You are not part of this hackathon team.", variant: "destructive" });
      router.push("/dashboard");
      return;
    }

    setAccount(currentUser.id);
    setIsOwner(ownerAccess);

    const [teamRes, taskRes, psRes, noteRes, inviteRes] = await Promise.all([
      supabase.from("team_members").select("*").eq("hackathon_id", hackathonId),
      supabase.from("tasks").select("*").eq("hackathon_id", hackathonId).order("position"),
      supabase.from("problem_statements").select("*").eq("hackathon_id", hackathonId),
      supabase.from("notes").select("*").eq("hackathon_id", hackathonId).order("updated_at", { ascending: false }).limit(1),
      ownerAccess
        ? supabase.rpc("pending_team_invites", { workspace: hackathonId })
        : Promise.resolve({ data: [], error: null } as any),
    ]);

    setHackathon(hackathonData);
    setTeam(teamRes.data || []);
    setTasks(taskRes.data || []);
    setProblems(psRes.data || []);
    setInvites((inviteRes.data || []) as TeamInvite[]);
    if (noteRes.data && noteRes.data.length > 0) {
      setNote(noteRes.data[0]);
    }
    setLoading(false);
  }, [hackathonId, router, toast]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- State is populated after the asynchronous session and data requests.
  useEffect(() => { fetchAll(); }, [fetchAll]);


  const changeTab = (tab: string, guideKey?: ToolKey) => {
    if (!guideKey && tab !== activeTab) {
      // Selecting a new tab from a long report should show the start of its content.
      const main = document.getElementById("workspace-content");
      const tools = document.getElementById("event-tools");
      if (main && tools) {
        const delta = tools.getBoundingClientRect().top - main.getBoundingClientRect().top -
          (parseFloat(getComputedStyle(main).paddingTop) || 0);
        if (delta < 0) main.scrollTop += delta;
      }
    }
    if (activeTab === "war-room" && (tab === "team" || tab === "progress" || tab === "checklist")) void fetchAll();
    const url = new URL(window.location.href);
    url.hash = "";
    url.searchParams.delete("tool");
    url.searchParams.delete("tab");
    if (guideKey) url.searchParams.set("tool",guideKey);
    else if (tab !== "overview") url.searchParams.set("tab",tab);
    if(guideKey) window.history.pushState(null,"",url);
    else window.history.replaceState(null,"",url);
  };

  const openTool = (key:ToolKey) => {
    const tool = findTool(key);
    if (tool?.tab) {
      if (selected===tool) focusTool(tool.section);
      else changeTab(tool.tab,key);
    }
  };

  function focusTool(section?:string) {
    requestAnimationFrame(()=>{
      const target = (section && document.getElementById(section)) ||
        document.querySelector<HTMLElement>('#event-tools [role="tabpanel"][data-state="active"]');
      if (!target) return;
      for (let node: HTMLElement | null = target; node; node = node.parentElement) {
        if (node instanceof HTMLDetailsElement) node.open = true;
      }
      target.setAttribute("tabindex","-1");
      target.focus({preventScroll:true});
      const main = target.closest<HTMLElement>("#workspace-content");
      if (main) {
        const offset = Math.max(parseFloat(getComputedStyle(main).scrollPaddingTop) || 0,
          parseFloat(getComputedStyle(target).scrollMarginTop) || 0);
        main.scrollTop += target.getBoundingClientRect().top - main.getBoundingClientRect().top - offset;
      }
    });
  };

  const handleDelete = async () => {
    if (!isOwner) return;
    if (!confirm("Delete this hackathon? This cannot be undone.")) return;
    const { error } = await supabase.from("hackathons").delete().eq("id", hackathonId);
    if (error) { toast({ title: "Could not delete event", variant: "destructive" }); return; }
    toast({ title: "Deleted", description: "Hackathon has been removed." });
    router.push("/dashboard");
  };

  const addTeamMember = async () => {
    if (!isOwner) return;
    if (!newMemberName.trim()) return;
    const maxSize = hackathon?.team_size_max;
    if (maxSize && team.length >= maxSize) {
      toast({
        title: "Team is full",
        description: `Maximum team size is ${maxSize} members. Remove a member first.`,
        variant: "destructive",
      });
      return;
    }

    const trimmedEmail = newMemberEmail.trim().toLowerCase();
    if (trimmedEmail) {
      // Prevent self-invite
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (currentUser?.email && trimmedEmail === currentUser.email.toLowerCase()) {
        toast({
          title: "Cannot invite yourself",
          description: "You are already part of this team.",
          variant: "destructive",
        });
        return;
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

      if (!token) {
        toast({ title: "Session expired", description: "Please sign in again.", variant: "destructive" });
        return;
      }

      const response = await fetch(`${apiUrl}/api/hackathons/${hackathonId}/invites`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: trimmedEmail,
          name: newMemberName,
          role: newMemberRole,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast({
          title: "Invite failed",
          description: payload.error || "Could not send team invite.",
          variant: "destructive",
        });
        return;
      }

      toast({ title: "Invite sent", description: `Invite email sent to ${trimmedEmail}.` });
    } else {
      const { error } = await supabase.from("team_members").insert({
        hackathon_id: hackathonId,
        name: newMemberName,
        email: null,
        role: newMemberRole,
      });
      if (error) { toast({ title: "Could not add member", variant: "destructive" }); return; }
      toast({ title: "Member added" });
    }

    setNewMemberName(""); setNewMemberEmail(""); setNewMemberRole("Developer");
    setShowAddMember(false);
    fetchAll();
  };

  const removeMember = async (id: string) => {
    if (!isOwner) return;
    const { error } = await supabase.from("team_members").delete().eq("id", id);
    if (error) { toast({ title: "Could not remove member", variant: "destructive" }); return; }
    fetchAll();
  };

  const addTask = async () => {
    if (!newTaskTitle.trim()) return;
    const { error } = await supabase.from("tasks").insert({
      hackathon_id: hackathonId,
      title: newTaskTitle,
      status: newTaskStatus,
      priority: newTaskPriority,
      position: tasks.length,
    });
    if (error) { toast({ title: "Could not add task", variant: "destructive" }); return; }
    setNewTaskTitle(""); setNewTaskPriority("medium"); setNewTaskStatus("idea");
    setShowAddTask(false);
    fetchAll();
    toast({ title: "Task added" });
  };

  const moveTask = async (taskId: string, newStatus: string) => {
    const { error } = await supabase.from("tasks").update({ status: newStatus }).eq("id", taskId);
    if (error) { toast({ title: "Could not move task", variant: "destructive" }); return; }
    fetchAll();
  };

  const deleteTask = async (taskId: string) => {
    const { error } = await supabase.from("tasks").delete().eq("id", taskId);
    if (error) { toast({ title: "Could not delete task", variant: "destructive" }); return; }
    fetchAll();
  };

  const saveHackathonDetails = async () => {
    if (!isOwner) return;
    const { error } = await supabase.from("hackathons").update(editHackathonData).eq("id", hackathonId);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    setShowEditHackathon(false);
    fetchAll();
    toast({ title: "Hackathon updated" });
  };

  const saveMemberEdit = async () => {
    if (!isOwner || !editMemberData) return;
    const { error } = await supabase.from("team_members").update({ name: editMemberData.name, role: editMemberData.role }).eq("id", editMemberData.id);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    setShowEditMember(false);
    fetchAll();
    toast({ title: "Member updated" });
  };

  const addProblemStatement = async () => {
    if (!isOwner || !newProblemTitle.trim()) return;
    const { error } = await supabase.from("problem_statements").insert({ hackathon_id: hackathonId, title: newProblemTitle, track: newProblemTrack });
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    setNewProblemTitle(""); setNewProblemTrack("");
    setShowAddProblem(false);
    fetchAll();
    toast({ title: "Problem statement added" });
  };

  const deleteProblemStatement = async (psId: string) => {
    if (!isOwner) return;
    await supabase.from("problem_statements").delete().eq("id", psId);
    fetchAll();
  };

  const saveNote = async (content = noteContent, title = "Note saved") => {
    if (savingNote) return;
    setSavingNote(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error();
      const result = note
        ? await supabase.from("notes").update({ content, updated_at: new Date().toISOString() }).eq("id", note.id).select().single()
        : await supabase.from("notes").insert({ hackathon_id: hackathonId, user_id: user.id, content }).select().single();
      if (result.error) throw result.error;
      setNote(result.data);
      setDraft(current => current === content ? null : current);
      toast({ title });
    } catch {
      toast({ title: "Could not save notes. Your draft is still here.", variant: "destructive" });
    } finally {
      setSavingNote(false);
    }
  };

  // AI Ideas
  const fetchIdeas = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
    try {
      const res = await fetch(`${apiUrl}/api/hackathons/${hackathonId}/ideas`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json();
      if (Array.isArray(data)) {
        setGenerationCount(data.length);
        if (data.length > 0 && data[0].ideas) {
          setAiIdeas(data[0].ideas);
        }
      }
    } catch {}
  };

  // eslint-disable-next-line react-hooks/set-state-in-effect -- State is populated after the asynchronous session and data requests.
  useEffect(() => { if (hackathonId) fetchIdeas(); }, [hackathonId]);

  const generateIdeas = async () => {
    setGeneratingIdeas(true);
    setIdeasError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setIdeasError("Sign in again to generate ideas.");
        return;
      }
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
      const res = await fetch(`${apiUrl}/api/hackathons/${hackathonId}/generate-ideas`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        setIdeasError(data.error || "Failed to generate ideas");
      } else {
        setAiIdeas(data.ideas || []);
        setGenerationCount(data.generation || generationCount + 1);
        toast({ title: "Ideas generated!", description: "AI has suggested 4 project ideas for you." });
      }
    } catch {
      setIdeasError("Could not reach the idea generator. Check your connection and try again.");
    } finally {
      setGeneratingIdeas(false);
    }
  };

  const saveIdeaToNotes = async (idea: GeneratedIdea, idx: number) => {
    setSavingIdeaIdx(idx);
    const ideaText = `\n\n--- AI Idea: ${idea.title} ---\n${idea.tagline}\nTrack: ${idea.track}\nTech: ${idea.tech_stack.join(", ")}\nWow Factor: ${idea.wow_factor}\nDifficulty: ${idea.difficulty} | ~${idea.feasibility_hours}h to build\n`;
    const newContent = (noteContent || "") + ideaText;
    setDraft(newContent);
    await saveNote(newContent, "Idea saved to notes");
    setSavingIdeaIdx(null);
  };

  const [pendingStage, setPendingStage] = useState<PipelineStatus | null>(null);
  const updateHackathonStatus = async (statusData: { status: PipelineStatus; won: boolean; placement: string | null }) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Sign in again to update the stage.");
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
      const res = await fetch(`${apiUrl}/api/hackathons/${hackathonId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(statusData),
      });
      if (!res.ok) throw new Error("Failed to update status");
      
      const updated = await res.json();
      setHackathon(updated);
      if (updated.status === "submitted") {
        toast({
          title: <span className="ht-sent">
            Submission recorded
            <svg viewBox="0 0 96 42" width="78" height="34" aria-hidden="true">
              <path d="M2 20C25 49 47 22 34 15C15 6 29 60 72 19"
                stroke="#347567" strokeWidth="2" strokeDasharray="4 4" fill="none"/>
              <g stroke="#193b49" strokeWidth="1.8" strokeLinejoin="round">
                <path d="M59 12L93 4 78 31 71 22 67 27 66 17Z" fill="#fff9ee"/>
                <path d="M66 17L93 4 71 22 67 27Z" fill="#ffb177"/>
              </g>
            </svg>
          </span>,
          description: "Find this event under Submitted on the dashboard.",
        });
      } else {
        toast({ title: "Stage saved in HackTrack", description: "Team stage updated to " + statusData.status + "." });
      }
      return true;
    } catch {
      toast({ title: "Stage update failed", description: "Check your connection or sign in again and retry.", variant: "destructive" });
      return false;
    }
  };

  useEffect(()=>{
    if(loading) return;
    if(selected?.tab) focusTool(selected.section);
    else if(window.location.hash==="#event-changes") focusTool("event-changes");
  },[loading,selected]);


  if (loading) return <LoadingState label="Loading hackathon" />;

  if (!hackathon) {
    return <div className="text-center py-20 text-[#7A8099]">Hackathon not found.</div>;
  }

  const website = safeWebUrl(hackathon.url);
  const resources = (hackathon.resource_links || []).filter(link => safeWebUrl(link.url));
  const panel = styles.surface;
  const timeline = [
    { label: "Registration deadline", date: hackathon.registration_deadline, Icon: ClipboardCheck },
    { label: "Event starts", date: hackathon.start_date, Icon: Play },
    { label: "Submission deadline", date: hackathon.submission_deadline, Icon: Send },
    { label: "Event ends", date: hackathon.end_date, Icon: Flag },
    { label: "Results", date: hackathon.result_date, Icon: Award },
  ].filter(d => d.date && Number.isFinite(Date.parse(d.date)))
    .sort((a, b) => Date.parse(a.date!) - Date.parse(b.date!));
  const step = stageIndex(hackathon.status);
  const acceptingSubmission = step < stageIndex("submitted");
  const nextIndex = timeline.findIndex(d => Date.parse(d.date!) > now &&
    (d.Icon !== ClipboardCheck || step === 0) && (d.Icon !== Send || acceptingSubmission));
  const { team_size_min: min, team_size_max: max } = hackathon;
  const teamSize = max === 1 ? "Solo" : max && min === max ? `${max} members`
    : max ? `${min ?? 1}\u2013${max} members` : min ? `At least ${min}` : "Not specified";
  const recommended=suggestion(hackathon.status,max===1,team.length>0,problems.length>0,hackathon.submission_deadline);
  const submitted = tasks.filter(task => task.status === "submitted").length;

  return (
    <ProjectProvider key={hackathonId + account} workspace={hackathonId} members={team.length} refresh={fetchAll} open={openTool}>
    <div className={`${styles.workspace} ${styles.eventWorkspace}`}>
      <div className={styles.utility}>
        <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[#405968] hover:underline">
          <ArrowLeft size={18} aria-hidden="true" />Dashboard
        </Link>
        <FeatureGuide workspace={hackathon} recommended={recommended} account={account} onPick={openTool}/>
        {isOwner && (
          <div className="flex items-center gap-2 flex-wrap justify-end">
            <Dialog open={showEditHackathon} onOpenChange={setShowEditHackathon}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" onClick={() => setEditHackathonData({ name: hackathon.name, url: hackathon.url, start_date: hackathon.start_date, end_date: hackathon.end_date, registration_deadline: hackathon.registration_deadline, submission_deadline: hackathon.submission_deadline, team_size_min: hackathon.team_size_min, team_size_max: hackathon.team_size_max, prize_pool: hackathon.prize_pool, description: hackathon.description })} aria-label="Edit event" title="Edit event" className={styles.edit}>
                  <Edit size={16} aria-hidden /> <span>Edit</span>
                </Button>
              </DialogTrigger>
              <DialogContent aria-describedby={undefined} className="bg-white border-[#F0D5BA] max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 sm:p-8 shadow-xl">
                <DialogHeader><DialogTitle className="text-xl font-bold text-[#1B3A47]">Edit Hackathon</DialogTitle></DialogHeader>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 text-xs">
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-event-name" className="text-[#405968] text-sm font-semibold">Name</Label>
                    <Input id="edit-event-name" className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" value={editHackathonData.name || ""} onChange={(e) => setEditHackathonData({...editHackathonData, name: e.target.value})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-event-url" className="text-[#405968] text-sm font-semibold">URL</Label>
                    <Input id="edit-event-url" className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" value={editHackathonData.url || ""} onChange={(e) => setEditHackathonData({...editHackathonData, url: e.target.value})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-event-start-date" className="text-[#405968] text-sm font-semibold">Start Date</Label>
                    <Input id="edit-event-start-date" className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" type="date" value={editHackathonData.start_date?.split("T")[0] || ""} onChange={(e) => setEditHackathonData({...editHackathonData, start_date: e.target.value || null})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-event-end-date" className="text-[#405968] text-sm font-semibold">End Date</Label>
                    <Input id="edit-event-end-date" className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" type="date" value={editHackathonData.end_date?.split("T")[0] || ""} onChange={(e) => setEditHackathonData({...editHackathonData, end_date: e.target.value || null})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-event-registration-deadline" className="text-[#405968] text-sm font-semibold">Registration Deadline</Label>
                    <Input id="edit-event-registration-deadline" className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" type="date" value={editHackathonData.registration_deadline?.split("T")[0] || ""} onChange={(e) => setEditHackathonData({...editHackathonData, registration_deadline: e.target.value || null})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-event-submission-deadline" className="text-[#405968] text-sm font-semibold">Submission Deadline</Label>
                    <Input id="edit-event-submission-deadline" className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" type="date" value={editHackathonData.submission_deadline?.split("T")[0] || ""} onChange={(e) => setEditHackathonData({...editHackathonData, submission_deadline: e.target.value || null})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-event-team-size-min" className="text-[#405968] text-sm font-semibold">Team Size Min</Label>
                    <Input id="edit-event-team-size-min" className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" type="number" value={editHackathonData.team_size_min || 1} onChange={(e) => setEditHackathonData({...editHackathonData, team_size_min: parseInt(e.target.value) || 1})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-event-team-size-max" className="text-[#405968] text-sm font-semibold">Team Size Max</Label>
                    <Input id="edit-event-team-size-max" className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" type="number" value={editHackathonData.team_size_max || 4} onChange={(e) => setEditHackathonData({...editHackathonData, team_size_max: parseInt(e.target.value) || 4})} />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="edit-event-prize-pool" className="text-[#405968] text-sm font-semibold">Prize Pool</Label>
                    <Input id="edit-event-prize-pool" className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" value={editHackathonData.prize_pool || ""} onChange={(e) => setEditHackathonData({...editHackathonData, prize_pool: e.target.value})} />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="edit-event-description" className="text-[#405968] text-sm font-semibold">Description</Label>
                    <textarea id="edit-event-description"
                      className="w-full bg-[#FFF9F3] border border-[#F0D5BA] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F4A573] min-h-[100px] text-[#1B3A47] resize-none"
                      value={editHackathonData.description || ""} 
                      onChange={(e) => setEditHackathonData({...editHackathonData, description: e.target.value})} 
                    />
                  </div>
                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <button type="button" onClick={handleDelete} className="min-h-11 text-sm font-semibold text-[#9c3729] underline underline-offset-4">Delete event</button>
                    <button type="button" onClick={saveHackathonDetails} className={styles.primary}>Save Changes</button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>

      <header className={styles.eventHeader}>
        <div className={styles.identity}>
          <EventMark hideFallback name={hackathon.name} url={hackathon.banner_url} />
          <div className="min-w-0 flex-[1_1_9rem]">
            <h1>{hackathon.name}</h1>
            <p className={styles.meta}>
              <span className="capitalize">{hackathon.platform || "Hackathon"}</span>
              {nextIndex >= 0 && <span>
                {timeline[nextIndex].label} <time dateTime={timeline[nextIndex].date!}>{formatDate(timeline[nextIndex].date)}</time>
              </span>}
            </p>
          </div>
          <div className={styles.eventActions}>
            <HackathonPipeline currentStatus={hackathon.status as PipelineStatus} onUpdate={updateHackathonStatus}
              pending={pendingStage} onPending={setPendingStage} website={website} reviewChecklist={() => openTool("checklist")} />
            {website && (
              <a href={website} target="_blank" rel="noopener noreferrer"
                className={styles.primary}>
                Event website <ExternalLink size={16} />
              </a>
            )}
          </div>
        </div>
        {step === 0 && <p className={styles.notice}>
          Tracking saves this event in HackTrack. <button className="font-bold underline" onClick={()=>setPendingStage("registered")}>Register with the organizer</button> to participate.
        </p>}
        {hackathon.status === "submitted" && <p className={styles.notice}>
          Marked as submitted in HackTrack. Keep your organizer’s receipt. <button className="font-bold underline" onClick={()=>openTool("passport")}>Create a Passport entry</button>
        </p>}
      </header>

      <Tabs id="event-tools" value={activeTab} onValueChange={changeTab} className="w-full">
        <WorkspaceNav active={activeTab} members={team.length} select={changeTab} />

        <TabsContent value="war-room" className="mt-5">
          <WarRoom key={hackathonId+hackathon.status} workspace={hackathonId} openTab={changeTab}
            onHandoff={acceptingSubmission ? ()=>setPendingStage("submitted") : undefined} />
        </TabsContent>
        <TabsContent value="overview" className="mt-5 space-y-5">
          <WorkspaceTip account={account} recommended={recommended} onPick={openTool} />
          <div className={styles.projectRows}>
            <div id="project-brief" tabIndex={-1}><ProjectBrief /></div>
            <EventAutomation key={hackathonId} event={hackathon} open={openTool} />
            <EventChanges key={hackathonId + hackathon.url} workspace={hackathonId} />
          </div>
          <div className={styles.overview}>
            <section className={`${panel} min-w-0 p-5 sm:p-7`}>
              <h2 className="mb-4 font-display text-xl">About the event</h2>
              {hackathon.description?.trim() ? <EventDescription text={hackathon.description} /> :
                <p className="text-sm text-[#526672]">{isOwner ? "Use Edit event to add a description." : "No event description yet."}</p>}
              {resources.length > 0 && (
                <div className="mt-6 border-t border-[#eee4db] pt-5">
                  <h3 className="mb-3 font-bold">Event resources</h3>
                  <ul className="flex flex-wrap gap-2">
                    {resources.map((link, i) => (
                      <li key={i} className="max-w-full">
                        <a href={safeWebUrl(link.url)} target="_blank" rel="noopener noreferrer"
                          className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl border border-[#edc8ab] bg-[#fff7ef] px-3 text-sm font-bold text-[#743c1c] hover:underline">
                          <span className="[overflow-wrap:anywhere]">{link.text || link.url}</span>
                          <ExternalLink size={15} className="shrink-0" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <aside aria-label="Event details" className="min-w-0 space-y-5">
              <section className={`${panel} p-5`}>
                <h2 className="mb-5 font-display text-lg">Event timeline</h2>
                <ol className="space-y-5">
                  {timeline.map(({ label, date, Icon }, index) => {
                    const next = index === nextIndex;
                    return (
                      <li key={label} className="relative flex items-start gap-3">
                        {index < timeline.length - 1 && <div className="absolute -bottom-5 left-4 top-8 border-l border-[#dedfd9]" />}
                        <div className={`grid size-8 shrink-0 place-items-center rounded-full ${next ? "bg-[#dff0e7] text-[#215a45]" : "bg-[#fff2e6] text-[#89451e]"}`}>
                          <Icon size={16} aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-semibold text-[#526672]">{label}</p>
                          <time dateTime={date!} className="text-sm font-bold" title={new Date(date!).toLocaleString()}>{formatDate(date)}</time>
                          {next && <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#215a45]">
                            <Clock size={13} />Next in <CountdownTimer key={date} deadline={date} compact />
                          </div>}
                        </div>
                      </li>
                    );
                  })}
                </ol>
                {!timeline.length && <p className="text-sm text-[#526672]">No event dates yet.</p>}
                <button className="mt-2 min-h-11 text-sm font-bold text-[#8b3e1d] underline underline-offset-4"
                  onClick={() => openTool("calendar")}>Calendar settings</button>
              </section>
              <dl className={`${panel} divide-y divide-[#eee4db] px-5`}>
                {hackathon.prize_pool && (
                  <div className="flex items-start gap-3 py-5">
                    <Trophy size={19} className="mt-0.5 shrink-0 text-[#965021]" />
                    <div><dt className="text-sm text-[#526672]">Prize pool</dt>
                      <dd className="mt-1 font-bold [overflow-wrap:anywhere]">{hackathon.prize_pool}</dd>
                    </div>
                  </div>
                )}
                <div className="flex items-start gap-3 py-5">
                  <Users size={19} className="mt-0.5 shrink-0 text-[#965021]" />
                  <div><dt className="text-sm text-[#526672]">Team size</dt>
                    <dd className="mt-1 font-bold">{teamSize}</dd>
                  </div>
                </div>
              </dl>
            </aside>
          </div>

          {/* Problem Statements */}
          {(problems.length > 0 || isOwner) && (
            <div className={`${panel} p-5 sm:p-7`}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display text-lg text-[#1B3A47]">
                  Problem statements & tracks
                </h3>
                {isOwner && (
                  <Dialog open={showAddProblem} onOpenChange={setShowAddProblem}>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="ghost" className="h-11 text-sm gap-1.5 font-semibold text-[#89451e] hover:text-[#793b18] hover:bg-[#FFE8D6] rounded-full px-3 border border-[#F0D5BA]"><Plus className="w-3.5 h-3.5"/> Add</Button>
                    </DialogTrigger>
                    <DialogContent className="bg-white border-[#F0D5BA] rounded-3xl p-6 sm:p-8 shadow-xl">
                      <DialogHeader><DialogTitle className="text-xl font-bold text-[#1B3A47]">Add Problem Statement</DialogTitle>
                        <DialogDescription>Describe the challenge you want to solve. You can generate project ideas after saving it.</DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 pt-2 text-xs">
                        <div className="space-y-1.5">
                          <Label htmlFor="problem-title" className="text-sm font-semibold text-[#526672]">Title or description</Label>
                          <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" id="problem-title" required value={newProblemTitle} onChange={(e) => setNewProblemTitle(e.target.value)} placeholder="e.g. Build an AI-powered assistant" />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="problem-track" className="text-sm font-semibold text-[#526672]">Track (optional)</Label>
                          <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" id="problem-track" value={newProblemTrack} onChange={(e) => setNewProblemTrack(e.target.value)} placeholder="e.g. Web3, GenAI, Open Innovation" />
                        </div>
                        <Button disabled={!newProblemTitle.trim()} onClick={addProblemStatement} className={styles.primary+" w-full"}>Save Problem Statement</Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
              {problems.length > 0 ? (
                <div className="space-y-2.5">
                  {problems.map((ps) => (
                    <div key={ps.id} className="flex items-center gap-3 bg-[#FFF9F3] rounded-2xl px-4 py-3.5 text-sm border border-[#F0D5BA] transition-colors hover:border-[#F4A573]/50">
                      {ps.track && <span className="text-[#E07A3E] font-semibold text-xs whitespace-nowrap px-3 py-0.5 rounded-full bg-[#FFF0E6] border border-[#F4A573]/20">{ps.track}</span>}
                      <span className="text-[#1B3A47] font-medium flex-1 min-w-0 break-words">{ps.title}</span>
                      {isOwner && (
                        <button onClick={() => deleteProblemStatement(ps.id)} className="text-[#8C9BA8] hover:text-[#F5867B] hover:bg-[#FDE8E7] transition-colors p-1.5 shrink-0 rounded-full">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#8C9BA8] italic">No problem statements added yet.</p>
              )}
            </div>
          )}

          {/* AI Project Ideas */}
          <div id="project-ideas" className={`${panel} scroll-mt-20 p-5 sm:p-7`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-3">
                <div>
                  <h3 className="font-display text-lg text-[#1B3A47]">
                    AI Project Ideas
                  </h3>
                  <p className="text-xs text-[#526672]">GPT-OSS via Groq</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {generationCount > 0 && (
                  <span className="text-xs text-[#5C6B7A] px-3 py-1 rounded-full bg-[#FFE8D6] border border-[#F0D5BA] font-medium">
                    {generationCount}/3 used
                  </span>
                )}
                {problems.length > 0 ? (
                  <Button
                    size="sm"
                    onClick={generateIdeas}
                    disabled={generatingIdeas || generationCount >= 3}
                    className="gap-1.5 text-sm h-11 rounded-xl bg-[#1B3A47] hover:bg-[#305868] text-white font-bold shadow-sm disabled:opacity-60 px-4"
                  >
                    {generatingIdeas ? (
                      <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Brainstorming...</>
                    ) : generationCount >= 3 ? (
                      <>Limit Reached</>
                    ) : aiIdeas.length > 0 ? (
                      <><RefreshCw className="w-3.5 h-3.5" /> Regenerate</>
                    ) : (
                      ideasError ? "Try again" : "Generate Ideas"
                    )}
                  </Button>
                ) : null}
              </div>
            </div>

            {/* No problem statements message */}
            {problems.length === 0 && (
              <div className="rounded-xl bg-[#f4f7f3] px-4 py-5">

                <p className="text-sm font-semibold text-[#1B3A47] mb-1">Add problem statements first</p>
                <p className="text-sm text-[#5C6B7A]">{isOwner ? "Add a problem statement so the suggestions fit your event." : "Ask the workspace owner to add a problem statement for this event."}</p>
                {isOwner && <button className={styles.secondary+" mt-3"} onClick={()=>setShowAddProblem(true)}>Add a problem statement</button>}
              </div>
            )}

            {/* Error */}
            {ideasError && (
              <div role="alert" className="bg-[#FDE8E7] border border-[#F5867B]/30 rounded-2xl px-4 py-3 mb-4">
                <p className="text-sm text-[#8c2f20]">{ideasError}</p>
              </div>
            )}

            {/* Loading skeleton */}
            {generatingIdeas && (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="bg-[#FFF9F3] rounded-2xl p-5 border border-[#F0D5BA] animate-pulse">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-full bg-[#FFE8D6] shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 w-2/3 bg-[#FFE8D6] rounded-full" />
                        <div className="h-3 w-full bg-[#FFE8D6]/60 rounded-full" />
                        <div className="flex gap-2">
                          <div className="h-5 w-16 bg-[#FFE8D6] rounded-full" />
                          <div className="h-5 w-20 bg-[#FFE8D6] rounded-full" />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                <p className="text-center text-xs text-[#8C9BA8] font-medium animate-pulse">Brainstorming winning project ideas...</p>
              </div>
            )}

            {/* Idea cards */}
            {!generatingIdeas && aiIdeas.length > 0 && (
              <div className="space-y-3">
                {aiIdeas.map((idea, idx) => {
                  const difficultyColors: Record<string, string> = {
                    beginner: "bg-[#EAF3DE] text-[#2D5A27] border-[#9DB67A]/30",
                    intermediate: "bg-[#FFF0E6] text-[#E07A3E] border-[#F4A573]/30",
                    advanced: "bg-[#FDE8E7] text-[#C23B22] border-[#F5867B]/30",
                  };
                  return (
                    <div key={idx}
                      className="ht-in bg-[#FFF9F3] rounded-2xl p-5 border border-[#F0D5BA] hover:border-[#F4A573] transition-all shadow-sm"
                    >
                      <div className="flex items-start gap-3.5">
                        {/* Number badge */}
                        <div className="w-8 h-8 rounded-full bg-[#FFE8D6] flex items-center justify-center text-xs font-bold text-[#F4A573] shrink-0 border border-[#F0D5BA]">
                          {idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          {/* Title + tagline */}
                          <h4 className="text-base font-bold text-[#1B3A47] mb-1 leading-snug">{idea.title}</h4>
                          <p className="text-xs text-[#5C6B7A] mb-3 leading-relaxed">{idea.tagline}</p>

                          {/* Track */}
                          {idea.track && (
                            <div className="mb-2.5">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FFF0E6] text-[#E07A3E] border border-[#F4A573]/20">

                                {idea.track}
                              </span>
                            </div>
                          )}

                          {/* Tech stack pills */}
                          <div className="flex flex-wrap gap-1.5 mb-3">
                            {(idea.tech_stack || []).map((tech, ti) => (
                              <span
                                key={ti}
                                className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-white text-[#5C6B7A] border border-[#F0D5BA]"
                              >
                                {tech}
                              </span>
                            ))}
                          </div>

                          {/* Wow factor */}
                          {idea.wow_factor && (
                            <div className="flex items-start gap-2 mb-3 bg-white rounded-xl px-3.5 py-2.5 border border-[#F0D5BA]">

                              <p className="text-xs text-[#5C6B7A] leading-relaxed">{idea.wow_factor}</p>
                            </div>
                          )}

                          {/* Bottom row: difficulty + hours + save */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0D5BA]/60">
                            <div className="flex items-center gap-2">
                              <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${difficultyColors[idea.difficulty] || difficultyColors.intermediate}`}>
                                {idea.difficulty}
                              </span>
                              <span className="text-xs text-[#8C9BA8]">
                                ~{idea.feasibility_hours}h build time
                              </span>
                            </div>
                            <UseProjectIdea idea={idea} />
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => saveIdeaToNotes(idea, idx)}
                              disabled={savingNote}
                              className="h-8 text-xs gap-1.5 text-[#5C6B7A] hover:text-[#F4A573] hover:bg-[#FFE8D6] rounded-full px-3"
                            >
                              {savingIdeaIdx === idx ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Save className="w-3.5 h-3.5" />
                              )}
                              Save to Notes
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Empty state after load */}
            {!ideasError && !generatingIdeas && aiIdeas.length === 0 && problems.length > 0 && (
              <div className="rounded-xl bg-[#f4f7f3] px-4 py-5">

                <p className="text-sm font-bold text-[#1B3A47] mb-1">No ideas generated yet</p>
                <p className="text-xs text-[#5C6B7A]">Generate four ideas from the event name, prize and track titles. These details are shared with Groq.</p>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="intelligence" forceMount className="mt-5 data-[state=inactive]:hidden">
          <Intelligence key={hackathonId} workspace={hackathonId} append={summary => setDraft(current => {
            const existing = current ?? note?.content ?? "";
            return existing.includes(summary) ? existing : [existing, summary].filter(Boolean).join("\n\n");
          })} />
        </TabsContent>
        <TabsContent value="idea-check" forceMount className="mt-5 data-[state=inactive]:hidden">
          <IdeaCheck key={hackathonId} workspace={hackathonId} members={team.length} ideas={aiIdeas}
            append={summary => setDraft(current => {
              const existing = current ?? note?.content ?? "";
              return existing.includes(summary) ? existing : [existing, summary].filter(Boolean).join("\n\n");
            })} />
        </TabsContent>
        <TabsContent value="prizes" className="mt-5">
          <PrizeMatcher workspace={hackathonId} ideas={aiIdeas} />
        </TabsContent>
        {/* Checklist Tab */}
        <TabsContent value="checklist" className="mt-5 space-y-5">
          <Guardian key={hackathonId} workspace={hackathonId} />
          <div id="team-checklist" className="scroll-mt-20"><SubmissionChecklist hackathonId={hackathonId} /></div>
          {acceptingSubmission && <div className={styles.panel+" flex flex-wrap items-center justify-between gap-3"}>
            <div>
              <h3 className="font-display text-lg">Ready to submit?</h3>
              <p className="text-sm text-[#526672]">Send your project to the organizer, then record the confirmation here.</p>
            </div>
            <button className={styles.primary} onClick={()=>setPendingStage("submitted")}>Submission steps</button>
          </div>}
        </TabsContent>

        {/* Find Teammates Tab */}
        <TabsContent value="teammates" className="mt-5">
          <FindTeammates hackathonId={hackathonId} isOwner={isOwner} roles={ROLES}
            onInvited={async () => {
              const { data, error } = await supabase.rpc("pending_team_invites", { workspace: hackathonId });
              if (!error) setInvites(data || []);
            }} />
        </TabsContent>

        <TabsContent value="team" className="mt-5">
          <section className={`${styles.panel} space-y-5`}>
            <WorkspaceHeader title="Team members"
              subtitle={`${team.length}${max ? " of " + max : ""} member${(max || team.length) === 1 ? "" : "s"}${invites.length ? " · " + invites.length + " pending" : ""}`}
              action={isOwner && (
                <Dialog open={showAddMember} onOpenChange={setShowAddMember}>
                  <DialogTrigger asChild>
                    <button className={styles.primary} disabled={Boolean(max && team.length >= max)}>
                      <Plus size={17} />{max && team.length >= max ? "Team full" : "Add member"}
                    </button>
                  </DialogTrigger>
                  <DialogContent aria-describedby={undefined} className={`${styles.dialog} ${styles.panel}`}>
                    <DialogHeader><DialogTitle>Add team member</DialogTitle></DialogHeader>
                    <form className={styles.form} onSubmit={async e => {
                      e.preventDefault();
                      if (addingMember) return;
                      setAddingMember(true);
                      try { await addTeamMember(); }
                      catch { toast({ title: "Could not add member", variant: "destructive" }); }
                      finally { setAddingMember(false); }
                    }}>
                      <label>Name<input required className={styles.field} value={newMemberName} onChange={e => setNewMemberName(e.target.value)} placeholder="Member name" /></label>
                      <label>Role<select className={styles.field} value={newMemberRole} onChange={e => setNewMemberRole(e.target.value)}>
                        {ROLES.map(role => <option key={role}>{role}</option>)}
                      </select></label>
                      <div>
                        <label>Email (optional)<input type="email" className={styles.field} value={newMemberEmail} onChange={e => setNewMemberEmail(e.target.value)} placeholder="name@example.com" /></label>
                        <p className="mt-2 text-sm text-[#526672]">Enter an email to send an invitation. Leave it blank to add a name to the roster only.</p>
                      </div>
                      <button className={styles.primary} disabled={addingMember || !newMemberName.trim()}>
                        {addingMember ? "Saving…" : newMemberEmail.trim() ? "Send invitation" : "Save member"}
                      </button>
                    </form>
                  </DialogContent>
                </Dialog>
              )}
            />
            {team.length === 0 ? (
              <EmptyPanel title="No team members yet">
                {isOwner ? "Add collaborators by name or invite them by email." : "The workspace owner can invite members here."}
              </EmptyPanel>
            ) : (
              <ul className={styles.cards}>
                {team.map(m => (
                  <li key={m.id} className={`${styles.tile} flex flex-wrap items-center gap-3`}>
                    <div className="flex min-w-0 flex-[1_1_9rem] items-center gap-3">
                      <span className={styles.avatar} aria-hidden="true">{m.name.charAt(0).toUpperCase()}</span>
                      <div className="min-w-0">
                        <h3 className="font-bold">{m.name}</h3>
                        <p className="text-sm text-[#526672]">{m.role || "Member"}</p>
                      </div>
                    </div>
                    {isOwner && (
                      <div className="ml-auto flex">
                        <Dialog open={showEditMember && editMemberData?.id === m.id} onOpenChange={open => {
                          setEditMemberData(open ? { id: m.id, name: m.name, role: m.role || "Member" } : null);
                          setShowEditMember(open);
                        }}>
                          <DialogTrigger asChild>
                            <button className={styles.action} aria-label={`Edit ${m.name}`}><Pencil size={16} /></button>
                          </DialogTrigger>
                          <DialogContent aria-describedby={undefined} className={`${styles.panel} ${styles.dialog}`}>
                            <DialogHeader><DialogTitle>Edit team member</DialogTitle></DialogHeader>
                            <form className={styles.form} onSubmit={e => { e.preventDefault(); saveMemberEdit(); }}>
                              <label>Name<input required className={styles.field} value={editMemberData?.name || ""}
                                onChange={e => setEditMemberData(prev => prev && { ...prev, name: e.target.value })} /></label>
                              <label>Role<select className={styles.field} value={editMemberData?.role || ""}
                                onChange={e => setEditMemberData(prev => prev && { ...prev, role: e.target.value })}>
                                {Array.from(new Set([...ROLES, m.role || "Member"])).map(role => <option key={role}>{role}</option>)}
                              </select></label>
                              <button className={styles.primary} disabled={!editMemberData?.name.trim()}>Save changes</button>
                            </form>
                          </DialogContent>
                        </Dialog>
                        <button onClick={() => { if (confirm(`Remove ${m.name} from this team?`)) removeMember(m.id); }}
                          className={`${styles.action} ${styles.danger}`} aria-label={`Remove ${m.name}`}><Trash2 size={17} /></button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {!!invites.length && (
              <section className="border-t border-[#eee4db] pt-5">
                <h3 className="mb-3 font-display text-lg">Pending invitations</h3>
                <ul className={styles.cards}>
                  {invites.map(invite => (
                    <li key={invite.id} className={`${styles.tile} flex items-center gap-3`}>
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff2e6] text-[#854519]"><Send size={17} /></span>
                      <div className="min-w-0"><p className="text-sm font-bold">{invite.email || invite.name || "Teammate"}</p>
                        <p className="text-sm text-[#526672]">{invite.role || "Member"} · Pending</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </section>
        </TabsContent>

        <TabsContent value="progress" className="mt-5 space-y-4">
          <GithubProgress key={hackathonId+account} workspace={hackathonId} tasks={tasks}
            complete={async task => {
              const { data, error } = await supabase.from("tasks").update({ status: "submitted" })
                .eq("id", task.id).eq("hackathon_id", hackathonId)
                .eq("title", task.title).eq("status", task.status).select("id").maybeSingle();
              if (error) throw Error("Could not update the task. Please try again.");
              await fetchAll();
              if (!data) throw Error("This task changed. Review the updated board and try again.");
              toast({ title: "Task marked done" });
            }} />
          <section className={`${styles.panel} space-y-4`}>
            <WorkspaceHeader title="Task board" subtitle={`${submitted} of ${tasks.length} tasks done · Update the event stage separately.`}
              action={
                <Dialog open={showAddTask} onOpenChange={setShowAddTask}>
                  <DialogTrigger asChild>
                    <button className={styles.primary}><Plus size={17} />Add task</button>
                  </DialogTrigger>
                  <DialogContent aria-describedby={undefined} className={`${styles.panel} ${styles.dialog}`}>
                    <DialogHeader><DialogTitle>Add task</DialogTitle></DialogHeader>
                    <form className={styles.form} onSubmit={async e => {
                      e.preventDefault();
                      if (addingTask) return;
                      setAddingTask(true);
                      try { await addTask(); } finally { setAddingTask(false); }
                    }}>
                      <label>Task title<input required className={styles.field} value={newTaskTitle}
                        onChange={e => setNewTaskTitle(e.target.value)} placeholder="Prepare the demo" /></label>
                      <label>Stage<select className={styles.field} value={newTaskStatus} onChange={e => setNewTaskStatus(e.target.value)}>
                        {KANBAN_COLUMNS.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                      </select></label>
                      <label>Priority<select className={styles.field} value={newTaskPriority} onChange={e => setNewTaskPriority(e.target.value)}>
                        {Object.keys(priorities).map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
                      </select></label>
                      <button className={styles.primary} disabled={addingTask || !newTaskTitle.trim()}>{addingTask ? "Adding…" : "Save task"}</button>
                    </form>
                  </DialogContent>
                </Dialog>
              } />
            <Completion label="Tasks done" completed={submitted} total={tasks.length} />
          </section>

          <div className={styles.board}>
            {KANBAN_COLUMNS.map(({ key, label, color }) => {
              const column = tasks.filter(t => t.status === key);
              return (
                <section key={key} className={styles.column} aria-label={label}>
                  <h3 className="mb-3 flex items-center gap-2 px-1 text-sm font-bold">
                    <span className={`size-2 rounded-full ${color}`} />{label}
                    <span className="ml-auto rounded-lg bg-[#f6ece3] px-2 py-1 text-xs">{column.length}</span>
                  </h3>
                  <ul className="space-y-2.5">
                    {column.map(task => (
                      <li key={task.id} className="space-y-2 rounded-[14px] border border-[#eadfd6] bg-white p-3 shadow-sm">
                        <div className="flex items-center justify-between gap-1">
                          <span className={`${styles.tag} capitalize ${priorities[task.priority] || priorities.medium}`}>{task.priority || "medium"}</span>
                          <button className={`${styles.action} ${styles.danger}`} aria-label={`Delete ${task.title}`}
                            onClick={() => { if (confirm(`Delete task “${task.title}”?`)) deleteTask(task.id); }}><Trash2 size={16} /></button>
                        </div>
                        <p className="pb-1 text-[15px] font-bold leading-snug [overflow-wrap:anywhere]">{task.title}</p>
                        <select className={styles.field} aria-label={`Move ${task.title} to stage`}
                          value={task.status} onChange={e => moveTask(task.id, e.target.value)}>
                          {KANBAN_COLUMNS.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                        </select>
                      </li>
                    ))}
                  </ul>
                  <button onClick={() => { setNewTaskStatus(key); setShowAddTask(true); }}
                    className="mt-2 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[12px] border border-dashed border-[#cdb7a7] text-sm font-semibold text-[#526672] hover:bg-white"
                    aria-label={`Add task to ${label}`}><Plus size={15} />Add task</button>
                </section>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="pitch" forceMount className="mt-5 data-[state=inactive]:hidden">
          <PitchSimulator key={hackathonId} workspace={hackathonId} active={activeTab === "pitch"} />
        </TabsContent>
        <TabsContent value="passport" forceMount className="mt-5 data-[state=inactive]:hidden">
          <Passport key={hackathonId} workspace={hackathonId} active={activeTab === "passport"} event={hackathon.name} stage={hackathon.status} />
        </TabsContent>
        <TabsContent value="notes" className="mt-5">
          <section className={`${styles.panel} space-y-5`}>
            <WorkspaceHeader title="Workspace notes" subtitle="Everyone in this workspace can read and edit these notes."
              action={<button onClick={() => saveNote()} disabled={savingNote || !dirty} className={styles.primary}>
                {savingNote ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                {savingNote ? "Saving…" : "Save notes"}
              </button>} />
            <div className="overflow-hidden rounded-[16px] border border-[#dcdedb] focus-within:border-[#205673] focus-within:ring-2 focus-within:ring-[#205673]">
              <textarea value={noteContent} aria-label="Workspace notes" aria-describedby="note-status"
                onChange={e => setDraft(e.target.value)}
                onKeyDown={e => {
                  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
                    e.preventDefault();
                    if (!savingNote && dirty) saveNote();
                  }
                }}
                placeholder="Capture decisions, useful links and next steps…"
                className="block min-h-[19rem] w-full resize-y bg-[#fffdfa] p-4 text-base leading-7 text-[#1b3a47] placeholder:text-[#64757b] sm:p-6" />
              <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eee4db] px-4 py-3 text-sm text-[#526672]">
                <span id="note-status" role="status" className={dirty ? "font-semibold text-[#924417]" : ""}>
                  {savingNote ? "Saving…" : dirty ? "Unsaved changes" : note ? `Saved ${new Date(note.updated_at).toLocaleString()}` : "No notes saved yet"}
                </span>
                <span>{words} {words === 1 ? "word" : "words"}</span>
              </footer>
            </div>
            <p className="text-sm text-[#526672]">Press Ctrl+S or ⌘S to save. Keep passwords and API keys out of shared notes.</p>
          </section>
        </TabsContent>
      </Tabs>
    </div>
    </ProjectProvider>
  );
}
