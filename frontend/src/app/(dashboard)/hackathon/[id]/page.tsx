"use client";

import { safeWebUrl } from "@/lib/urls";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import CountdownTimer from "@/components/countdown-timer";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { formatDate, daysUntil, getStatusColor, getPlatformColor, getPriorityColor, getCountdownClass } from "@/lib/utils";
import {
  ArrowLeft,
  Calendar,
  Trophy,
  Users,
  Clock,
  ExternalLink,
  Trash2,
  Plus,
  GripVertical,
  FileText,
  Loader2,
  Edit,
  Pencil,
  Sparkles,
  RefreshCw,
  Save,
  Zap,
  Brain,
  Lightbulb,
  Play,
  Flag,
  ClipboardCheck,
  Send,
  Award,
} from "lucide-react";
import { motion } from "framer-motion";
import SubmissionChecklist from "@/components/submission-checklist";
import FindTeammates from "@/components/find-teammates";
import { HackathonPipeline, PipelineStatus } from "@/components/hackathon-pipeline";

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
  email: string;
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
  { key: "idea", label: "💡 Idea" },
  { key: "design", label: "🎨 Design" },
  { key: "building", label: "🔨 Building" },
  { key: "testing", label: "🧪 Testing" },
  { key: "submitted", label: "🚀 Submitted" },
];

const ROLES = ["Leader", "Developer", "Designer", "ML Engineer", "Data Scientist", "DevOps", "Presenter"];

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
  const [now] = useState(Date.now);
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
  const [noteContent, setNoteContent] = useState("");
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

    setIsOwner(ownerAccess);

    const [teamRes, taskRes, psRes, noteRes, inviteRes] = await Promise.all([
      supabase.from("team_members").select("*").eq("hackathon_id", hackathonId),
      supabase.from("tasks").select("*").eq("hackathon_id", hackathonId).order("position"),
      supabase.from("problem_statements").select("*").eq("hackathon_id", hackathonId),
      supabase.from("notes").select("*").eq("hackathon_id", hackathonId).limit(1),
      ownerAccess
        ? supabase.from("team_invites").select("id, email, role, status, created_at").eq("hackathon_id", hackathonId).eq("status", "pending")
        : Promise.resolve({ data: [], error: null } as any),
    ]);

    setHackathon(hackathonData);
    setTeam(teamRes.data || []);
    setTasks(taskRes.data || []);
    setProblems(psRes.data || []);
    setInvites((inviteRes.data || []) as TeamInvite[]);
    if (noteRes.data && noteRes.data.length > 0) {
      setNote(noteRes.data[0]);
      setNoteContent(noteRes.data[0].content);
    }
    setLoading(false);
  }, [hackathonId, router, toast]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- State is populated after the asynchronous session and data requests.
  useEffect(() => { fetchAll(); }, [fetchAll]);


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
      await supabase.from("team_members").insert({
        hackathon_id: hackathonId,
        name: newMemberName,
        email: null,
        role: newMemberRole,
      });
      toast({ title: "Member added" });
    }

    setNewMemberName(""); setNewMemberEmail(""); setNewMemberRole("Developer");
    setShowAddMember(false);
    fetchAll();
  };

  const removeMember = async (id: string) => {
    if (!isOwner) return;
    await supabase.from("team_members").delete().eq("id", id);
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
    await supabase.from("tasks").update({ status: newStatus }).eq("id", taskId);
    fetchAll();
  };

  const deleteTask = async (taskId: string) => {
    await supabase.from("tasks").delete().eq("id", taskId);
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

  const saveNote = async () => {
    setSavingNote(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSavingNote(false); return; }
    const result = note
      ? await supabase.from("notes").update({ content: noteContent, updated_at: new Date().toISOString() }).eq("id", note.id).select().single()
      : await supabase.from("notes").insert({ hackathon_id: hackathonId, user_id: user.id, content: noteContent }).select().single();
    if (result.error) {
      setSavingNote(false);
      toast({ title: "Could not save note", variant: "destructive" });
      return;
    }
    setNote(result.data);
    setSavingNote(false);
    toast({ title: "Note saved" });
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
    setNoteContent(newContent);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSavingIdeaIdx(null); return; }
    if (note) {
      await supabase.from("notes").update({ content: newContent, updated_at: new Date().toISOString() }).eq("id", note.id);
    } else {
      const { data } = await supabase.from("notes").insert({
        hackathon_id: hackathonId, user_id: user.id, content: newContent,
      }).select().single();
      if (data) setNote(data);
    }
    setSavingIdeaIdx(null);
    toast({ title: "Idea saved to notes!", description: `"${idea.title}" added to your notes.` });
  };

  const updateHackathonStatus = async (statusData: { status: PipelineStatus; won?: boolean; placement?: string }) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
    
    // Optimistic update
    setHackathon(prev => prev ? { ...prev, ...statusData } : null);

    try {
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
      toast({ title: "Status updated", description: `Hackathon marked as ${statusData.status}` });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
      fetchAll(); // Revert
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--purple-primary)]" />
      </div>
    );
  }

  if (!hackathon) {
    return <div className="text-center py-20 text-[#7A8099]">Hackathon not found.</div>;
  }

  const daysLeft = daysUntil(hackathon.submission_deadline);
  const countdownClass = getCountdownClass(hackathon.submission_deadline);
  const taskProgress = tasks.length > 0
    ? Math.round((tasks.filter((t) => t.status === "submitted").length / tasks.length) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <HackathonPipeline 
        currentStatus={hackathon.status as PipelineStatus} 
        onUpdate={updateHackathonStatus} 
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="flex items-start gap-4 shrink-0 max-w-full">
          <Link href="/dashboard" className="p-2.5 rounded-full bg-white text-[#5C6B7A] hover:text-[#1B3A47] hover:bg-[#FFF5EA] mt-1 shrink-0 border border-[#F0D5BA] transition-all shadow-sm">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-2">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#1B3A47] font-display break-words line-clamp-2 leading-tight">
                {hackathon.name}
              </h1>
              <span className={`px-3 py-1 rounded-full text-xs font-semibold border flex items-center gap-1.5 ${getStatusColor(hackathon.status)}`}>
                {hackathon.status === "active" && (
                  <span className="w-2 h-2 rounded-full bg-[#9DB67A] animate-pulse" />
                )}
                {hackathon.status}
              </span>
              {hackathon.platform && (
                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getPlatformColor(hackathon.platform)}`}>
                  {hackathon.platform}
                </span>
              )}
            </div>
            {hackathon.url && (
              <a href={safeWebUrl(hackathon.url)} target="_blank" rel="noopener noreferrer" className="text-xs text-[#F4A573] hover:text-[#E07A3E] hover:underline flex items-center gap-1 font-medium transition-colors">
                <span>{hackathon.url.replace(/https?:\/\//, "").slice(0, 50)}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
        {isOwner && (
          <div className="flex items-center gap-2 flex-wrap justify-end">
            <Dialog open={showEditHackathon} onOpenChange={setShowEditHackathon}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" onClick={() => setEditHackathonData({ name: hackathon.name, url: hackathon.url, start_date: hackathon.start_date, end_date: hackathon.end_date, registration_deadline: hackathon.registration_deadline, submission_deadline: hackathon.submission_deadline, team_size_min: hackathon.team_size_min, team_size_max: hackathon.team_size_max, prize_pool: hackathon.prize_pool, description: hackathon.description })} className="gap-1.5 text-xs rounded-full border-[#F0D5BA] bg-white hover:bg-[#FFF5EA] text-[#5C6B7A] hover:text-[#1B3A47] transition-colors shadow-sm">
                  <Edit className="w-3.5 h-3.5 text-[#F4A573]" /> Edit
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-white border-[#F0D5BA] max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 sm:p-8 shadow-xl">
                <DialogHeader><DialogTitle className="text-xl font-bold text-[#1B3A47]">Edit Hackathon</DialogTitle></DialogHeader>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 text-xs">
                  <div className="space-y-1.5">
                    <Label className="text-[#1B3A47] text-xs font-semibold">Name</Label>
                    <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" value={editHackathonData.name || ""} onChange={(e) => setEditHackathonData({...editHackathonData, name: e.target.value})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[#1B3A47] text-xs font-semibold">URL</Label>
                    <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" value={editHackathonData.url || ""} onChange={(e) => setEditHackathonData({...editHackathonData, url: e.target.value})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[#5C6B7A] text-xs font-semibold">Start Date</Label>
                    <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" type="date" value={editHackathonData.start_date?.split("T")[0] || ""} onChange={(e) => setEditHackathonData({...editHackathonData, start_date: e.target.value || null})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[#5C6B7A] text-xs font-semibold">End Date</Label>
                    <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" type="date" value={editHackathonData.end_date?.split("T")[0] || ""} onChange={(e) => setEditHackathonData({...editHackathonData, end_date: e.target.value || null})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[#5C6B7A] text-xs font-semibold">Registration Deadline</Label>
                    <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" type="date" value={editHackathonData.registration_deadline?.split("T")[0] || ""} onChange={(e) => setEditHackathonData({...editHackathonData, registration_deadline: e.target.value || null})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[#5C6B7A] text-xs font-semibold">Submission Deadline</Label>
                    <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" type="date" value={editHackathonData.submission_deadline?.split("T")[0] || ""} onChange={(e) => setEditHackathonData({...editHackathonData, submission_deadline: e.target.value || null})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[#5C6B7A] text-xs font-semibold">Team Size Min</Label>
                    <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" type="number" value={editHackathonData.team_size_min || 1} onChange={(e) => setEditHackathonData({...editHackathonData, team_size_min: parseInt(e.target.value) || 1})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[#5C6B7A] text-xs font-semibold">Team Size Max</Label>
                    <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" type="number" value={editHackathonData.team_size_max || 4} onChange={(e) => setEditHackathonData({...editHackathonData, team_size_max: parseInt(e.target.value) || 4})} />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-[#5C6B7A] text-xs font-semibold">Prize Pool</Label>
                    <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" value={editHackathonData.prize_pool || ""} onChange={(e) => setEditHackathonData({...editHackathonData, prize_pool: e.target.value})} />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-[#5C6B7A] text-xs font-semibold">Description</Label>
                    <textarea 
                      className="w-full bg-[#FFF9F3] border border-[#F0D5BA] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#F4A573] min-h-[100px] text-[#1B3A47] resize-none"
                      value={editHackathonData.description || ""} 
                      onChange={(e) => setEditHackathonData({...editHackathonData, description: e.target.value})} 
                    />
                  </div>
                  <Button onClick={saveHackathonDetails} className="sm:col-span-2 w-full mt-2 bg-[#F4A573] hover:bg-[#F2945B] text-white font-semibold rounded-full h-10 shadow-sm">Save Changes</Button>
                </div>
              </DialogContent>
            </Dialog>
            <Button variant="outline" size="sm" onClick={handleDelete} className="text-xs text-[#F5867B] border-[#F5867B]/30 bg-white hover:bg-[#FDE8E7] rounded-full gap-1">
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </Button>
          </div>
        )}
      </div>

      {/* Countdown Bar */}
      {daysLeft !== null && (
        <div className="rounded-2xl p-4 sm:p-5 border border-[#F0D5BA] bg-white shadow-sm flex items-center gap-4">
          <div className="w-10 h-10 rounded-full bg-[#FFE8D6] flex items-center justify-center shrink-0 border border-[#F0D5BA]">
            <Clock className="w-5 h-5 text-[#F4A573]" />
          </div>
          <div className="flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8C9BA8] mb-0.5">Submission Deadline</p>
            <p className={`text-xl font-bold ${countdownClass}`}>
              {daysLeft > 0 ? `${daysLeft} days remaining` : daysLeft === 0 ? "Due today!" : "Deadline passed"}
            </p>
          </div>
          <div className="text-right text-xs text-[#5C6B7A] font-medium hidden sm:block pt-4">
            {formatDate(hackathon.submission_deadline)}
          </div>
        </div>
      )}

      {/* Tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <div className="w-full overflow-x-auto pb-1 no-scrollbar">
          <TabsList className="bg-[#FFE8D6] p-1.5 rounded-full border border-[#F0D5BA] flex w-max sm:w-auto h-auto min-h-11">
            <TabsTrigger value="overview" className="data-[state=active]:bg-white data-[state=active]:text-[#1B3A47] data-[state=active]:shadow-sm rounded-full px-5 py-2 text-xs font-semibold text-[#5C6B7A] transition-all">Overview</TabsTrigger>
            <TabsTrigger value="checklist" className="data-[state=active]:bg-white data-[state=active]:text-[#1B3A47] data-[state=active]:shadow-sm rounded-full px-5 py-2 text-xs font-semibold text-[#5C6B7A] transition-all">Checklist</TabsTrigger>
            <TabsTrigger value="teammates" className="data-[state=active]:bg-white data-[state=active]:text-[#1B3A47] data-[state=active]:shadow-sm rounded-full px-5 py-2 text-xs font-semibold text-[#5C6B7A] transition-all">Find Teammates</TabsTrigger>
            <TabsTrigger value="team" className="data-[state=active]:bg-white data-[state=active]:text-[#1B3A47] data-[state=active]:shadow-sm rounded-full px-5 py-2 text-xs font-semibold text-[#5C6B7A] transition-all">Team ({team.length})</TabsTrigger>
            <TabsTrigger value="progress" className="data-[state=active]:bg-white data-[state=active]:text-[#1B3A47] data-[state=active]:shadow-sm rounded-full px-5 py-2 text-xs font-semibold text-[#5C6B7A] transition-all">Progress</TabsTrigger>
            <TabsTrigger value="notes" className="data-[state=active]:bg-white data-[state=active]:text-[#1B3A47] data-[state=active]:shadow-sm rounded-full px-5 py-2 text-xs font-semibold text-[#5C6B7A] transition-all">Notes</TabsTrigger>
          </TabsList>
        </div>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6 mt-6">
          {/* Banner */}
          {hackathon.banner_url && (
            <div className="rounded-3xl overflow-hidden h-48 sm:h-56 border border-[#F0D5BA] shadow-sm">
              <img src={hackathon.banner_url} alt={hackathon.name} loading="lazy" className="w-full h-full object-cover" />
            </div>
          )}

          {/* Description */}
          {hackathon.resource_links?.length ? <section><h3 className="font-bold">Event resources</h3><ul>{hackathon.resource_links.filter(link => safeWebUrl(link.url)).map(link => <li key={link.url}><a className="underline" href={safeWebUrl(link.url)} target="_blank" rel="noopener noreferrer">{link.text || link.url}</a></li>)}</ul></section> : null}
          {hackathon.description && (
            <div className="rounded-3xl p-6 sm:p-7 border border-[#F0D5BA] bg-white shadow-sm">
              <h3 className="text-sm font-bold text-[#1B3A47] mb-3">
                About the Event
              </h3>
              <p className="text-sm leading-relaxed text-[#5C6B7A] whitespace-pre-wrap">{hackathon.description}</p>
            </div>
          )}

          {/* Live Timeline */}
          <div className="rounded-3xl p-6 sm:p-7 border border-[#F0D5BA] bg-white shadow-sm">
            <h3 className="text-sm font-bold text-[#1B3A47] mb-4">
              Event Timeline
            </h3>
            <div className="space-y-2.5">
              {[
                { label: "Start Date", date: hackathon.start_date, Icon: Play },
                { label: "Registration Deadline", date: hackathon.registration_deadline, Icon: ClipboardCheck },
                { label: "End Date", date: hackathon.end_date, Icon: Flag },
                { label: "Submission Deadline", date: hackathon.submission_deadline, Icon: Send },
                { label: "Results", date: hackathon.result_date, Icon: Award },
              ]
                .filter((d) => d.date)
                .sort((a, b) => {
                  const aDiff = Math.abs(new Date(a.date!).getTime() - now);
                  const bDiff = Math.abs(new Date(b.date!).getTime() - now);
                  return aDiff - bDiff;
                })
                .map((d) => {
                  const isPast = new Date(d.date!).getTime() < now;
                  return (
                    <div
                      key={d.label}
                      className={`flex items-center gap-3 bg-[#FFF9F3] rounded-2xl px-4 py-3 border border-[#F0D5BA] transition-colors hover:border-[#F4A573]/50 ${isPast ? "opacity-60" : ""}`}
                    >
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border ${isPast ? "bg-white border-[#F0D5BA]" : "bg-[#FFE8D6] border-[#F0D5BA]"}`}>
                        <d.Icon className={`w-4 h-4 ${isPast ? "text-[#8C9BA8]" : "text-[#F4A573]"}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-xs font-semibold ${isPast ? "text-[#8C9BA8]" : "text-[#5C6B7A]"}`}>{d.label}</p>
                        <p className={`text-sm font-bold ${isPast ? "text-[#8C9BA8] line-through" : "text-[#1B3A47]"}`}>{formatDate(d.date)}</p>
                      </div>
                      <CountdownTimer deadline={d.date} compact />
                    </div>
                  );
                })}
              {/* Show dates with no value */}
              {[
                { label: "Start Date", date: hackathon.start_date },
                { label: "Registration", date: hackathon.registration_deadline },
                { label: "End Date", date: hackathon.end_date },
                { label: "Submission", date: hackathon.submission_deadline },
                { label: "Results", date: hackathon.result_date },
              ].filter((d) => !d.date).length > 0 && (
                <p className="text-xs text-[#8C9BA8] text-right pt-2">
                  {[
                    { label: "Start Date", date: hackathon.start_date },
                    { label: "Registration", date: hackathon.registration_deadline },
                    { label: "End Date", date: hackathon.end_date },
                    { label: "Submission", date: hackathon.submission_deadline },
                    { label: "Results", date: hackathon.result_date },
                  ].filter((d) => !d.date).map((d) => d.label).join(", ")} — TBD
                </p>
              )}
            </div>
          </div>

          {/* Prizes & Team Size */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {hackathon.prize_pool && (
              <div className="rounded-3xl p-6 border border-[#F0D5BA] bg-white shadow-sm">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#8C9BA8] mb-2">
                  Prize Pool
                </h3>
                <p className="text-2xl sm:text-3xl font-bold text-[#E07A3E] font-display">{hackathon.prize_pool}</p>
              </div>
            )}
            <div className="rounded-3xl p-6 border border-[#F0D5BA] bg-white shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#8C9BA8] mb-2">
                Team Size
              </h3>
              <p className="text-2xl sm:text-3xl font-bold text-[#1B3A47] font-display">
                {hackathon.team_size_max ? `${hackathon.team_size_min ?? 1}–${hackathon.team_size_max} members` : hackathon.team_size_min ? `At least ${hackathon.team_size_min} members` : "Not specified"}
              </p>
            </div>
          </div>

          {/* Problem Statements */}
          {(problems.length > 0 || isOwner) && (
            <div className="rounded-3xl p-6 sm:p-7 border border-[#F0D5BA] bg-white shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-[#1B3A47]">
                  Problem Statements & Tracks
                </h3>
                {isOwner && (
                  <Dialog open={showAddProblem} onOpenChange={setShowAddProblem}>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="ghost" className="h-8 text-xs gap-1.5 font-semibold text-[#F4A573] hover:text-[#E07A3E] hover:bg-[#FFE8D6] rounded-full px-3 border border-[#F0D5BA]"><Plus className="w-3.5 h-3.5"/> Add</Button>
                    </DialogTrigger>
                    <DialogContent className="bg-white border-[#F0D5BA] rounded-3xl p-6 sm:p-8 shadow-xl">
                      <DialogHeader><DialogTitle className="text-xl font-bold text-[#1B3A47]">Add Problem Statement</DialogTitle></DialogHeader>
                      <div className="space-y-4 pt-2 text-xs">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-semibold text-[#1B3A47]">Title / Description *</Label>
                          <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" value={newProblemTitle} onChange={(e) => setNewProblemTitle(e.target.value)} placeholder="e.g. Build an AI-powered assistant" />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-semibold text-[#1B3A47]">Track (Optional)</Label>
                          <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" value={newProblemTrack} onChange={(e) => setNewProblemTrack(e.target.value)} placeholder="e.g. Web3, GenAI, Open Innovation" />
                        </div>
                        <Button onClick={addProblemStatement} className="w-full bg-[#F4A573] hover:bg-[#F2945B] text-white font-semibold rounded-full h-10 shadow-sm mt-2">Save Problem Statement</Button>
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
          <div className="rounded-3xl p-6 sm:p-7 border border-[#F0D5BA] bg-white shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#FFE8D6] flex items-center justify-center border border-[#F0D5BA]">
                  <Brain className="w-5 h-5 text-[#F4A573]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#1B3A47]">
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
                      <><Sparkles className="w-3.5 h-3.5" /> {ideasError ? "Try again" : "Generate Ideas"}</>
                    )}
                  </Button>
                ) : null}
              </div>
            </div>

            {/* No problem statements message */}
            {problems.length === 0 && (
              <div className="text-center py-10 bg-[#FFF9F3] rounded-2xl border border-[#F0D5BA]">
                <Lightbulb className="w-10 h-10 text-[#D5C2AF] mx-auto mb-2" />
                <p className="text-sm font-semibold text-[#1B3A47] mb-1">Add problem statements first</p>
                <p className="text-xs text-[#5C6B7A]">AI uses your hackathon tracks to brainstorm tailor-made project ideas.</p>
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
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.1, duration: 0.3 }}
                      className="bg-[#FFF9F3] rounded-2xl p-5 border border-[#F0D5BA] hover:border-[#F4A573] transition-all shadow-sm"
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
                                <Zap className="w-3 h-3" />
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
                              <Sparkles className="w-4 h-4 text-[#F4A573] mt-0.5 shrink-0" />
                              <p className="text-xs text-[#5C6B7A] leading-relaxed">{idea.wow_factor}</p>
                            </div>
                          )}

                          {/* Bottom row: difficulty + hours + save */}
                          <div className="flex items-center justify-between pt-1 border-t border-[#F0D5BA]/60">
                            <div className="flex items-center gap-2">
                              <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${difficultyColors[idea.difficulty] || difficultyColors.intermediate}`}>
                                {idea.difficulty}
                              </span>
                              <span className="text-xs text-[#8C9BA8]">
                                ~{idea.feasibility_hours}h build time
                              </span>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => saveIdeaToNotes(idea, idx)}
                              disabled={savingIdeaIdx === idx}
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
                    </motion.div>
                  );
                })}
              </div>
            )}

            {/* Empty state after load */}
            {!ideasError && !generatingIdeas && aiIdeas.length === 0 && problems.length > 0 && (
              <div className="text-center py-10 bg-[#FFF9F3] rounded-2xl border border-[#F0D5BA]">
                <Sparkles className="w-10 h-10 text-[#D5C2AF] mx-auto mb-2" />
                <p className="text-sm font-bold text-[#1B3A47] mb-1">No ideas generated yet</p>
                <p className="text-xs text-[#5C6B7A]">Generate four ideas from the event name, prize and track titles. These details are shared with Groq.</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Checklist Tab */}
        <TabsContent value="checklist" className="mt-6">
          <SubmissionChecklist hackathonId={hackathonId} />
        </TabsContent>

        {/* Find Teammates Tab */}
        <TabsContent value="teammates" className="mt-6">
          <FindTeammates hackathonId={hackathonId} />
        </TabsContent>

        {/* Team Tab */}
        <TabsContent value="team" className="space-y-4 mt-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <h3 className="text-sm font-bold text-[#1B3A47]">
                Team Members
              </h3>
              <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${
                team.length >= (hackathon?.team_size_max || 4)
                  ? 'bg-[#FDE8E7] text-[#C23B22] border-[#F5867B]/30'
                  : 'bg-[#FFE8D6] text-[#E07A3E] border-[#F0D5BA]'
              }`}>
                {team.length}/{hackathon?.team_size_max || 4}
              </span>
            </div>
            <Dialog open={showAddMember} onOpenChange={setShowAddMember}>
              <DialogTrigger asChild>
                <Button
                  size="sm"
                  className="gap-1.5 text-xs h-9 rounded-full bg-[#F4A573] hover:bg-[#F2945B] text-white font-medium shadow-sm px-4"
                  disabled={!isOwner || team.length >= (hackathon?.team_size_max || 4)}
                >
                  <Plus className="w-3.5 h-3.5" />
                  {!isOwner ? 'Owner Only' : team.length >= (hackathon?.team_size_max || 4) ? 'Team Full' : 'Add Member'}
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-white border-[#F0D5BA] rounded-3xl p-6 sm:p-8 shadow-xl">
                <DialogHeader><DialogTitle className="text-xl font-bold text-[#1B3A47]">Add Team Member</DialogTitle></DialogHeader>
                <div className="space-y-4 pt-2 text-xs">
                  <div className="space-y-1.5">
                    <Label className="text-[#1B3A47] text-xs font-semibold">Name *</Label>
                    <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" value={newMemberName} onChange={(e) => setNewMemberName(e.target.value)} placeholder="Member name" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[#1B3A47] text-xs font-semibold">Email</Label>
                    <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" value={newMemberEmail} onChange={(e) => setNewMemberEmail(e.target.value)} placeholder="member@email.com (sends invite)" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[#1B3A47] text-xs font-semibold">Role</Label>
                    <Select value={newMemberRole} onValueChange={setNewMemberRole}>
                      <SelectTrigger className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] rounded-xl"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-white border-[#F0D5BA] rounded-xl">
                        {ROLES.map((r) => <SelectItem key={r} value={r} className="hover:bg-[#FFF5EA] text-[#1B3A47]">{r}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button onClick={addTeamMember} className="w-full bg-[#F4A573] hover:bg-[#F2945B] text-white font-semibold rounded-full h-10 shadow-sm mt-2">Save Member</Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {team.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-3xl border border-[#F0D5BA] p-8">
              <Users className="w-12 h-12 text-[#D5C2AF] mx-auto mb-3" />
              <p className="text-sm font-semibold text-[#1B3A47] mb-1">No team members yet</p>
              <p className="text-xs text-[#5C6B7A]">Add your collaborators or send invitations to join your workspace.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {team.map((m) => (
                <div key={m.id} className="rounded-2xl p-4 flex items-center gap-3.5 border border-[#F0D5BA] bg-white shadow-sm hover:border-[#F4A573] transition-all">
                  <div className="w-10 h-10 rounded-full bg-[#FFE8D6] flex items-center justify-center text-sm font-bold text-[#F4A573] shrink-0 border border-[#F0D5BA]">
                    {m.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-[#1B3A47] truncate">{m.name}</p>
                    <p className="text-xs font-medium text-[#5C6B7A]">{m.role}</p>
                  </div>
                  {isOwner && (
                    <div className="flex items-center gap-1 shrink-0">
                      <Dialog open={showEditMember && editMemberData?.id === m.id} onOpenChange={(open) => {
                        if (open) {
                          setEditMemberData({ id: m.id, name: m.name, role: m.role || "Member" });
                          setShowEditMember(true);
                        } else {
                          setShowEditMember(false);
                          setEditMemberData(null);
                        }
                      }}>
                        <DialogTrigger asChild>
                          <button className="text-[#8C9BA8] hover:text-[#1B3A47] hover:bg-[#FFF5EA] transition-colors p-2 rounded-full">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </DialogTrigger>
                        <DialogContent className="bg-white border-[#F0D5BA] rounded-3xl p-6 sm:p-8 shadow-xl">
                          <DialogHeader><DialogTitle className="text-xl font-bold text-[#1B3A47]">Edit Member</DialogTitle></DialogHeader>
                          <div className="space-y-4 pt-2 text-xs">
                            <div className="space-y-1.5">
                              <Label className="text-[#1B3A47] text-xs font-semibold">Name *</Label>
                              <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" value={editMemberData?.name || ""} onChange={(e) => setEditMemberData(prev => prev ? {...prev, name: e.target.value} : null)} placeholder="Name" />
                            </div>
                            <div className="space-y-1.5">
                              <Label className="text-[#1B3A47] text-xs font-semibold">Role</Label>
                              <Select value={editMemberData?.role || ""} onValueChange={(val) => setEditMemberData(prev => prev ? {...prev, role: val} : null)}>
                                <SelectTrigger className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] rounded-xl"><SelectValue /></SelectTrigger>
                                <SelectContent className="bg-white border-[#F0D5BA] rounded-xl">
                                  {ROLES.map((r) => <SelectItem key={r} value={r} className="hover:bg-[#FFF5EA] text-[#1B3A47]">{r}</SelectItem>)}
                                  <SelectItem value="Member" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Member</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <Button onClick={saveMemberEdit} className="w-full bg-[#F4A573] hover:bg-[#F2945B] text-white font-semibold rounded-full h-10 shadow-sm mt-2">Save Changes</Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                      <button onClick={() => removeMember(m.id)} className="text-[#8C9BA8] hover:text-[#F5867B] hover:bg-[#FDE8E7] transition-colors p-2 rounded-full">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {invites.length > 0 && (
            <div className="mt-8 pt-6 border-t border-[#F0D5BA]">
              <h4 className="text-sm font-bold text-[#1B3A47] mb-3">
                Pending Invitations
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {invites.map((invite) => (
                  <div key={invite.id} className="rounded-2xl p-3.5 border border-[#F0D5BA] bg-white flex items-center justify-between shadow-sm">
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-semibold text-[#1B3A47] truncate">{invite.email}</p>
                      <p className="text-[11px] text-[#8C9BA8] mt-0.5">{invite.role || "Member"} · Pending</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* Progress Tab — Kanban */}
        <TabsContent value="progress" className="space-y-4 mt-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-4">
              <h3 className="text-sm font-bold text-[#1B3A47]">
                Progress Tracker
              </h3>
              <div className="flex items-center gap-2 text-xs text-[#5C6B7A] bg-white px-3 py-1.5 rounded-full border border-[#F0D5BA] shadow-sm font-medium">
                <Progress value={taskProgress} className="w-24 sm:w-32 h-2 bg-[#FFE8D6] [&>div]:bg-[#F4A573]" />
                <span>{taskProgress}%</span>
              </div>
            </div>
            <Dialog open={showAddTask} onOpenChange={setShowAddTask}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1.5 text-xs h-9 rounded-full bg-[#F4A573] hover:bg-[#F2945B] text-white font-medium shadow-sm px-4">
                  <Plus className="w-3.5 h-3.5" /> Add Task
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-white border-[#F0D5BA] rounded-3xl p-6 sm:p-8 shadow-xl">
                <DialogHeader><DialogTitle className="text-xl font-bold text-[#1B3A47]">Add Task</DialogTitle></DialogHeader>
                <div className="space-y-4 pt-2 text-xs">
                  <div className="space-y-1.5">
                    <Label className="text-[#1B3A47] text-xs font-semibold">Title *</Label>
                    <Input className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-[#1B3A47] rounded-xl" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} placeholder="Task title" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[#1B3A47] text-xs font-semibold">Column</Label>
                    <Select value={newTaskStatus} onValueChange={setNewTaskStatus}>
                      <SelectTrigger className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] rounded-xl"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-white border-[#F0D5BA] rounded-xl">
                        {KANBAN_COLUMNS.map((c) => <SelectItem key={c.key} value={c.key} className="hover:bg-[#FFF5EA] text-[#1B3A47]">{c.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[#1B3A47] text-xs font-semibold">Priority</Label>
                    <Select value={newTaskPriority} onValueChange={setNewTaskPriority}>
                      <SelectTrigger className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] rounded-xl"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-white border-[#F0D5BA] rounded-xl">
                        <SelectItem value="low" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Low</SelectItem>
                        <SelectItem value="medium" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Medium</SelectItem>
                        <SelectItem value="high" className="hover:bg-[#FFF5EA] text-[#1B3A47]">High</SelectItem>
                        <SelectItem value="urgent" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button onClick={addTask} className="w-full bg-[#F4A573] hover:bg-[#F2945B] text-white font-semibold rounded-full h-10 shadow-sm mt-2">Save Task</Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* Kanban Board */}
          <div className="flex gap-4 overflow-x-auto pb-4">
            {KANBAN_COLUMNS.map((col) => {
              const colTasks = tasks.filter((t) => t.status === col.key);
              return (
                <div key={col.key} className="flex-shrink-0 w-72 bg-[#FFF9F3] border border-[#F0D5BA] rounded-3xl p-3.5">
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#F0D5BA]">
                    <span className="text-xs font-bold text-[#1B3A47]">{col.label}</span>
                    <span className="text-xs font-semibold text-[#E07A3E] bg-[#FFE8D6] px-2.5 py-0.5 rounded-full border border-[#F0D5BA]">{colTasks.length}</span>
                  </div>
                  <div className="space-y-3 min-h-[200px]">
                    {colTasks.map((task) => (
                      <motion.div
                        key={task.id}
                        layout
                        className="rounded-2xl p-4 bg-white border border-[#F0D5BA] shadow-sm hover:border-[#F4A573] transition-all"
                      >
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <p className="text-sm font-semibold leading-snug text-[#1B3A47]">{task.title}</p>
                          <button onClick={() => deleteTask(task.id)} className="text-[#8C9BA8] hover:text-[#F5867B] hover:bg-[#FDE8E7] transition-colors shrink-0 p-1.5 rounded-full">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between mt-auto">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${getPriorityColor(task.priority)}`}>
                            {task.priority}
                          </span>
                          {/* Move buttons */}
                          <div className="flex gap-1">
                            {KANBAN_COLUMNS.map((target) => {
                              if (target.key === col.key) return null;
                              return (
                                <button
                                  key={target.key}
                                  onClick={() => moveTask(task.id, target.key)}
                                  className="text-[10px] px-2 py-0.5 rounded-full bg-[#FFF5EA] text-[#5C6B7A] hover:text-[#1B3A47] hover:bg-[#FFE8D6] transition-colors border border-[#F0D5BA] font-medium"
                                  title={`Move to ${target.label}`}
                                >
                                  {target.label.split(" ")[0]}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>

        {/* Notes Tab */}
        <TabsContent value="notes" className="space-y-4 mt-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#1B3A47]">
              Notes & Scratchpad
            </h3>
            <Button size="sm" onClick={saveNote} disabled={savingNote} className="gap-1.5 text-xs rounded-full bg-[#F4A573] hover:bg-[#F2945B] text-white font-medium shadow-sm px-5 h-9 disabled:opacity-50">
              {savingNote ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save Notes
            </Button>
          </div>
          <div className="rounded-3xl border border-[#F0D5BA] bg-white p-3 shadow-sm">
            <textarea
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Write your notes here... Ideas, architecture decisions, API keys, mentor feedback, etc."
              className="w-full min-h-[400px] bg-[#FFF9F3] border border-[#F0D5BA] rounded-2xl p-5 text-sm leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#F4A573] placeholder:text-[#8C9BA8] text-[#1B3A47]"
            />
          </div>
          {note && (
            <p className="text-xs text-[#8C9BA8] text-right font-medium">
              Last saved: {formatDate(note.updated_at)}
            </p>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
