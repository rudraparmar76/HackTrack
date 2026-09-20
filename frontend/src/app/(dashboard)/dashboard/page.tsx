"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { daysUntil, getStatusColor, getCountdownClass, getPlatformColor } from "@/lib/utils";
import CountdownTimer from "@/components/countdown-timer";
import {
  Trophy,
  Zap,
  CheckCircle,
  Search,
  Plus,
  Users,
  ExternalLink,
  AlertTriangle,
  X,
  Share2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import Mascot from "@/components/landing/Mascot";

interface Hackathon {
  id: string;
  name: string;
  url: string | null;
  platform: string | null;
  banner_url: string | null;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  registration_deadline: string | null;
  submission_deadline: string | null;
  result_date: string | null;
  prize_pool: string | null;
  team_size_min: number | null;
  team_size_max: number | null;
  status: string;
  won: boolean;
  placement: string | null;
  created_at: string;
  user_id: string;
  is_shared?: boolean;
  team_members?: { id: string; name: string }[];
}

const statCards = [
  { label: "Tracked", icon: CheckCircle, key: "total", accent: "text-[#9DB67A]", bg: "bg-[#9DB67A]/20", rawColor: "#1B3A47" },
  { label: "Active Sprints", icon: Zap, key: "active", accent: "text-[#F4A573]", bg: "bg-[#F4A573]/20", rawColor: "#1B3A47" },
  { label: "Participated", icon: Users, key: "participated", accent: "text-[#B0A5D1]", bg: "bg-[#B0A5D1]/25", rawColor: "#1B3A47" },
  { label: "Wins & Podiums", icon: Trophy, key: "wins", accent: "text-[#F5867B]", bg: "bg-[#F5867B]/20", rawColor: "#1B3A47" },
];

const DASHBOARD_PARTICIPATED_STATUSES = new Set(["submitted", "won", "completed", "finished", "closed", "archived"]);

function isDashboardParticipatedHackathon(hackathon: Hackathon): boolean {
  const normalizedStatus = (hackathon.status || "").trim().toLowerCase();
  if (hackathon.won || DASHBOARD_PARTICIPATED_STATUSES.has(normalizedStatus)) return true;

  const regDays = daysUntil(hackathon.registration_deadline);
  const subDays = daysUntil(hackathon.submission_deadline);
  return (regDays !== null && regDays < 0) || (subDays !== null && subDays < 0);
}

export default function DashboardPage() {
  const supabase = createClient();
  const { toast } = useToast();
  const [hackathons, setHackathons] = useState<Hackathon[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("deadline");
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [apiStats, setApiStats] = useState({ total: 0, active: 0, participated: 0, wins: 0 });
  const [profileUsername, setProfileUsername] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setBannerDismissed(sessionStorage.getItem("ht-urgent-dismissed") === "1");
    }
  }, []);

  const dismissBanner = () => {
    setBannerDismissed(true);
    sessionStorage.setItem("ht-urgent-dismissed", "1");
  };

  useEffect(() => {
    fetchHackathons();
    fetchStats();
    fetchUsername();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchUsername = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
    try {
      const res = await fetch(`${apiUrl}/api/profile/me`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) {
        const profile = await res.json();
        setProfileUsername(profile.username || null);
      }
    } catch {}
  };

  const handleShareProfile = async () => {
    if (!profileUsername) return;
    const url = `https://www.hack-track.tech/u/${profileUsername}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      toast({ title: "Copied!", description: "Profile link copied to clipboard" });
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      toast({ title: "Failed to copy", variant: "destructive" });
    }
  };

  const fetchStats = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
    try {
      const res = await fetch(`${apiUrl}/api/stats`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) {
        setApiStats(await res.json());
      }
    } catch {}
  };

  const fetchHackathons = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setHackathons([]);
      setLoading(false);
      return;
    }

    const { data: ownedHacks } = await supabase
      .from("hackathons")
      .select("*, team_members(id, name)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    const owned = (ownedHacks || []).map((hack) => ({ ...hack, is_shared: false }));
    const shared: Hackathon[] = [];

    if (user.email) {
      const { data: teamMemberships } = await supabase
        .from("team_members")
        .select("hackathon_id")
        .eq("email", user.email.toLowerCase());

      const sharedIds = (teamMemberships || [])
        .map((row: { hackathon_id: string }) => row.hackathon_id)
        .filter((id: string) => Boolean(id));

      const ownedIdSet = new Set(owned.map((hack) => hack.id));
      const uniqueSharedIds = Array.from(new Set(sharedIds)).filter((id) => !ownedIdSet.has(id));

      if (uniqueSharedIds.length > 0) {
        const { data: sharedHacks } = await supabase
          .from("hackathons")
          .select("*, team_members(id, name)")
          .in("id", uniqueSharedIds)
          .order("created_at", { ascending: false });

        shared.push(...(sharedHacks || []).map((hack) => ({ ...hack, is_shared: true })));
      }
    }

    const allHackathons = [...owned, ...shared];
    setHackathons(allHackathons);
    setLoading(false);
  };

  const filtered = useMemo(() => {
    let result = hackathons;

    if (filter === "all") {
      result = result.filter((h) => !isDashboardParticipatedHackathon(h));
    } else if (filter === "participated") {
      result = result.filter(isDashboardParticipatedHackathon);
    } else {
      result = result.filter((h) => h.status === filter);
      if (filter !== "submitted" && filter !== "won") {
        result = result.filter((h) => !isDashboardParticipatedHackathon(h));
      }
    }

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (h) =>
          h.name.toLowerCase().includes(q) ||
          h.platform?.toLowerCase().includes(q) ||
          h.description?.toLowerCase().includes(q)
      );
    }
    result = [...result].sort((a, b) => {
      switch (sortBy) {
        case "deadline":
          return (
            Math.min(daysUntil(a.registration_deadline) ?? Number.MAX_SAFE_INTEGER, daysUntil(a.submission_deadline) ?? Number.MAX_SAFE_INTEGER) -
            Math.min(daysUntil(b.registration_deadline) ?? Number.MAX_SAFE_INTEGER, daysUntil(b.submission_deadline) ?? Number.MAX_SAFE_INTEGER)
          );
        case "added":
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        case "prize":
          return (b.prize_pool || "").localeCompare(a.prize_pool || "");
        default:
          return 0;
      }
    });
    return result;
  }, [hackathons, filter, search, sortBy]);

  return (
    <div className="space-y-4">
      {/* Urgent Deadline Banner */}
      {!bannerDismissed && (() => {
        const now = Date.now();
        const threshold = 48 * 60 * 60 * 1000;
        const urgent: { name: string; label: string; deadline: string }[] = [];
        hackathons.forEach((h) => {
          if (h.registration_deadline) {
            const diff = new Date(h.registration_deadline).getTime() - now;
            if (diff > 0 && diff <= threshold) urgent.push({ name: h.name, label: "registration", deadline: h.registration_deadline });
          }
          if (h.submission_deadline) {
            const diff = new Date(h.submission_deadline).getTime() - now;
            if (diff > 0 && diff <= threshold) urgent.push({ name: h.name, label: "submission", deadline: h.submission_deadline });
          }
        });
        if (urgent.length === 0) return null;
        return (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative bg-gradient-to-r from-red-500/10 via-[#EF9F27]/10 to-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 mx-[40px] mt-[32px]"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-red-500/15 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4 text-red-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-red-400 mb-0.5">
                  {urgent.length} deadline{urgent.length > 1 ? "s" : ""} in the next 48 hours
                </p>
                <p className="text-[11px] text-[#7A8099] truncate">
                  {urgent.map((u) => `${u.name} (${u.label})`).join(", ")}
                </p>
              </div>
              <button onClick={dismissBanner} className="p-1 text-[#454D66] hover:text-[#7A8099] transition-colors shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        );
      })()}

      {/* Page title */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-4 sm:px-8 pt-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-pill bg-[#F4A573]/20 text-[#1B3A47] text-xs font-bold uppercase tracking-wider mb-2">
            <span className="w-2 h-2 rounded-full bg-[#9DB67A] animate-pulse" />
            HackTrack Workspace
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-[#1B3A47]">
            Dashboard Overview
          </h1>
          <p className="font-script text-xl text-[#F4A573] mt-0.5">
            welcome back, {profileUsername || "builder"} • take a breath and build with ease
          </p>
        </div>
        {profileUsername && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleShareProfile}
            className="w-full sm:w-auto gap-2 text-xs font-bold rounded-pill border-[#F4A573]/30 text-[#1B3A47] hover:bg-[#F4A573]/15 bg-white shadow-warm-sm"
          >
            <Share2 className="w-3.5 h-3.5 text-[#F4A573]" />
            {shareCopied ? "Copied!" : "Share Profile"}
          </Button>
        )}
      </div>

      <div className="px-4 sm:px-8">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 my-6">
          {statCards.map((stat, i) => (
            <motion.div
              key={stat.key}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className="bg-white rounded-3xl p-5 border border-[#F4A573]/25 shadow-warm-sm hover:shadow-warm hover:-translate-y-1 transition-all duration-300"
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <span className="text-xs font-extrabold text-[#5C6B7A] uppercase tracking-wider">
                  {stat.label}
                </span>
                <div className={`w-8 h-8 shrink-0 rounded-full ${stat.bg} flex items-center justify-center`}>
                  <stat.icon className={`w-4 h-4 ${stat.accent}`} />
                </div>
              </div>
              <p className="text-3xl font-display font-black text-[#1B3A47]">
                {apiStats[stat.key as keyof typeof apiStats]}
              </p>
            </motion.div>
          ))}
        </div>

        {/* Controls */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center gap-4 mb-6">
          <Tabs value={filter} onValueChange={setFilter} className="w-full lg:w-auto overflow-x-auto pb-1 lg:pb-0">
            <TabsList className="bg-white/80 border border-[#F4A573]/25 rounded-pill p-1 flex w-max sm:w-auto shadow-warm-sm">
              <TabsTrigger value="all" className="rounded-pill text-xs font-bold data-[state=active]:bg-[#F4A573] data-[state=active]:text-white data-[state=active]:shadow-warm">Active</TabsTrigger>
              <TabsTrigger value="building" className="rounded-pill text-xs font-bold data-[state=active]:bg-[#F4A573] data-[state=active]:text-white data-[state=active]:shadow-warm">Building</TabsTrigger>
              <TabsTrigger value="participated" className="rounded-pill text-xs font-bold data-[state=active]:bg-[#F4A573] data-[state=active]:text-white data-[state=active]:shadow-warm">Participated</TabsTrigger>
              <TabsTrigger value="submitted" className="rounded-pill text-xs font-bold data-[state=active]:bg-[#F4A573] data-[state=active]:text-white data-[state=active]:shadow-warm">Submitted</TabsTrigger>
              <TabsTrigger value="won" className="rounded-pill text-xs font-bold data-[state=active]:bg-[#F4A573] data-[state=active]:text-white data-[state=active]:shadow-warm">Won 🏆</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto lg:ml-auto">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#8C9BA8]" />
              <Input
                placeholder="Search hackathons..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-10 w-full lg:w-64 rounded-pill bg-white border-[#F4A573]/30 text-[#1B3A47] placeholder:text-[#8C9BA8] focus-visible:ring-[#F4A573] shadow-warm-sm"
              />
            </div>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-full sm:w-[140px] h-10 rounded-pill bg-white border-[#F4A573]/30 text-[#1B3A47] font-semibold shadow-warm-sm">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent className="rounded-2xl bg-white border border-[#F4A573]/30 shadow-warm">
                <SelectItem value="deadline">Deadline</SelectItem>
                <SelectItem value="added">Date Added</SelectItem>
                <SelectItem value="prize">Prize Pool</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Hackathon Grid wrapper */}
        <div>
          <div className="flex items-center gap-2 pb-3 mb-5 border-b border-[#F4A573]/20">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F4A573]" />
            <h2 className="text-xs font-extrabold tracking-wider text-[#5C6B7A] uppercase">
              {filter === "all" ? "ACTIVE SPRINT" : filter === "participated" ? "PARTICIPATED" : filter.toUpperCase()} HACKATHONS
            </h2>
          </div>
          
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="bg-white/80 rounded-3xl h-72 animate-pulse border border-[#F4A573]/20" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center flex flex-col items-center justify-center my-8 bg-white/70 rounded-[32px] p-12 border border-[#F4A573]/25 shadow-warm-sm">
              <Mascot size={110} mood="calm" showSpeechBubble={false} className="mb-4" />
              <h3 className="text-xl font-display font-bold text-[#1B3A47] mb-2">
                {filter === "participated" ? "No completed hackathons yet" : "No hackathons tracked yet"}
              </h3>
              <p className="text-sm text-[#5C6B7A] mb-6 max-w-sm">
                {filter === "participated"
                  ? "Hackathons with past deadlines or completed status will appear here."
                  : "Paste any hackathon URL to get started, or explore the live discovery radar."}
              </p>
              <div className="flex flex-wrap gap-3 justify-center">
                <Link href="/hackathon/new">
                  <Button className="rounded-pill bg-[#F4A573] hover:bg-[#E89460] text-white font-bold text-sm shadow-warm">
                    Track a Hackathon
                  </Button>
                </Link>
                <Link href="/discover">
                  <Button variant="outline" className="rounded-pill border-[#F4A573]/35 text-[#1B3A47] hover:bg-[#F4A573]/15 font-bold text-sm bg-white">
                    Browse Discover
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pb-[40px]">
              {filtered.map((hack, i) => {
                const daysLeft = daysUntil(hack.submission_deadline);
                const isUrgent = daysLeft !== null && daysLeft > 0 && daysLeft <= 14;
                
                return (
                  <motion.div
                    key={hack.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                  >
                    <Link href={`/hackathon/${hack.id}`}>
                      <div className={`rounded-[24px] bg-white border border-[#F4A573]/25 shadow-warm-sm hover:shadow-warm hover:-translate-y-1 transition-all overflow-hidden cursor-pointer group ${hack.won ? 'ring-2 ring-[#F4A573]' : ''}`}>
                        {/* Banner */}
                        <div className="relative h-36 bg-gradient-to-r from-[#FFEDD5] to-[#FFE2C5] overflow-hidden">
                          {hack.banner_url ? (
                            <img
                              src={hack.banner_url}
                              alt={hack.name}
                              loading="lazy"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Trophy className="w-10 h-10 text-[#F4A573]/40" />
                            </div>
                          )}
                          
                          {/* Status Badge */}
                          <div className={`absolute top-3 left-3 px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 ${getStatusColor(hack.status)}`}>
                            {hack.status === "active" && (
                              <span className="w-2 h-2 rounded-full bg-[#9DB67A] animate-pulse" />
                            )}
                            {hack.status.charAt(0).toUpperCase() + hack.status.slice(1)}
                          </div>
                          
                          {/* Platform */}
                          {hack.platform && (
                            <div className={`absolute top-3 right-3 px-3 py-1 rounded-full text-xs font-bold ${getPlatformColor(hack.platform)}`}>
                              {hack.platform}
                            </div>
                          )}
                          
                          {/* Lightning Badge */}
                          {isUrgent && (
                            <div className="absolute bottom-3 right-3 bg-white/95 border border-[#F4A573] text-[#F4A573] px-2.5 py-1 rounded-pill text-[11px] font-bold shadow-warm flex items-center gap-1">
                              🌱 {daysLeft} days left
                            </div>
                          )}
                          
                          {hack.is_shared && (
                            <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full text-xs font-bold bg-[#B0A5D1]/20 text-[#1B3A47] border border-[#B0A5D1]/30">
                              Shared
                            </div>
                          )}
                        </div>

                        {/* Content */}
                        <div className="p-5 space-y-4">
                          <h3 className="font-display font-bold text-base text-[#1B3A47] truncate group-hover:text-[#F4A573] transition-colors">
                            {hack.name}
                          </h3>

                          {/* Live Countdown Timers */}
                          <div className="space-y-1.5 pt-1">
                            {hack.registration_deadline && (
                              <div className="flex items-center justify-between">
                                <CountdownTimer
                                  deadline={hack.registration_deadline}
                                  label="Reg closes"
                                />
                              </div>
                            )}
                            {hack.submission_deadline && (
                              <div className="flex items-center justify-between">
                                <CountdownTimer
                                  deadline={hack.submission_deadline}
                                  label="Sub closes"
                                />
                              </div>
                            )}
                          </div>

                          {/* Pipeline Indicator */}
                          <div className="pt-2">
                            <div className="flex items-center justify-between relative px-1">
                              {/* Progress Line Background */}
                              <div className="absolute top-1/2 -translate-y-1/2 left-2 right-2 h-[2px] bg-[#F4A573]/20 z-0" />
                              
                              {/* Progress Line Foreground */}
                              <div 
                                className="absolute top-1/2 -translate-y-1/2 left-2 h-[2px] bg-[#9DB67A] z-[1] transition-all duration-500"
                                style={{ 
                                  width: hack.won ? '100%' : hack.status === 'submitted' ? '66%' : hack.status === 'building' ? '33%' : '0%'
                                }} 
                              />
                              
                              {/* Stages */}
                              <div className={`relative z-10 w-2.5 h-2.5 rounded-full ${['active', 'building', 'submitted'].includes(hack.status) || hack.won ? 'bg-[#9DB67A]' : 'bg-white border-2 border-[#8C9BA8]'}`} />
                              <div className={`relative z-10 w-2.5 h-2.5 rounded-full ${['building', 'submitted'].includes(hack.status) || hack.won ? 'bg-[#9DB67A]' : 'bg-white border-2 border-[#8C9BA8]'}`} />
                              <div className={`relative z-10 w-2.5 h-2.5 rounded-full ${['submitted'].includes(hack.status) || hack.won ? 'bg-[#9DB67A]' : 'bg-white border-2 border-[#8C9BA8]'}`} />
                              <div className={`relative z-10 w-2.5 h-2.5 rounded-full ${hack.won ? 'bg-[#F4A573]' : 'bg-white border-2 border-[#8C9BA8]'}`} />
                            </div>
                            <div className="flex items-center justify-between text-[10px] font-bold text-[#8C9BA8] mt-2 uppercase tracking-wide">
                              <span className={['active', 'building', 'submitted'].includes(hack.status) || hack.won ? "text-[#1B3A47]" : ""}>Set Up</span>
                              <span className={['building', 'submitted'].includes(hack.status) || hack.won ? "text-[#1B3A47]" : ""}>Build</span>
                              <span className={['submitted'].includes(hack.status) || hack.won ? "text-[#1B3A47]" : ""}>Submit</span>
                              <span className={hack.won ? "text-[#F4A573]" : ""}>Won</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 text-xs text-[#5C6B7A] pt-1">
                            {hack.prize_pool && (
                              <span className="flex items-center gap-1 font-mono">
                                <Trophy className="w-3.5 h-3.5" />
                                {hack.prize_pool}
                              </span>
                            )}
                            {hack.url && (
                              <ExternalLink className="w-3.5 h-3.5 ml-auto text-[#8C9BA8]" />
                            )}
                          </div>

                          {/* Team Avatars */}
                          {hack.team_members && hack.team_members.length > 0 && (
                            <div className="flex items-center gap-2 pt-1 border-t border-[#F4A573]/15 mt-2">
                              <Users className="w-3.5 h-3.5 text-[#5C6B7A]" />
                              <div className="flex -space-x-2">
                                {hack.team_members.slice(0, 4).map((m) => (
                                  <div
                                    key={m.id}
                                    className="w-6 h-6 rounded-full bg-[#F4A573]/15 flex items-center justify-center text-[10px] font-bold text-[#1B3A47] border-2 border-white"
                                    title={m.name}
                                  >
                                    {m.name.charAt(0).toUpperCase()}
                                  </div>
                                ))}
                                {hack.team_members.length > 4 && (
                                  <div className="w-6 h-6 rounded-full bg-[#FFEDD5] flex items-center justify-center text-[10px] font-semibold text-[#5C6B7A] border-2 border-white">
                                    +{hack.team_members.length - 4}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
