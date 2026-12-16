"use client";

import { safeWebUrl } from "@/lib/urls";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Logo from "@/components/Logo";
import { getStatusColor, getPlatformColor } from "@/lib/utils";
import {
  Github,
  Linkedin,
  Twitter,
  Trophy,
  Flame,
  Target,
  BarChart3,
  Calendar,
  Award,
  Share2,
  Lock,
  Rocket,
  Zap,
  Moon,
  Wind,
  Star,
  TrendingUp,
  Heart,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ProfileData {
  display_name: string;
  username: string;
  bio: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  twitter_url: string | null;
  created_at: string;
  stats: {
    total_participated: number;
    wins: number;
    win_rate: string;
    platforms: string[];
    top_domains: string[];
    streak: number;
  };
  recent_hackathons: {
    name: string;
    status: string;
    placement: string | null;
    platform: string | null;
    date?: string;
  }[];
}

interface Achievement {
  id: string;
  icon: React.ReactNode;
  label: string;
  unlocked: boolean;
  requirement?: string;
  color: string;
}

function hashColor(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 55%, 45%)`;
}

function getInitials(name: string | null | undefined): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}


export default function PublicProfileClient({
  profileData,
}: {
  profileData: ProfileData;
}) {
  const profile = profileData;
  const avatarColor = hashColor(profile.username);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isOwner, setIsOwner] = useState(false);
  const supabase = createClient();
  const { toast } = useToast();

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setCurrentUser(user);
      
      if (user) {
        const { data: userProfile } = await supabase
          .from("profiles")
          .select("username")
          .eq("id", user.id)
          .single();
        
        if (userProfile?.username === profileData.username) {
          setIsOwner(true);
        }
      }
    };
    getUser();
  }, []);

  // Build achievements based on stats — warm accent colors
  const achievements: Achievement[] = [
    {
      id: "first-launch",
      icon: <Rocket className="w-4 h-4" />,
      label: "First Launch",
      unlocked: profile.stats.total_participated >= 1,
      requirement: "Complete 1 hackathon",
      color: "#F4A573", // coral
    },
    {
      id: "on-the-board",
      icon: <Trophy className="w-4 h-4" />,
      label: "On The Board",
      unlocked: profile.stats.wins >= 1,
      requirement: "Win 1 hackathon",
      color: "#F5867B", // salmon
    },
    {
      id: "hat-trick",
      icon: <Zap className="w-4 h-4" />,
      label: "Hat Trick",
      unlocked: profile.stats.wins >= 3,
      requirement: "Win 3 hackathons",
      color: "#B0A5D1", // lavender
    },
    {
      id: "night-owl",
      icon: <Moon className="w-4 h-4" />,
      label: "Night Owl",
      unlocked: false,
      requirement: "Submit after midnight",
      color: "#5C6B7A", // secondary
    },
    {
      id: "speed-demon",
      icon: <Wind className="w-4 h-4" />,
      label: "Speed Demon",
      unlocked: false,
      requirement: "Submit 24+ hrs early",
      color: "#9DB67A", // sage
    },
    {
      id: "serial-hacker",
      icon: <Flame className="w-4 h-4" />,
      label: "Serial Hacker",
      unlocked: profile.stats.total_participated >= 10,
      requirement: "Complete 10 hackathons",
      color: "#F5867B", // salmon
    },
  ];

  const handleShareProfile = async () => {
    const url = `${window.location.origin}/u/${profile.username}`;
    try {
      await navigator.clipboard.writeText(url);
      toast({
        title: "✓ Link copied to clipboard",
        duration: 3000,
      });
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const joinDate = new Date(profile.created_at).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  return (
    <div
      className="min-h-screen"
      style={{ backgroundColor: "#FFEDD5" }}
    >
      {/* TOP NAVBAR — Warm floating pill */}
      <nav
        className="sticky top-0 z-40"
        style={{
          height: "56px",
          backgroundColor: "rgba(255, 237, 213, 0.85)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid rgba(244, 165, 115, 0.15)",
        }}
      >
        <div className="h-full flex items-center justify-between px-6 max-w-5xl mx-auto">
          {/* Left: Logo */}
          <Link href="/" className="flex items-center">
            <Logo size="sm" showText={true} />
          </Link>

          {/* Right: Sign in or User Status */}
          {!currentUser ? (
            <Link
              href="/login"
              className="px-5 py-2 rounded-full text-sm font-semibold transition-all hover:-translate-y-0.5"
              style={{
                backgroundColor: "#F4A573",
                color: "#ffffff",
                fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                boxShadow: "0 4px 12px rgba(244, 165, 115, 0.3)",
              }}
            >
              Sign in
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                style={{
                  backgroundColor: "#F4A573",
                  color: "#ffffff",
                }}
              >
                {getInitials(profile.display_name)}
              </div>
              <span
                className="text-sm font-medium"
                style={{
                  color: "#1B3A47",
                  fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                }}
              >
                {profile.display_name || profile.username}
              </span>
            </div>
          )}
        </div>
      </nav>

      {/* PROFILE HERO SECTION */}
      <div
        className="relative overflow-hidden"
        style={{
          background: `linear-gradient(180deg, #FFE2C5 0%, #FFEDD5 100%)`,
        }}
      >
        {/* Soft ambient blob */}
        <div
          className="absolute top-0 right-0 w-96 h-96 rounded-full pointer-events-none"
          style={{
            background: "radial-gradient(circle, rgba(176, 165, 209, 0.15) 0%, transparent 70%)",
            transform: "translate(30%, -30%)",
          }}
        />
        <div
          className="absolute bottom-0 left-0 w-80 h-80 rounded-full pointer-events-none"
          style={{
            background: "radial-gradient(circle, rgba(157, 182, 122, 0.12) 0%, transparent 70%)",
            transform: "translate(-30%, 30%)",
          }}
        />

        <div className="relative max-w-5xl mx-auto px-6 sm:px-10 py-12 sm:py-16">
          <div className="flex flex-col md:flex-row justify-between gap-10">
            {/* LEFT SIDE: Profile Info */}
            <div className="flex flex-col items-start gap-5">
              {/* Avatar */}
              <div
                className="w-24 h-24 rounded-full flex items-center justify-center text-3xl font-bold shadow-lg"
                style={{
                  background: `linear-gradient(135deg, #F4A573, #F5867B)`,
                  color: "#ffffff",
                  boxShadow: "0 8px 24px rgba(244, 165, 115, 0.35)",
                }}
              >
                {getInitials(profile.display_name)}
              </div>

              {/* Display Name */}
              <div className="space-y-1">
                <h1
                  className="text-2xl font-bold tracking-tight"
                  style={{
                    fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                    color: "#1B3A47",
                  }}
                >
                  {profile.display_name}
                </h1>

                {/* Username */}
                <p
                  className="text-sm font-medium"
                  style={{
                    color: "#5C6B7A",
                    fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                  }}
                >
                  @{profile.username}
                </p>
              </div>

              {/* Bio */}
              {profile.bio && (
                <p
                  className="text-sm max-w-md"
                  style={{
                    color: "#5C6B7A",
                    lineHeight: "1.7",
                    fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                  }}
                >
                  {profile.bio}
                </p>
              )}

              {/* Member since */}
              <p
                className="text-xs flex items-center gap-1.5"
                style={{
                  color: "#8C9BA8",
                  fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                }}
              >
                <Calendar className="w-3.5 h-3.5" />
                Joined {joinDate}
              </p>

              {/* Social Links Row */}
              <div className="flex gap-3">
                {profile.github_url && (
                  <a
                    href={safeWebUrl(profile.github_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 rounded-full flex items-center justify-center transition-all hover:-translate-y-0.5"
                    style={{
                      backgroundColor: "rgba(27, 58, 71, 0.08)",
                      color: "#5C6B7A",
                    }}
                  >
                    <Github className="w-4 h-4" />
                  </a>
                )}
                {profile.linkedin_url && (
                  <a
                    href={safeWebUrl(profile.linkedin_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 rounded-full flex items-center justify-center transition-all hover:-translate-y-0.5"
                    style={{
                      backgroundColor: "rgba(27, 58, 71, 0.08)",
                      color: "#5C6B7A",
                    }}
                  >
                    <Linkedin className="w-4 h-4" />
                  </a>
                )}
                {profile.twitter_url && (
                  <a
                    href={safeWebUrl(profile.twitter_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 rounded-full flex items-center justify-center transition-all hover:-translate-y-0.5"
                    style={{
                      backgroundColor: "rgba(27, 58, 71, 0.08)",
                      color: "#5C6B7A",
                    }}
                  >
                    <Twitter className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>

            {/* RIGHT SIDE: Stats Grid 2×2 */}
            <div className="grid grid-cols-2 gap-4 min-w-[280px] sm:min-w-[320px] self-start">
              {/* TOTAL */}
              <div
                className="rounded-2xl p-5 text-center transition-all hover:-translate-y-0.5"
                style={{
                  backgroundColor: "#ffffff",
                  boxShadow: "0 4px 16px rgba(244, 165, 115, 0.12)",
                }}
              >
                <div className="flex items-center justify-center mb-2">
                  <Target className="w-4 h-4" style={{ color: "#F4A573" }} />
                </div>
                <div
                  className="font-bold text-3xl"
                  style={{
                    color: "#1B3A47",
                    fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                  }}
                >
                  {profile.stats.total_participated}
                </div>
                <div
                  className="text-xs font-semibold uppercase tracking-wider mt-1"
                  style={{
                    color: "#8C9BA8",
                    fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                  }}
                >
                  Total
                </div>
              </div>

              {/* WINS */}
              <div
                className="rounded-2xl p-5 text-center transition-all hover:-translate-y-0.5"
                style={{
                  backgroundColor: "#ffffff",
                  boxShadow: "0 4px 16px rgba(244, 165, 115, 0.12)",
                }}
              >
                <div className="flex items-center justify-center mb-2">
                  <Trophy className="w-4 h-4" style={{ color: "#F5867B" }} />
                </div>
                <div
                  className="font-bold text-3xl"
                  style={{
                    color: "#1B3A47",
                    fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                  }}
                >
                  {profile.stats.wins}
                </div>
                <div
                  className="text-xs font-semibold uppercase tracking-wider mt-1"
                  style={{
                    color: "#8C9BA8",
                    fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                  }}
                >
                  Wins
                </div>
              </div>

              {/* WIN RATE */}
              <div
                className="rounded-2xl p-5 text-center transition-all hover:-translate-y-0.5"
                style={{
                  backgroundColor: "#ffffff",
                  boxShadow: "0 4px 16px rgba(244, 165, 115, 0.12)",
                }}
              >
                <div className="flex items-center justify-center mb-2">
                  <TrendingUp className="w-4 h-4" style={{ color: "#9DB67A" }} />
                </div>
                <div
                  className="font-bold text-3xl"
                  style={{
                    color: "#1B3A47",
                    fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                  }}
                >
                  {profile.stats.win_rate}
                </div>
                <div
                  className="text-xs font-semibold uppercase tracking-wider mt-1"
                  style={{
                    color: "#8C9BA8",
                    fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                  }}
                >
                  Win Rate
                </div>
              </div>

              {/* STREAK */}
              <div
                className="rounded-2xl p-5 text-center transition-all hover:-translate-y-0.5"
                style={{
                  backgroundColor: "#ffffff",
                  boxShadow: "0 4px 16px rgba(244, 165, 115, 0.12)",
                }}
              >
                <div className="flex items-center justify-center mb-2">
                  <Flame className="w-4 h-4" style={{ color: "#B0A5D1" }} />
                </div>
                <div
                  className="font-bold text-3xl"
                  style={{
                    color: "#1B3A47",
                    fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                  }}
                >
                  {profile.stats.streak}
                </div>
                <div
                  className="text-xs font-semibold uppercase tracking-wider mt-1"
                  style={{
                    color: "#8C9BA8",
                    fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                  }}
                >
                  Streak
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div className="max-w-5xl mx-auto px-6 sm:px-10 py-12 sm:py-16">

        {/* TOP DOMAINS — pill badges */}
        {profile.stats.top_domains && profile.stats.top_domains.length > 0 && (
          <div className="mb-12">
            <h2
              className="mb-5 text-sm font-bold uppercase tracking-wider flex items-center gap-2"
              style={{
                color: "#5C6B7A",
                fontFamily: "var(--font-nunito, Nunito, sans-serif)",
              }}
            >
              <Star className="w-4 h-4" style={{ color: "#F4A573" }} />
              Top Domains
            </h2>
            <div className="flex flex-wrap gap-2">
              {profile.stats.top_domains.map((domain, idx) => (
                <span
                  key={idx}
                  className="px-4 py-1.5 rounded-full text-xs font-semibold"
                  style={{
                    backgroundColor: idx === 0 ? "rgba(244, 165, 115, 0.15)" :
                                     idx === 1 ? "rgba(176, 165, 209, 0.15)" :
                                                 "rgba(157, 182, 122, 0.15)",
                    color: idx === 0 ? "#E89460" :
                           idx === 1 ? "#8A7DB8" :
                                       "#7FA05E",
                    fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                  }}
                >
                  {domain}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ACHIEVEMENTS SECTION */}
        {achievements.some((a) => a.unlocked) && (
          <div className="mb-12">
            <h2
              className="mb-5 text-sm font-bold uppercase tracking-wider flex items-center gap-2"
              style={{
                color: "#5C6B7A",
                fontFamily: "var(--font-nunito, Nunito, sans-serif)",
              }}
            >
              <Award className="w-4 h-4" style={{ color: "#B0A5D1" }} />
              Achievements
            </h2>

            <div className="flex flex-wrap gap-3">
              {achievements.map((achievement) => (
                <div
                  key={achievement.id}
                  className="flex items-center gap-2.5 rounded-full px-4 py-2.5 transition-all hover:-translate-y-0.5"
                  style={{
                    backgroundColor: achievement.unlocked
                      ? "#ffffff"
                      : "rgba(255, 255, 255, 0.5)",
                    opacity: achievement.unlocked ? 1 : 0.5,
                    filter: achievement.unlocked ? "grayscale(0)" : "grayscale(0.8)",
                    boxShadow: achievement.unlocked
                      ? "0 4px 12px rgba(244, 165, 115, 0.12)"
                      : "none",
                  }}
                  title={achievement.requirement}
                >
                  {!achievement.unlocked && (
                    <Lock className="w-3.5 h-3.5" style={{ color: "#8C9BA8" }} />
                  )}
                  {achievement.unlocked && (
                    <span style={{ color: achievement.color }}>
                      {achievement.icon}
                    </span>
                  )}
                  <span
                    className="text-xs font-semibold"
                    style={{
                      color: achievement.unlocked ? "#1B3A47" : "#8C9BA8",
                      fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                    }}
                  >
                    {achievement.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* RECENT HACKATHONS SECTION */}
        {profile.recent_hackathons.length > 0 && (
          <div>
            <h2
              className="mb-5 text-sm font-bold uppercase tracking-wider flex items-center gap-2"
              style={{
                color: "#5C6B7A",
                fontFamily: "var(--font-nunito, Nunito, sans-serif)",
              }}
            >
              <BarChart3 className="w-4 h-4" style={{ color: "#9DB67A" }} />
              Recent Hackathons
            </h2>

            <div className="space-y-3">
              {profile.recent_hackathons.slice(0, 6).map((hackathon, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-2xl p-5 transition-all hover:-translate-y-0.5"
                  style={{
                    backgroundColor: "#ffffff",
                    boxShadow: "0 2px 12px rgba(244, 165, 115, 0.08)",
                  }}
                >
                  {/* Left: Platform + Name */}
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {hackathon.platform && (
                      <span
                        className={`shrink-0 px-3 py-1 rounded-full text-[10px] font-bold uppercase ${getPlatformColor(
                          hackathon.platform
                        )}`}
                      >
                        {hackathon.platform}
                      </span>
                    )}
                    <span
                      className="text-sm font-semibold truncate"
                      style={{
                        color: "#1B3A47",
                        fontFamily: "var(--font-nunito, Nunito, sans-serif)",
                      }}
                    >
                      {hackathon.name}
                    </span>
                  </div>

                  {/* Right: Status + Placement */}
                  <div className="flex items-center gap-3 ml-4">
                    {hackathon.placement && (
                      <span
                        className="shrink-0 text-xs font-bold flex items-center gap-1"
                        style={{ color: "#F5867B" }}
                      >
                        🏆 {hackathon.placement}
                      </span>
                    )}
                    <span
                      className={`shrink-0 px-3 py-1 rounded-full text-[10px] font-bold ${getStatusColor(
                        hackathon.status
                      )}`}
                    >
                      {hackathon.status?.toUpperCase()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {profile.recent_hackathons.length === 0 && (
          <div className="text-center py-16">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
              style={{
                backgroundColor: "rgba(244, 165, 115, 0.1)",
              }}
            >
              <Heart
                className="w-7 h-7"
                style={{ color: "#F4A573", opacity: 0.5 }}
              />
            </div>
            <p
              className="text-sm font-medium"
              style={{
                color: "#8C9BA8",
                fontFamily: "var(--font-nunito, Nunito, sans-serif)",
              }}
            >
              No hackathon history yet — the journey begins soon ✨
            </p>
          </div>
        )}
      </div>

      {/* SHARE BUTTON — Fixed bottom-right, owner only */}
      {isOwner && (
        <button
          onClick={handleShareProfile}
          className="fixed bottom-8 right-8 px-5 py-3 rounded-full text-sm font-bold transition-all hover:-translate-y-1 flex items-center gap-2"
          style={{
            background: "linear-gradient(135deg, #F4A573, #F5867B)",
            color: "#ffffff",
            fontFamily: "var(--font-nunito, Nunito, sans-serif)",
            boxShadow: "0 8px 24px rgba(244, 165, 115, 0.35)",
          }}
        >
          <Share2 className="w-4 h-4" />
          Share Profile
        </button>
      )}
    </div>
  );
}
