"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import FeatureGuide, { FirstVisit } from "@/components/feature-guide";
import LoadingState from "@/components/loading-state";
import EventMark from "@/components/event-mark";
import { stages, stageIndex } from "@/lib/event-stages";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { daysUntil, getStatusColor, formatDate } from "@/lib/utils";
import CountdownTimer from "@/components/countdown-timer";
import {
  Trophy,
  Zap,
  CheckCircle,
  Search,
  Plus,
  Users,
  CalendarDays,
  ArrowRight,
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
  { label: "Tracked", icon: CheckCircle, key: "total", bg: "bg-[#9DB67A]/20" },
  { label: "Active Sprints", icon: Zap, key: "active", bg: "bg-[#F4A573]/20" },
  { label: "Participated", icon: Users, key: "participated", bg: "bg-[#B0A5D1]/25" },
  { label: "Wins & Podiums", icon: Trophy, key: "wins", bg: "bg-[#F5867B]/20" },
];

const DASHBOARD_PARTICIPATED_STATUSES = new Set(["submitted", "won", "completed", "finished", "closed", "archived", "lost", "withdrew"]);

function isDashboardParticipatedHackathon(hackathon: Hackathon): boolean {
  const normalizedStatus = (hackathon.status || "").trim().toLowerCase();
  return hackathon.won || DASHBOARD_PARTICIPATED_STATUSES.has(normalizedStatus);
}

function nextDeadline(event: Hackathon) {
  if (isDashboardParticipatedHackathon(event)) return Number.MAX_SAFE_INTEGER;
  const registration = stageIndex(event.status || "interested") === 0 ? event.registration_deadline : null;
  return Math.min(daysUntil(registration) ?? Number.MAX_SAFE_INTEGER, daysUntil(event.submission_deadline) ?? Number.MAX_SAFE_INTEGER);
}

const grid = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-5";
const filters = [
  ["all", "Active"], ["building", "Building"], ["participated", "Participated"],
  ["submitted", "Submitted"], ["won", "Won"],
];

function TrackedEvent({ event }: { event: Hackathon }) {
  const status = event.won ? "won" : event.status || "interested";
  const step = stageIndex(status);
  const people = event.team_members || [];
  const dates = [
    { label: "Registration", date: event.registration_deadline },
    { label: "Submission", date: event.submission_deadline },
  ].filter(row => row.date && Number.isFinite(Date.parse(row.date)));

  return (
    <Link href={`/hackathon/${event.id}`} aria-labelledby={`tracked-${event.id}`}
      className="group flex min-w-0 flex-col gap-4 rounded-[20px] border border-[#ebdaca] bg-white p-5 shadow-[0_3px_10px_rgba(80,48,22,0.045)] transition-[box-shadow,border-color] hover:border-[#dda67e] hover:shadow-warm">
      <div className="flex items-center gap-3">
        <EventMark url={event.banner_url} name={event.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold capitalize text-[#475f6b]">{event.platform || "Hackathon"}</p>
          {event.is_shared && <p className="text-xs text-[#624e87]">Shared with you</p>}
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${getStatusColor(status)} !text-[#203f49] border`}>
          {status}
        </span>
      </div>
      <div>
        <h3 id={`tracked-${event.id}`} className="font-display text-lg leading-snug [overflow-wrap:anywhere]">{event.name}</h3>
        {event.prize_pool && <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-[#79441f] [overflow-wrap:anywhere]">
          <Trophy size={15} className="shrink-0" />{event.prize_pool}
        </p>}
      </div>
      <div className="mt-auto space-y-3">
        {dates.length ? dates.map(({ label, date }) => (
          <div key={label} className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-2 text-[#526672]">
              <CalendarDays size={16} aria-hidden="true" />
              <div>
                <p className="text-xs">{label}</p>
                <time dateTime={date!} title={new Date(date!).toLocaleString()} className="text-sm font-bold text-[#1b3a47]">{formatDate(date)}</time>
              </div>
            </div>
            {!isDashboardParticipatedHackathon(event) && (label === "Submission" || step === 0) && <CountdownTimer deadline={date} compact />}
          </div>
        )) : <p className="flex items-center gap-2 text-sm text-[#526672]"><CalendarDays size={16} />No deadlines set</p>}
        <div className="flex gap-1 pt-1" role="img" aria-label={`Stage ${step + 1} of ${stages.length}, ${status}`}>
          {stages.map((stage, i) => <div key={stage.id} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-[#438168]" : "bg-[#edf0ee]"}`} />)}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eee6df] pt-3 text-sm">
        <div className="flex items-center gap-1.5 text-[#526672]">
          <Users size={16} />
          {people.length ? (
            <div className="flex -space-x-1.5">
              {people.slice(0, 3).map(person => <span key={person.id} title={person.name} aria-label={person.name}
                className="grid size-7 place-items-center rounded-full border-2 border-white bg-[#ffead8] text-xs font-bold text-[#70411e]">
                {person.name?.charAt(0).toUpperCase() || "?"}
              </span>)}
              {people.length > 3 && <span className="pl-3 text-xs">+{people.length - 3}</span>}
            </div>
          ) : "Solo"}
        </div>
        <span className="flex items-center gap-1.5 font-bold text-[#1B3A47] group-hover:underline">
          Open workspace <ArrowRight size={16} />
        </span>
      </div>
    </Link>
  );
}

export default function DashboardPage() {
  const supabase = createClient();
  const { toast } = useToast();
  const [failed,setFailed] = useState(false);
  const [account,setAccount] = useState("");
  const [hackathons, setHackathons] = useState<Hackathon[]>([]);
  const [now] = useState(Date.now);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("deadline");
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const participated = hackathons.filter(isDashboardParticipatedHackathon).length;
  const submittedCount = hackathons.filter(h => h.status === "submitted").length;
  const stats = {
    total: hackathons.length,
    active: hackathons.length - participated,
    participated,
    wins: hackathons.filter(h => h.won || h.status === "won").length,
  };
  const [profileUsername, setProfileUsername] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  const dismissBanner = () => {
    setBannerDismissed(true);
    try { sessionStorage.setItem("ht-urgent-dismissed", "1"); } catch {}
  };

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

  const fetchHackathons = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    try { setBannerDismissed(sessionStorage.getItem("ht-urgent-dismissed") === "1"); } catch {}
    if (!user) {
      setFailed(true);
      setHackathons([]);
      setLoading(false);
      return;
    }

    setAccount(user.id);
    const { data: ownedHacks, error: ownedError } = await supabase
      .from("hackathons")
      .select("*, team_members(id, name)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (ownedError) { setFailed(true); setLoading(false); return; }
    const owned = (ownedHacks || []).map((hack) => ({ ...hack, is_shared: false }));
    const shared: Hackathon[] = [];

    if (user.email) {
      const { data: teamMemberships, error: membershipError } = await supabase
        .from("team_members")
        .select("hackathon_id")
        .eq("member_user_id", user.id);

      if (membershipError) { setFailed(true); setLoading(false); return; }
      const sharedIds = (teamMemberships || [])
        .map((row: { hackathon_id: string }) => row.hackathon_id)
        .filter((id: string) => Boolean(id));

      const ownedIdSet = new Set(owned.map((hack) => hack.id));
      const uniqueSharedIds = Array.from(new Set(sharedIds)).filter((id) => !ownedIdSet.has(id));

      if (uniqueSharedIds.length > 0) {
        const { data: sharedHacks, error: sharedError } = await supabase
          .from("hackathons")
          .select("*, team_members(id, name)")
          .in("id", uniqueSharedIds)
          .order("created_at", { ascending: false });

        if (sharedError) { setFailed(true); setLoading(false); return; }
        shared.push(...(sharedHacks || []).map((hack) => ({ ...hack, is_shared: true })));
      }
    }

    const allHackathons = [...owned, ...shared];
    if(allHackathons.length && allHackathons.every(isDashboardParticipatedHackathon)) setFilter("participated");
    setHackathons(allHackathons);
    setLoading(false);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- State is populated after the asynchronous session and data requests.
    fetchHackathons();
    fetchUsername();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    let result = hackathons;

    if (filter === "all") {
      result = result.filter((h) => !isDashboardParticipatedHackathon(h));
    } else if (filter === "participated") {
      result = result.filter(isDashboardParticipatedHackathon);
    } else {
      result = result.filter((h) => h.status === filter || (filter === "won" && h.won));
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
          return nextDeadline(a) - nextDeadline(b);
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
    <div className="space-y-6">
      {/* Urgent Deadline Banner */}
      {!bannerDismissed && (() => {
        const threshold = 48 * 60 * 60 * 1000;
        const urgent: { name: string; label: string; deadline: string }[] = [];
        hackathons.forEach((h) => {
          if (isDashboardParticipatedHackathon(h)) return;
          if (h.registration_deadline && stageIndex(h.status || "interested") === 0) {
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
            className="relative bg-gradient-to-r from-red-500/10 via-[#EF9F27]/10 to-red-500/10 border border-red-500/20 rounded-xl px-4 py-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-red-500/15 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4 text-[#943921]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-[#943921] mb-0.5">
                  {urgent.length} deadline{urgent.length > 1 ? "s" : ""} in the next 48 hours
                </p>
                <p className="text-sm text-[#614b42] break-words">
                  {urgent.map((u) => `${u.name} (${u.label})`).join(", ")}
                </p>
              </div>
              <button aria-label="Dismiss deadline reminder" onClick={dismissBanner} className="p-1 text-[#454D66] hover:text-[#7A8099] transition-colors shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        );
      })()}

      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl">Dashboard</h1>
        <div className="flex flex-wrap items-center gap-2">
          {!loading && !failed && <FeatureGuide events={hackathons} account={account} />}
          {profileUsername && hackathons.length>0 && (
            <Button variant="outline" onClick={handleShareProfile}
              className="h-11 gap-2 rounded-xl border-[#e7c8b2] bg-white text-sm text-[#264553] hover:bg-[#fff8f1]">
              <Share2 size={16} />{shareCopied ? "Copied!" : "Share profile"}
            </Button>
          )}
          {hackathons.length>0 && <Link href="/hackathon/new" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#1B3A47] px-4 text-sm font-bold text-white hover:bg-[#305868]">
            <Plus size={17} />Track new
          </Link>}
        </div>
      </header>

      {loading ? <LoadingState label="Loading your dashboard" /> : failed ? (
        <div role="alert" className="rounded-2xl bg-white p-6">
          Couldn’t load your events. <button className="min-h-11 font-bold underline" onClick={()=>{setLoading(true);setFailed(false);void fetchHackathons()}}>Try again</button>
        </div>
      ) : !hackathons.length ? <FirstVisit /> : <>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map(stat => (
          <div key={stat.key} className="relative rounded-2xl border border-[#ebdaca] bg-white px-3 py-3 sm:py-4 sm:pl-[4.5rem]">
            <dt className="text-[13px] font-semibold text-[#526672]">
              <span className={`absolute right-3 top-3 hidden size-10 place-items-center rounded-xl sm:left-4 sm:top-1/2 sm:grid sm:-translate-y-1/2 ${stat.bg}`}>
                <stat.icon size={19} className="text-[#314d55]" aria-hidden="true" />
              </span>
              {stat.label}
            </dt>
            <dd className="text-2xl font-bold tabular-nums">{loading ? "\u2014" : stats[stat.key as keyof typeof stats]}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="tracked-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="tracked-title" className="font-display text-xl">My hackathons</h2>
          {submittedCount > 0 && filter === "all" && (
            <button onClick={()=>{setFilter("submitted");setSearch("")}} className="min-h-11 text-sm font-bold text-[#783c19] underline">
              View submitted ({submittedCount})
            </button>
          )}
        </div>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Filter hackathons" className="hidden flex-wrap gap-1 rounded-2xl border border-[#ebdaca] bg-white p-1 sm:flex">
            {filters.map(([key, label]) => (
              <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}
                className="min-h-10 rounded-xl px-3 text-[13px] font-bold text-[#526672] hover:bg-orange-50 aria-pressed:bg-[#1b3a47] aria-pressed:text-white aria-pressed:hover:bg-[#305868]">
                {label}
              </button>
            ))}
          </div>
          <div className="grid w-full grid-cols-2 items-center gap-2 sm:flex sm:max-w-md sm:flex-[1_1_20rem]">
            <div className="relative col-span-2 min-w-0 sm:flex-1">
              <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-[#526672]" />
              <Input aria-label="Search tracked hackathons" placeholder="Search hackathons" value={search}
                onChange={e => setSearch(e.target.value)}
                className="h-11 w-full rounded-xl border-[#ebdaca] bg-white pl-10 placeholder:text-[#526672]" />
            </div>
            <select aria-label="Filter hackathons" value={filter} onChange={e => setFilter(e.target.value)}
              className="h-11 rounded-xl border border-[#ebdaca] bg-white px-2 text-sm font-semibold sm:hidden">
              {filters.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger aria-label="Sort hackathons" className="h-11 w-full rounded-xl border-[#ebdaca] bg-white text-sm font-semibold sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-2xl border-[#ebdaca] bg-white">
                <SelectItem value="deadline">Deadline</SelectItem>
                <SelectItem value="added">Date added</SelectItem>
                <SelectItem value="prize">Prize pool</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="text-center flex flex-col items-center justify-center my-8 bg-white/70 rounded-[20px] p-6 sm:p-10 border border-[#F4A573]/25 shadow-warm-sm">
            <Mascot size={110} mood="calm" showSpeechBubble={false} className="mb-4" />
            <h3 className="text-xl font-display font-bold text-[#1B3A47] mb-2">
              No matching hackathons
            </h3>
            <p className="text-sm text-[#5C6B7A] mb-6 max-w-sm">
              Try a different filter or search.
            </p>
            <div className="flex flex-wrap gap-3 justify-center">
              {hackathons.length > 0 && <Button onClick={() => { setFilter(stats.active ? "all" : "participated"); setSearch(""); }}
                className="rounded-xl bg-[#1B3A47] text-white">Clear filters</Button>}
              <Link href="/discover" className="inline-flex min-h-11 items-center rounded-xl border border-[#edc8ab] bg-white px-4 text-sm font-bold">Browse Discover</Link>
            </div>
          </div>
        ) : (
          <div className={grid}>
            {filtered.map(hack => <TrackedEvent key={hack.id} event={hack} />)}
          </div>
        )}
      </section>
      </>}
    </div>
  );
}
