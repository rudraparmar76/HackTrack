"use client";

import { safeWebUrl } from "@/lib/urls";

import { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Terminal,
  Search,
  ExternalLink,
  Bookmark,
  Clock,
  Trophy,
  Filter,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ArrowRight,
  Menu,
  X,
  MapPin,
  Loader2,
} from "lucide-react";
import { createBrowserClient } from "@supabase/ssr";
import { getPlatformColor, daysUntil, formatDate } from "@/lib/utils";
import Logo from "@/components/Logo";
import { useToast } from "@/hooks/use-toast";
import DashboardShell from "@/components/DashboardShell";

type PublicHackathon = {
  id: string;
  name: string;
  platform: string | null;
  banner_url: string | null;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  registration_deadline: string | null;
  submission_deadline: string | null;
  prize_pool: string | null;
  tags: string[] | null;
  source_url: string;
  status: string;
};

type PaginationInfo = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

const PLATFORM_OPTIONS = [
  { value: "all", label: "All Platforms" },
  { value: "devfolio", label: "Devfolio" },
  { value: "devpost", label: "DevPost" },
  { value: "unstop", label: "Unstop" },
  { value: "dorahacks", label: "DoraHacks" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "deadline", label: "Deadline (Soonest)" },
  { value: "prize", label: "Prize Pool" },
];

/* ──── Grouped city list ──── */
const CITY_GROUPS: { label: string; cities: string[] }[] = [
  { label: "Maharashtra", cities: ["Mumbai", "Pune", "Nagpur", "Nashik"] },
  { label: "Karnataka", cities: ["Bangalore", "Mysuru", "Hubli", "Mangalore"] },
  { label: "Delhi NCR", cities: ["Delhi", "Noida", "Gurugram", "Faridabad"] },
  { label: "Tamil Nadu", cities: ["Chennai", "Coimbatore", "Madurai", "Trichy"] },
  { label: "Telangana", cities: ["Hyderabad", "Warangal"] },
  { label: "West Bengal", cities: ["Kolkata"] },
  { label: "Gujarat", cities: ["Ahmedabad", "Surat", "Vadodara", "Rajkot"] },
  { label: "Rajasthan", cities: ["Jaipur", "Udaipur", "Jodhpur"] },
  { label: "Other Cities", cities: ["Lucknow", "Chandigarh", "Bhopal", "Indore", "Kochi", "Goa", "Patna", "Bhubaneswar", "Guwahati", "Dehradun"] },
  { label: "International", cities: ["San Francisco", "New York", "London", "Singapore", "Dubai", "Berlin", "Toronto", "Tokyo", "Sydney"] },
];

function DeadlineBadge({ date }: { date: string | null }) {
  const days = daysUntil(date);
  if (days === null) return null;

  if (days < 0) {
    return (
      <span className="text-[10px] font-bold px-2 py-0.5 rounded-pill bg-[#5C6B7A]/10 text-[#586976]">
        Closed
      </span>
    );
  }

  if (days === 0) {
    return (
      <span className="text-[10px] font-bold px-2 py-0.5 rounded-pill bg-[#F5867B]/15 text-[#F5867B] border border-[#F5867B]/30">
        DUE TODAY
      </span>
    );
  }

  if (days <= 3) {
    return (
      <span className="text-[10px] font-bold px-2 py-0.5 rounded-pill bg-[#F4A573]/15 text-[#1B3A47] border border-[#F4A573]/30">
        {days}d left
      </span>
    );
  }

  return (
    <span className="text-[10px] font-bold px-2 py-0.5 rounded-pill bg-[#9DB67A]/15 text-[#1B3A47] border border-[#9DB67A]/30">
      {days}d left
    </span>
  );
}

function SkeletonCard() {
  return (
    <div className="rounded-lg overflow-hidden animate-pulse" style={{ background: "var(--bg-card)", border: "1px solid var(--border-glow)" }}>
      <div className="h-40" style={{ background: "var(--bg-card-hover)" }} />
      <div className="p-5 space-y-3">
        <div className="h-5 w-3/4 rounded" style={{ background: "var(--bg-card-hover)" }} />
        <div className="h-4 w-1/2 rounded" style={{ background: "var(--bg-card-hover)" }} />
        <div className="flex gap-2">
          <div className="h-6 w-16 rounded-full" style={{ background: "var(--bg-card-hover)" }} />
          <div className="h-6 w-20 rounded-full" style={{ background: "var(--bg-card-hover)" }} />
        </div>
        <div className="h-10 w-full rounded-lg" style={{ background: "var(--bg-card-hover)" }} />
      </div>
    </div>
  );
}

function HackathonCard({
  hackathon,
  onTrack,
  isTracking,
}: {
  hackathon: PublicHackathon;
  onTrack: (h: PublicHackathon) => void;
  isTracking: boolean;
}) {
  const uniqueTags = Array.from(new Set(hackathon.tags || [])).slice(0, 3);
  const deadline = hackathon.registration_deadline || hackathon.submission_deadline;
  const isValidDate = (d: string | null) => d && !isNaN(new Date(d).getTime());

  // Determine mode badge styles
  let modeBorder = "var(--border-glow)";
  let modeText = "var(--text-secondary)";
  const lDesc = (hackathon.description || "").toLowerCase();
  const lName = (hackathon.name || "").toLowerCase();
  
  let modeLabel = "Online";
  if (lDesc.includes("offline") || lName.includes("offline")) { 
    modeLabel = "Offline"; 
    modeBorder = "rgba(0,229,255,0.4)"; 
    modeText = "var(--cyan-accent)"; 
  } else if (lDesc.includes("hybrid") || lName.includes("hybrid")) { 
    modeLabel = "Hybrid"; 
    modeBorder = "rgba(255,215,0,0.4)"; 
    modeText = "var(--gold)"; 
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3 }}
      className="flex flex-col relative rounded-[24px] bg-white border border-[#F4A573]/25 shadow-warm-sm hover:shadow-warm hover:-translate-y-1 transition-all overflow-hidden"
    >
      {/* Banner */}
      <div className="relative h-[140px] w-full bg-gradient-to-r from-[#FFEDD5] to-[#FFE2C5]">
        {hackathon.banner_url ? (
          <img
            src={safeWebUrl(hackathon.banner_url)}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="font-display font-bold text-sm text-[#915325]">
              {hackathon.platform || "HACKATHON"}
            </span>
          </div>
        )}
        
        {/* Top Badges overlay */}
        <div className="absolute top-3 inset-x-3 flex justify-between items-start pointer-events-none">
          {hackathon.platform && (
            <span className="px-2.5 py-1 rounded-pill text-[11px] font-bold bg-white/90 text-[#1B3A47] border border-[#F4A573]/30 shadow-warm-sm">
              {hackathon.platform}
            </span>
          )}
          
          {isValidDate(deadline) && (
             <DeadlineBadge date={deadline} />
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-5 flex flex-col flex-1">
        {/* Badges Row */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {modeLabel !== "Online" && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-pill border border-[#9DB67A]/40 bg-[#9DB67A]/15 text-[#1B3A47]">
              {modeLabel}
            </span>
          )}
          {uniqueTags.map(t => {
            const isLocation = CITY_GROUPS.some(g => g.cities.some(c => c.toLowerCase() === t.toLowerCase())) || 
                               t.toLowerCase().includes("india") || t.toLowerCase().includes("usa");
            if (isLocation) {
              return (
                <span key={t} className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-pill bg-[#F4A573]/15 text-[#1B3A47] border border-[#F4A573]/30">
                  <MapPin className="w-3 h-3 text-[#915325]" /> {t}
                </span>
              );
            }
            return (
              <span key={t} className="text-[10px] font-semibold px-2 py-0.5 rounded-pill border border-[#F4A573]/20 text-[#5C6B7A] bg-[#FFFDFB]">
                {t}
              </span>
            );
          })}
        </div>
        
        <h3 className="text-[#1B3A47] font-display font-bold text-base mb-1.5 line-clamp-2 leading-snug">
          {hackathon.name}
        </h3>

        {hackathon.description && (
          <p className="line-clamp-2 mb-3 text-xs text-[#5C6B7A] leading-relaxed">
            {hackathon.description}
          </p>
        )}

        {/* Prize */}
        {hackathon.prize_pool && (
          <div className="flex items-center gap-1.5 mb-3">
            <Trophy className="w-4 h-4 text-[#915325]" />
            <span className="text-xs font-extrabold text-[#1B3A47]">
              {hackathon.prize_pool}
            </span>
          </div>
        )}

        {/* Action buttons */}
        <div className="mt-auto pt-3 flex items-center gap-2">
          <button
            aria-label={`Track ${hackathon.name}`}
            onClick={() => onTrack(hackathon)}
            disabled={isTracking}
            className="flex-1 flex items-center justify-center gap-2 h-10 rounded-pill bg-[#F4A573] hover:bg-[#E89460] text-[#1B3A47] font-bold text-xs shadow-warm transition-all disabled:opacity-50"
          >
            <Bookmark className="w-3.5 h-3.5" />
            {isTracking ? "Tracking..." : "Track This"}
          </button>
          <a
            href={safeWebUrl(hackathon.source_url)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center h-10 w-10 rounded-pill border border-[#F4A573]/30 text-[#5C6B7A] hover:bg-[#F4A573]/15 hover:text-[#1B3A47] transition-colors"
            aria-label={`View ${hackathon.name} on ${hackathon.platform || "the event website"}`}
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </motion.div>
  );
}

/* ────────────────────────────────────────────
   Main Discover Page (with URL state)
   ──────────────────────────────────────────── */
function DiscoverContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [hackathons, setHackathons] = useState<PublicHackathon[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [detectingLocation, setDetectingLocation] = useState(false);

  const [authUser, setAuthUser] = useState<any>(null);

  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);

  // Initialize from URL params
  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
  const [platform, setPlatform] = useState(searchParams.get("platform") || "all");
  const [sort, setSort] = useState(searchParams.get("sort") || "newest");
  const [page, setPage] = useState(parseInt(searchParams.get("page") || "1") || 1);
  const [city, setCity] = useState(searchParams.get("city") || "");

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setAuthUser(data.user);

    });
  }, [supabase.auth]);

  /* ──── Sync state → URL params ──── */
  const syncUrl = useCallback(
    (overrides: Record<string, string | number>) => {
      const newParams = new URLSearchParams();
      const state = {
        search: searchQuery,
        platform,
        sort,
        page: String(page),
        city,
        ...Object.fromEntries(
          Object.entries(overrides).map(([k, v]) => [k, String(v)])
        ),
      };

      if (state.search) newParams.set("search", state.search);
      if (state.platform && state.platform !== "all") newParams.set("platform", state.platform);
      if (state.sort && state.sort !== "newest") newParams.set("sort", state.sort);
      if (state.page && state.page !== "1") newParams.set("page", state.page);
      if (state.city) newParams.set("city", state.city);

      const qs = newParams.toString();
      router.replace(`/discover${qs ? `?${qs}` : ""}`, { scroll: false });
    },
    [searchQuery, platform, sort, page, city, router]
  );

  /* ──── Fetch hackathons ──── */
  const fetchHackathons = useCallback(async (signal: AbortSignal) => {
    setLoadError(false);
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "20",
        sort,
        status: "open",
        liveOnly: "true",
      });
      if (platform !== "all") params.set("platform", platform);

      // Combine search query + city for smart text filtering
      let combinedSearch = searchQuery.trim();
      if (city) {
        combinedSearch = combinedSearch ? `${combinedSearch} ${city}` : city;
      }
      if (combinedSearch) params.set("search", combinedSearch);

      const res = await fetch(`${API_URL}/api/public/hackathons?${params}`, {
        cache: "no-store", signal,
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.hackathons)) throw new Error("Discovery unavailable");
      if (signal.aborted) return;
      setHackathons(data.hackathons);
      setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
    } catch (error) {
      if (signal.aborted) return;
      setLoadError(true);
      setHackathons([]);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [page, sort, platform, searchQuery, city]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => fetchHackathons(controller.signal), 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [fetchHackathons, retry]);

  /* ──── Near Me geolocation ──── */
  const detectLocation = async () => {
    if (!navigator.geolocation) {
      toast({ title: "Location unavailable", description: "Your browser doesn't support geolocation.", variant: "destructive" });
      return;
    }

    setDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
            { headers: { "Accept-Language": "en" } }
          );
          const data = await res.json();
          const detectedCity =
            data.address?.city ||
            data.address?.town ||
            data.address?.county ||
            data.address?.state_district ||
            "";

          if (detectedCity) {
            setCity(detectedCity);
            setPage(1);
            syncUrl({ city: detectedCity, page: 1 });
            toast({ title: `📍 Location detected`, description: `Showing hackathons near ${detectedCity}` });
          } else {
            toast({ title: "Location unavailable", description: "Couldn't determine your city.", variant: "destructive" });
          }
        } catch {
          toast({ title: "Location unavailable", description: "Reverse geocoding failed.", variant: "destructive" });
        } finally {
          setDetectingLocation(false);
        }
      },
      () => {
        toast({ title: "Location unavailable", description: "Permission denied or location error.", variant: "destructive" });
        setDetectingLocation(false);
      },
      { timeout: 10000 }
    );
  };

  const handleTrack = async (hackathon: PublicHackathon) => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      window.location.href = "/login";
      return;
    }

    setTrackingId(hackathon.id);
    try {
      const res = await fetch(`${API_URL}/api/hackathons`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          name: hackathon.name,
          url: hackathon.source_url,
          platform: hackathon.platform,
          banner_url: hackathon.banner_url,
          description: hackathon.description,
          start_date: hackathon.start_date,
          end_date: hackathon.end_date,
          registration_deadline: hackathon.registration_deadline,
          submission_deadline: hackathon.submission_deadline,
          prize_pool: hackathon.prize_pool,
          status: "interested",
        }),
      });

      if (res.ok) {
        window.location.href = "/dashboard";
      } else {
        const data = await res.json();
        toast({ title: "Could not track this event", description: data.error, variant: "destructive" });
      }
    } catch {
      alert("Failed to track hackathon. Please try again.");
    } finally {
      setTrackingId(null);
    }
  };

  const PageContent = (
    <>

      {/* Filters */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6 relative z-10 w-full">
        <div className="flex flex-col gap-3">
          {/* Row 1: Search + Near Me */}
          <div className="flex flex-col lg:flex-row gap-3 items-start lg:items-center">
            <div className="relative w-full lg:flex-1 group">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#586976]" />
              <input
                type="text"
                aria-label="Search hackathons" placeholder="Search hackathons…"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setPage(1); syncUrl({ search: e.target.value, page: 1 }); }}
                className="w-full pl-10 pr-4 h-11 rounded-pill bg-white border border-[#F4A573]/30 text-[#1B3A47] placeholder:text-[#586976] font-sans font-semibold text-sm shadow-warm-sm focus:outline-none focus:ring-2 focus:ring-[#F4A573]"
              />
            </div>

            <div className="flex w-full lg:w-auto gap-3 flex-col sm:flex-row sm:items-center lg:ml-auto">
              {/* City filter */}
              <div className="flex-1 sm:flex-none">
                <select aria-label="City"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setPage(1);
                    syncUrl({ city: e.target.value, page: 1 });
                  }}
                  className="w-full sm:w-[180px] h-11 px-4 rounded-pill bg-white border border-[#F4A573]/30 text-[#1B3A47] font-sans font-semibold text-sm shadow-warm-sm appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#F4A573]"
                >
                  <option value="">All Cities</option>
                  {CITY_GROUPS.map((group) => (
                    <optgroup key={group.label} label={group.label} className="bg-white text-[#1B3A47]">
                      {group.cities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              {/* Near Me button */}
              <button
                onClick={detectLocation}
                disabled={detectingLocation}
                className="w-full sm:w-auto h-11 px-5 rounded-pill bg-white border border-[#F4A573]/30 text-[#1B3A47] hover:bg-[#F4A573]/15 font-sans font-bold text-sm shadow-warm-sm inline-flex items-center justify-center gap-2 transition-all focus:outline-none"
              >
                {detectingLocation ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#915325]" />
                    <span>Detecting...</span>
                  </>
                ) : (
                  <>
                    <MapPin className="w-4 h-4 text-[#915325]" />
                    <span>Near me</span>
                  </>
                )}
              </button>

              {/* Platform filter */}
              <div className="flex-1 sm:flex-none">
                <Select
                  value={platform}
                  onValueChange={(v) => {
                    setPlatform(v);
                    setPage(1);
                    syncUrl({ platform: v, page: 1 });
                  }}
                >
                  <SelectTrigger aria-label="Filter by platform"
                    className="w-full sm:w-[160px] h-11 rounded-pill bg-white border border-[#F4A573]/30 text-[#1B3A47] font-sans font-semibold text-sm shadow-warm-sm focus:ring-0 outline-none"
                  >
                    <div className="flex items-center gap-2">
                      <Filter className="w-3.5 h-3.5 text-[#915325] hidden sm:block" />
                      <SelectValue />
                    </div>
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl bg-white border border-[#F4A573]/30 shadow-warm text-[#1B3A47]">
                    {PLATFORM_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value} className="text-sm font-semibold text-[#1B3A47] focus:bg-[#F4A573]/15">
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Sort */}
              <div className="flex-1 sm:flex-none">
                <Select
                  value={sort}
                  onValueChange={(v) => {
                    setSort(v);
                    setPage(1);
                    syncUrl({ sort: v, page: 1 });
                  }}
                >
                  <SelectTrigger aria-label="Sort hackathons"
                    className="w-full sm:w-[180px] h-11 rounded-pill bg-white border border-[#F4A573]/30 text-[#1B3A47] font-sans font-semibold text-sm shadow-warm-sm focus:ring-0 outline-none"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-2xl bg-white border border-[#F4A573]/30 shadow-warm text-[#1B3A47]">
                    {SORT_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value} className="text-sm font-semibold text-[#1B3A47] focus:bg-[#F4A573]/15">
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Active filter pills */}
          {(city || (platform !== "all")) && (
            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-[10px] font-semibold text-[#586976]">Active filters:</span>
              {city && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-[#9DB67A]/15 border border-[#9DB67A]/30 text-[#1B3A47] text-[10px] font-bold">
                  <MapPin className="w-3 h-3 text-[#9DB67A]" />
                  {city}
                  <button
                    onClick={() => {
                      setCity("");
                      setPage(1);
                      syncUrl({ city: "", page: 1 });
                    }}
                    className="ml-1 hover:text-[#F5867B] transition-colors cursor-pointer"
                  >
                    ✕
                  </button>
                </span>
              )}
              {platform !== "all" && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-[#F4A573]/15 border border-[#F4A573]/30 text-[#1B3A47] text-[10px] font-bold">
                  {platform}
                  <button
                    onClick={() => {
                      setPlatform("all");
                      setPage(1);
                      syncUrl({ platform: "all", page: 1 });
                    }}
                    className="ml-1 hover:text-[#F5867B] transition-colors cursor-pointer"
                  >
                    ✕
                  </button>
                </span>
              )}
            </div>
          )}

          {/* Count */}
          {!loading && !loadError && (
            <span role="status" className="ml-0 sm:ml-auto text-right text-xs font-semibold text-[#586976]">
              {pagination.total} hackathon{pagination.total !== 1 ? "s" : ""} found
              {city && ` near "${city}"`}
            </span>
          )}
        </div>
      </div>

      {/* Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 relative z-10 w-full flex-1">
        {loadError ? (
          <div role="alert" className="py-12 text-center"><h2 className="font-bold">Couldn’t load hackathons</h2><p className="my-3">Your filters have been kept.</p><Button onClick={() => setRetry(n => n + 1)}>Try again</Button></div>
        ) : loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : hackathons.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-20"
          >
            <Terminal className="w-16 h-16 mx-auto mb-4 text-[#915325]/40" />
            <h3 className="text-lg font-display font-bold text-[#1B3A47] mb-2">
              No hackathons found
            </h3>
            <p className="text-sm max-w-md mx-auto text-[#5C6B7A]">
              {searchQuery || platform !== "all" || city
                ? "Try adjusting your filters or search query."
                : "No open events are available right now."}
            </p>
          </motion.div>
        ) : (
          <>
            <AnimatePresence mode="wait">
              <motion.div
                key={`${page}-${platform}-${sort}-${searchQuery}-${city}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
              >
                {hackathons.map((h) => (
                  <HackathonCard
                    key={h.id}
                    hackathon={h}
                    onTrack={handleTrack}
                    isTracking={trackingId === h.id}
                  />
                ))}
              </motion.div>
            </AnimatePresence>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 mt-10">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const p = Math.max(1, page - 1);
                    setPage(p);
                    syncUrl({ page: p });
                  }}
                  disabled={page <= 1}
                  className="gap-1 rounded-pill border-[#F4A573]/30 text-[#1B3A47] hover:bg-[#F4A573]/15 font-bold text-xs bg-white shadow-warm-sm"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Prev
                </Button>
                <div className="flex items-center gap-1.5">
                  {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                    let pageNum: number;
                    if (pagination.totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (page <= 3) {
                      pageNum = i + 1;
                    } else if (page >= pagination.totalPages - 2) {
                      pageNum = pagination.totalPages - 4 + i;
                    } else {
                      pageNum = page - 2 + i;
                    }
                    return (
                      <button
                        key={pageNum}
                        onClick={() => {
                          setPage(pageNum);
                          syncUrl({ page: pageNum });
                        }}
                        className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center transition-all ${
                          page === pageNum
                            ? "bg-[#F4A573] text-white shadow-warm"
                            : "bg-white border border-[#F4A573]/25 text-[#5C6B7A] hover:bg-[#F4A573]/15 hover:text-[#1B3A47]"
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const p = Math.min(pagination.totalPages, page + 1);
                    setPage(p);
                    syncUrl({ page: p });
                  }}
                  disabled={page >= pagination.totalPages}
                  className="gap-1 rounded-pill border-[#F4A573]/30 text-[#1B3A47] hover:bg-[#F4A573]/15 font-bold text-xs bg-white shadow-warm-sm"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            )}
          </>
        )}
      </div>

    </>
  );

  if (authUser) {
    return <DashboardShell><h1 className="text-3xl font-bold mb-6">Discover hackathons</h1>{PageContent}</DashboardShell>;
  }

  return (
    <div className="min-h-screen relative flex flex-col bg-[#FFEDD5] text-[#1B3A47]">
      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Nav */}
        <nav className="sticky top-0 z-50 backdrop-blur-xl bg-white/85 border-b border-[#F4A573]/25 shadow-warm-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5">
              <Logo size="md" showText />
            </Link>
            <div className="hidden sm:flex items-center gap-3">
              <Link href="/login">
                <Button variant="outline" className="rounded-pill border-[#F4A573]/35 text-[#1B3A47] hover:bg-[#F4A573]/15 font-bold text-xs bg-white shadow-warm-sm">
                  Sign In
                </Button>
              </Link>
              <Link href="/login">
                <Button className="rounded-pill bg-[#F4A573] hover:bg-[#E89460] text-[#1B3A47] font-bold text-xs shadow-warm gap-1.5">
                  Get Started <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>

            <div className="sm:hidden flex items-center">
              <button aria-label="Navigation menu" aria-expanded={isMobileMenuOpen} onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-2 rounded-md transition-colors text-[#1B3A47]">
                {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </nav>

        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="sm:hidden overflow-hidden border-b backdrop-blur-xl absolute top-[73px] left-0 right-0 z-40 bg-white/95 border-[#F4A573]/25 shadow-warm-lg"
            >
              <div className="px-4 py-4 flex flex-col gap-3">
                <Link href="/login" onClick={() => setIsMobileMenuOpen(false)}>
                  <Button variant="outline" className="w-full justify-start rounded-pill border-[#F4A573]/30 text-[#1B3A47] font-bold text-xs">
                    Sign In
                  </Button>
                </Link>
                <Link href="/login" onClick={() => setIsMobileMenuOpen(false)}>
                  <Button className="w-full justify-start rounded-pill bg-[#F4A573] hover:bg-[#E89460] text-[#1B3A47] font-bold text-xs shadow-warm gap-1.5">
                    Get Started <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Hero Header */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full pt-10 pb-4">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-pill bg-[#9DB67A]/20 text-[#1B3A47] text-xs font-bold uppercase tracking-wider mb-2">
              <span className="w-2 h-2 rounded-full bg-[#9DB67A] animate-pulse" />
              Live Radar
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-black text-[#1B3A47]">
              Explore Open Hackathons
            </h1>
            <p className="font-script text-2xl text-[#915325] mt-1 mb-6">
              find your team, choose your track, and build with calm focus
            </p>
          </motion.div>
        </div>

        {/* Filters and Content */}
        {PageContent}

        {/* Footer */}
        <footer className="border-t border-[#F4A573]/20 py-8 mt-auto bg-white/70">
          <div className="max-w-7xl mx-auto px-4 flex items-center justify-between text-sm text-[#5C6B7A]">
            <div className="flex items-center gap-2">
              <Logo size="sm" showText={true} />
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: "var(--bg-void)" }}>
          <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--purple-primary)" }} />
        </div>
      }
    >
      <DiscoverContent />
    </Suspense>
  );
}
