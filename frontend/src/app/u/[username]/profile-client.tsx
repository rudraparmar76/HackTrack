"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Calendar, Share2, Lock, Rocket, Zap, Flame, Trophy } from "lucide-react";
import Logo from "@/components/Logo";
import { createClient } from "@/lib/supabase/client";
import { ProfileCard, ProfileStats, type ProfileDetails } from "@/components/profile-card";
import { WorkspaceHeader, EmptyPanel } from "@/components/workspace-ui";
import { DashboardPage } from "@/components/dashboard-page";
import { useToast } from "@/hooks/use-toast";
import styles from "@/components/workspace.module.css";

interface ProfileData extends ProfileDetails {
  stats: {
    total_participated: number;
    wins: number;
    win_rate: string;
    platforms: string[];
    top_domains: string[];
    streak: number;
  };
  passports?: { share: string; title: string; event: string }[];
  recent_hackathons: {
    name: string;
    status: string;
    placement: string | null;
    platform: string | null;
    date?: string;
  }[];
}

export default function PublicProfileClient({ profileData: profile }: { profileData: ProfileData }) {
  const { toast } = useToast();
  const [viewer, setViewer] = useState<"owner" | "member" | "guest">("guest");
  useEffect(() => {
    const supabase = createClient();
    async function checkViewer() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("profiles").select("username").eq("id", user.id).single();
      setViewer(data?.username === profile.username ? "owner" : "member");
    }
    void checkViewer();
  }, [profile.username]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/u/${profile.username}`);
      toast({ title: "Profile link copied" });
    } catch {
      toast({ title: "Copy the profile link from your address bar.", variant: "destructive" });
    }
  }

  const { total_participated, wins, win_rate, streak, platforms, top_domains } = profile.stats;
  const achievements = [
    ["First Launch", Rocket, total_participated >= 1, "Join one hackathon"],
    ["On the Board", Trophy, wins >= 1, "Win a hackathon"],
    ["Hat Trick", Zap, wins >= 3, "Win three hackathons"],
    ["Serial Hacker", Flame, total_participated >= 10, "Join ten hackathons"],
  ] as const;

  return (
    <div className="ht-page min-h-screen text-[#1b3a47]">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6">
        <Link href="/"><Logo /></Link>
        <Link className={styles.secondary} href={viewer === "guest" ? "/login" : viewer === "owner" ? "/profile" : "/dashboard"}>
          {viewer === "guest" ? "Sign in" : viewer === "owner" ? "My Profile" : "Dashboard"}
        </Link>
      </nav>
      <main className="mx-auto max-w-6xl px-4">
        <DashboardPage scene="medal" title="Public profile" subtitle="Activity from public hackathons."
          action={viewer === "owner" && <button onClick={copyLink} className={styles.primary}><Share2 size={16} />Copy profile link</button>}>
          <ProfileCard profile={profile} />
          <ProfileStats metrics={[["Participated", total_participated], ["Wins", wins], ["Win rate", win_rate], ["Month streak", streak]]} />
          {profile.passports?.length ? <section className={styles.panel + " space-y-4"}>
            <WorkspaceHeader icon={Award} title="Hackathon Passport" subtitle="Case studies and contribution evidence shared by this builder." />
            <ul className="grid gap-3 sm:grid-cols-2">
              {profile.passports.map(entry => <li key={entry.share}>
                <Link href={"/passport/" + entry.share} prefetch={false} className="block rounded-2xl border border-[#eddccc] bg-[#fffbf6] p-4 hover:border-[#b57646]">
                  <span className="block text-sm text-[#566a74]">{entry.event}</span>
                  <strong className="text-lg">{entry.title} ↗</strong>
                </Link>
              </li>)}
            </ul>
          </section> : null}
          <div className={styles.overview}>
            <section className={`${styles.panel} space-y-5`}>
              <WorkspaceHeader icon={Calendar} title="Recent hackathons" subtitle="Up to six events, newest first." />
              {profile.recent_hackathons.length ? <ul className="divide-y divide-[#ede5dc]">
                {profile.recent_hackathons.map((event, i) => (
                  <li key={i} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span className="font-semibold">{event.name}<span className="block text-sm font-normal text-[#526672]">{event.platform}</span></span>
                    <span className={`${styles.tag} capitalize bg-[#edf3f6]`}>{event.placement || event.status}</span>
                  </li>
                ))}
              </ul> : <EmptyPanel title="No events shared" icon={Calendar}>Public hackathons will appear here.</EmptyPanel>}
              {[{ label: "Platforms", tags: platforms }, { label: "Top domains", tags: top_domains }].map(({ label, tags }) => !!tags.length &&
                <div key={label} className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{label}</h3>
                  {tags.map(tag => <span key={tag} className={`${styles.tag} bg-[#ffeddf]`}>{tag}</span>)}
                </div>)}
            </section>
            <section className={`${styles.panel} space-y-5`}>
              <WorkspaceHeader icon={Award} title="Achievements" subtitle={`${achievements.filter(a => a[2]).length} of ${achievements.length} unlocked`} />
              {achievements.map(([label, Icon, unlocked, requirement]) => (
                <div key={label} className="flex items-center gap-3">
                  <span className={`${styles.avatar} ${unlocked ? "" : "grayscale"}`}>{unlocked ? <Icon size={18} /> : <Lock size={16} />}</span>
                  <div><h3 className="font-semibold">{label}</h3><p className="text-sm text-[#526672]">{unlocked ? "Unlocked" : requirement}</p></div>
                </div>
              ))}
            </section>
          </div>
        </DashboardPage>
      </main>
    </div>
  );
}
