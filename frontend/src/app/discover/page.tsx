"use client";

import LoadingState from "@/components/loading-state";

import { discoveryPreview } from "@/lib/discovery-preview";
import { CITY_GROUPS, nearestCity } from "@/lib/discovery-cities";
import { discoveryPlatforms } from "@/lib/platforms";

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
  CalendarDays,
  ArrowRight,
  Menu,
  X,
  MapPin,
  Loader2,
} from "lucide-react";
import { createBrowserClient } from "@supabase/ssr";
import { formatDate } from "@/lib/utils";
import EventMark from "@/components/event-mark";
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
  ...discoveryPlatforms.map(label => ({ label, value: label.toLowerCase() })),
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "deadline", label: "Deadline (Soonest)" },
  { value: "prize", label: "Prize Pool" },
];

const cardGrid = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,16.5rem),1fr))] gap-5";

function DeadlineBadge({ date, now }: { date: string; now: number }) {
  const remaining = Date.parse(date) - now;
  const days = Math.ceil(remaining / 86_400_000);
  const label = remaining <= 0 ? "Closed" : days === 1 ? "Under 24h" : `${days}d left`;
  const tone = remaining <= 0 ? "bg-slate-100 text-slate-700"
    : days <= 3 ? "bg-[#ffede2] text-[#963f17]" : "bg-[#eaf5ed] text-[#286342]";

  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${tone}`}>
      <Clock size={13} aria-hidden="true" />{label}
    </span>
  );
}

function SkeletonCard() {
  return (
    <div aria-hidden="true" className="rounded-[20px] border border-[#ecdccc] bg-white p-5 space-y-4 motion-safe:animate-pulse">
      <div className="flex items-center gap-3">
        <div className="size-14 rounded-2xl bg-orange-50" />
        <div className="h-4 w-1/3 rounded bg-orange-50" />
      </div>
      <div className="h-6 w-4/5 rounded bg-orange-50" />
      <div className="h-10 rounded bg-stone-100" />
      <div className="h-4 w-1/2 rounded bg-stone-100" />
      <div className="h-11 rounded-xl bg-orange-50" />
    </div>
  );
}

function HackathonCard({
  hackathon,
  now,
  onTrack,
  isTracking,
}: {
  hackathon: PublicHackathon;
  now: number;
  onTrack: (h: PublicHackathon) => void;
  isTracking: boolean;
}) {
  const source = safeWebUrl(hackathon.source_url);
  const deadline = hackathon.registration_deadline || hackathon.submission_deadline;
  const hasDate = deadline && Number.isFinite(Date.parse(deadline));
  const preview = discoveryPreview(hackathon.description, hackathon.name, Boolean(hackathon.registration_deadline));
  const mode = /\b(hybrid|offline|online)\b/i.exec(`${hackathon.name} ${hackathon.description ?? ""}`)?.[0];
  const tags = Array.from(new Set([mode, ...(hackathon.tags ?? [])]
    .filter((tag): tag is string => Boolean(tag?.trim()))
    .map(tag => tag.trim().toLowerCase()))).slice(0, 3);
  const platform = PLATFORM_OPTIONS.find(p => p.value === hackathon.platform?.toLowerCase())?.label;

  return (
    <article aria-labelledby={`event-${hackathon.id}`}
      className="flex min-w-0 flex-col rounded-[20px] border border-[#ebdaca] bg-white p-5 shadow-[0_3px_10px_rgba(80,48,22,0.045)] transition-[box-shadow,border-color] hover:border-[#dda67e] hover:shadow-warm focus-within:border-[#dda67e]">
      <div className="flex items-center gap-3">
        <EventMark name={hackathon.name} url={hackathon.banner_url} />
        <span className="min-w-0 flex-1 truncate text-sm font-bold text-[#475f6b]">
          {platform || hackathon.platform || "Hackathon"}
        </span>
        {hasDate && <DeadlineBadge date={deadline} now={now} />}
      </div>

      <h3 id={`event-${hackathon.id}`} className="mt-4 font-display text-lg leading-snug text-[#183a48] [overflow-wrap:anywhere]">
        {hackathon.name}
      </h3>
      {preview && (
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#526672] [overflow-wrap:anywhere]">
          {preview}
        </p>
      )}
      {tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {tags.map(tag => (
            <span key={tag} className="max-w-full truncate rounded-md bg-[#f4f5f5] px-2 py-1 text-xs font-semibold capitalize text-[#465b64]">
              {tag}
            </span>
          ))}
        </div>
      )}
      <div className="mt-auto pt-4">
        {hackathon.prize_pool && (
          <div className="mb-2 flex items-center gap-2 text-sm font-bold text-[#74451e] [overflow-wrap:anywhere]">
            <Trophy size={16} aria-hidden="true" className="shrink-0" />{hackathon.prize_pool}
          </div>
        )}
        {hasDate && (
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#465b64]">
            <CalendarDays size={16} aria-hidden="true" className="shrink-0" />
            <span>{hackathon.registration_deadline ? "Register" : "Submit"} by <time dateTime={deadline} title={new Date(deadline).toLocaleString()}>{formatDate(deadline)}</time></span>
          </div>
        )}
        <div className="mt-4 flex items-center gap-2 border-t border-[#eee6df] pt-4 text-sm font-bold">
          <button aria-label={`Track ${hackathon.name}`} onClick={() => onTrack(hackathon)}
            disabled={isTracking} aria-busy={isTracking}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#1B3A47] px-2 text-white transition-colors hover:bg-[#305868] disabled:opacity-60">
            {isTracking ? <Loader2 size={16} className="animate-spin" /> : <Bookmark size={16} />}
            {isTracking ? "Tracking\u2026" : "Track"}
          </button>
          {source && (
            <a href={source} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-[#edc8ab] bg-[#fff7ef] px-2 text-[#743c1c] transition-colors hover:bg-[#ffe6cf]"
              aria-label={`View ${hackathon.name} on ${hackathon.platform || "the event website"} (opens in new tab)`}>
              View <ExternalLink size={15} />
            </a>
          )}
        </div>
      </div>
    </article>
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
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [locationMessage, setLocationMessage] = useState("");
  const [detectingLocation, setDetectingLocation] = useState(false);

  const [authUser, setAuthUser] = useState<boolean | null>(null);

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
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
      if (event === "SIGNED_OUT" && active) setAuthUser(false);
    });
    supabase.auth.getUser().then(({ data }) => {
      if (active) setAuthUser(Boolean(data.user));
    }).catch(() => {
      if (active) setAuthUser(false);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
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
  function detectLocation() {
    if (!navigator.geolocation) {
      setLocationMessage("Location isn’t available in this browser. Choose a city from the list.");
      return;
    }

    setLocationMessage("");
    setDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setDetectingLocation(false);
        const detectedCity = nearestCity(coords);
        if (!detectedCity) {
          setLocationMessage("No listed city is within 50 km. Choose a city or search by place name.");
          return;
        }
        setCity(detectedCity);
        setPage(1);
        syncUrl({ city: detectedCity, page: 1 });
        setLocationMessage(`Nearest listed city: ${detectedCity}. Showing events that mention this city.`);
      },
      error => {
        setDetectingLocation(false);
        if (error.code === 1) {
          setLocationMessage("Location is blocked. Allow Location in your browser’s site settings and try again, or choose a city.");
        } else if (error.code === 3) {
          setLocationMessage("Location timed out. Try again or choose a city.");
        } else {
          setLocationMessage("Couldn’t find your location. Check your device’s location services or choose a city.");
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 }
    );
  }

  const handleTrack = async (hackathon: PublicHackathon) => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      const next = "/discover?" + new URLSearchParams({ search: hackathon.name }).toString();
      router.push("/login?next=" + encodeURIComponent(next));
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
        const saved = await res.json().catch(() => null);
        router.push(saved?.id ? "/hackathon/" + encodeURIComponent(saved.id) : "/dashboard");
      } else {
        toast({ title: "Could not track this event", description: res.status === 401
          ? "Sign in again to save this event." : "Try again in a moment.", variant: "destructive" });
      }
    } catch {
      toast({ title: "Couldn’t confirm the save", description: "Check your dashboard before trying again.", variant: "destructive" });
    } finally {
      setTrackingId(null);
    }
  };

  const contentWidth = authUser ? "w-full" : "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";
  const PageContent = (
    <>

      {/* Filters */}
      <div className={`${contentWidth} pb-6 relative z-10`}>
        <div className="flex flex-col gap-3">
          {/* Row 1: Search + Near Me */}
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative min-w-0 flex-[1_1_14rem] group">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#586976]" />
              <input
                type="text"
                aria-label="Search hackathons" placeholder="Search hackathons…"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setPage(1); syncUrl({ search: e.target.value, page: 1 }); }}
                className="w-full pl-10 pr-4 h-11 rounded-pill bg-white border border-[#F4A573]/30 text-[#1B3A47] placeholder:text-[#586976] font-sans font-semibold text-sm shadow-warm-sm focus:outline-none focus:ring-2 focus:ring-[#F4A573]"
              />
            </div>

            <div className="flex w-full flex-wrap gap-3 sm:w-auto sm:items-center">
              {/* City filter */}
              <div className="w-full sm:w-auto">
                <select aria-label="City" disabled={detectingLocation}
                  value={city}
                  onChange={(e) => {
                    setLocationMessage("");
                    setCity(e.target.value);
                    setPage(1);
                    syncUrl({ city: e.target.value, page: 1 });
                  }}
                  className="w-full sm:w-[180px] h-11 px-4 rounded-pill bg-white border border-[#F4A573]/30 text-[#1B3A47] font-sans font-semibold text-sm shadow-warm-sm appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#F4A573]"
                >
                  <option value="">All Cities</option>
                  {CITY_GROUPS.map((group) => (
                    <optgroup key={group.label} label={group.label} className="bg-white text-[#1B3A47]">
                      {group.cities.map(([c]) => (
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
                title="Find the nearest listed city within 50 km. Your coordinates stay on this device."
                onClick={detectLocation}
                disabled={detectingLocation}
                className="w-full sm:w-auto h-11 px-5 rounded-pill bg-white border border-[#F4A573]/30 text-[#1B3A47] hover:bg-[#F4A573]/15 font-sans font-bold text-sm shadow-warm-sm inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#165e70]"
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
              <div className="w-full sm:w-auto">
                <Select
                  value={platform}
                  onValueChange={(v) => {
                    setPlatform(v);
                    setPage(1);
                    syncUrl({ platform: v, page: 1 });
                  }}
                >
                  <SelectTrigger aria-label="Filter by platform"
                    className="w-full sm:w-[174px] h-11 rounded-pill bg-white border border-[#F4A573]/30 text-[#1B3A47] font-sans font-semibold text-sm shadow-warm-sm focus:ring-0 outline-none"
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
              <div className="w-full sm:w-auto">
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

          {locationMessage && (
            <p role="status" className="text-sm font-medium text-[#1B3A47]">{locationMessage}</p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Active filter pills */}
            {(city || (platform !== "all")) && (
              <div className="flex flex-wrap gap-2 items-center">
                <span className="text-xs font-semibold text-[#586976]">Filters</span>
                {city && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-[#9DB67A]/15 border border-[#9DB67A]/30 text-[#1B3A47] text-xs font-bold">
                    <MapPin className="w-3 h-3 text-[#9DB67A]" />
                    {city}
                    <button aria-label="Remove city filter" disabled={detectingLocation}
                      onClick={() => {
                        setLocationMessage("");
                        setCity("");
                        setPage(1);
                        syncUrl({ city: "", page: 1 });
                      }}
                      className="ml-1 grid size-6 place-items-center hover:text-[#93441c]"
                    >
                      ✕
                    </button>
                  </span>
                )}
                {platform !== "all" && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-pill bg-[#F4A573]/15 border border-[#F4A573]/30 text-[#1B3A47] text-xs font-bold">
                    {PLATFORM_OPTIONS.find(option => option.value === platform)?.label || platform}
                    <button aria-label="Remove platform filter"
                      onClick={() => {
                        setPlatform("all");
                        setPage(1);
                        syncUrl({ platform: "all", page: 1 });
                      }}
                      className="ml-1 grid size-6 place-items-center hover:text-[#93441c]"
                    >
                      ✕
                    </button>
                  </span>
                )}
              </div>
            )}

            {/* Count */}
            {!loading && !loadError && (
              <span role="status" className="ml-auto text-right text-sm font-semibold text-[#586976]">
                {pagination.total} hackathon{pagination.total !== 1 ? "s" : ""} found
                {city && ` near "${city}"`}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Grid */}
      <div className={`${contentWidth} pb-12 relative z-10 flex-1`}>
        {loadError ? (
          <div role="alert" className="py-12 text-center"><h2 className="font-bold">Couldn’t load hackathons</h2><p className="my-3">Your filters have been kept.</p><Button onClick={() => setRetry(n => n + 1)}>Try again</Button></div>
        ) : loading ? (
          <div className={cardGrid} role="status">
            <span className="sr-only">Loading hackathons…</span>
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
            <div className={cardGrid}>
              {hackathons.map((h) => (
                <HackathonCard
                  key={h.id}
                  hackathon={h}
                  now={now}
                  onTrack={handleTrack}
                  isTracking={trackingId === h.id}
                />
              ))}
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="mt-10 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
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
                <span className="text-sm font-semibold tabular-nums text-[#475f6b] sm:hidden" role="status">
                  {page} of {pagination.totalPages}
                </span>
                <div className="hidden items-center gap-1.5 sm:flex">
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
                        aria-label={`Page ${pageNum}`}
                        aria-current={page === pageNum ? "page" : undefined}
                        onClick={() => {
                          setPage(pageNum);
                          syncUrl({ page: pageNum });
                        }}
                        className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center transition-all ${
                          page === pageNum
                            ? "bg-[#F4A573] text-[#1B3A47] shadow-warm"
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

  if (authUser === null) return <LoadingState fullPage label="Loading Discover" />;
  if (authUser) {
    return <DashboardShell><header className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-bold">Discover hackathons</h1>
      <Link href="/radar" className="inline-flex min-h-11 items-center rounded-xl bg-[#1b3a47] px-4 text-sm font-bold text-white hover:bg-[#305868]">Set up opportunity alerts</Link>
    </header>{PageContent}</DashboardShell>;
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
              <Link href="/login?next=%2Fdiscover" className="inline-flex min-h-11 items-center justify-center px-4 rounded-pill border-[#F4A573]/35 text-[#1B3A47] hover:bg-[#F4A573]/15 font-bold text-xs bg-white shadow-warm-sm">Sign In</Link>
              <Link href="/login?mode=signup&next=%2Fdiscover" className="inline-flex min-h-11 items-center justify-center px-4 rounded-pill bg-[#F4A573] hover:bg-[#E89460] text-[#1B3A47] font-bold text-xs shadow-warm gap-1.5">Get Started <ArrowRight className="w-4 h-4" /></Link>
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
                <Link href="/login?next=%2Fdiscover" onClick={() => setIsMobileMenuOpen(false)} className="inline-flex min-h-11 items-center justify-center px-4 w-full justify-start rounded-pill border-[#F4A573]/30 text-[#1B3A47] font-bold text-xs">Sign In</Link>
                <Link href="/login?mode=signup&next=%2Fdiscover" onClick={() => setIsMobileMenuOpen(false)} className="inline-flex min-h-11 items-center justify-center px-4 w-full justify-start rounded-pill bg-[#F4A573] hover:bg-[#E89460] text-[#1B3A47] font-bold text-xs shadow-warm gap-1.5">Get Started <ArrowRight className="w-4 h-4" /></Link>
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
    <Suspense fallback={<LoadingState fullPage label="Loading Discover" />}>
      <DiscoverContent />
    </Suspense>
  );
}
