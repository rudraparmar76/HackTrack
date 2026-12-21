import Link from "next/link";
import { redirect } from "next/navigation";
import { Calendar, Edit3, Globe, Lock, ArrowUpRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import DashboardShell from "@/components/DashboardShell";
import { DashboardPage } from "@/components/dashboard-page";
import { ProfileCard, ProfileStats, type ProfileDetails } from "@/components/profile-card";
import { WorkspaceHeader, EmptyPanel } from "@/components/workspace-ui";
import styles from "@/components/workspace.module.css";

export const metadata = { robots: { index: false, follow: false } };

export default async function MyProfilePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/profile");

  // The profiles table only exposes directory columns to authenticated clients.
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) redirect("/login?next=/profile");
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
  const [profile, activity] = await Promise.all([
    fetch(`${apiUrl}/api/profile/me`, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${session.access_token}` },
    }).then(async (res): Promise<(ProfileDetails & { is_public: boolean }) | null> =>
      res.ok ? res.json() : null
    ).catch(() => null),
    supabase.from("hackathons").select("id,name,status,platform,won").eq("user_id", user.id).order("created_at", { ascending: false }),
  ]);
  const events = activity.data || [];
  const published = profile?.is_public && profile.username;
  return (
    <DashboardShell>
      <DashboardPage scene="medal" title="My Profile" subtitle="Your personal view of the hackathons you track."
        action={<Link href="/settings" className={styles.primary}><Edit3 size={16} />Edit profile</Link>}>
        {profile ? (
          <ProfileCard profile={profile} fallback={user.user_metadata.full_name || user.user_metadata.name}>
            {published ? <Link className={styles.secondary} href={`/u/${profile.username}`}><Globe size={16} />View public profile<ArrowUpRight size={16} /></Link>
              : <span className={`${styles.tag} self-start bg-[#e5f2ea] text-[#24614e]`}><Lock size={14} />Private profile</span>}
          </ProfileCard>
        ) : <p role="alert" className={styles.panel}>Couldn’t load your profile. Refresh the page to try again.</p>}
        {activity.error ? <p role="alert" className={styles.panel}>Couldn’t load your activity.</p> : <>
          <ProfileStats metrics={[
            ["Tracked", events.length],
            ["Building", events.filter(h => h.status === "building").length],
            ["Submitted", events.filter(h => h.status === "submitted").length],
            ["Wins", events.filter(h => h.won || h.status === "won").length],
          ]} />
          <section className={`${styles.panel} space-y-4`}>
            <WorkspaceHeader icon={Calendar} title="Recently tracked" subtitle="Only you see this list, including your private events."
              action={<Link href="/dashboard" className={styles.secondary}>Dashboard</Link>} />
            {events.length ? <ul className="divide-y divide-[#ede5dc]">{events.slice(0, 6).map(h => (
              <li key={h.id}><Link className="flex flex-wrap items-center justify-between gap-2 py-3 hover:underline" href={`/hackathon/${h.id}`}>
                <span className="font-semibold">{h.name}<span className="block text-sm font-normal text-[#526672]">{h.platform}</span></span>
                <span className={`${styles.tag} capitalize bg-[#edf3f6]`}>{h.status}</span>
              </Link></li>
            ))}</ul> : <EmptyPanel icon={Calendar} title="No hackathons yet"><Link href="/hackathon/new" className="underline">Track your first hackathon</Link> to see it here.</EmptyPanel>}
          </section>
        </>}
      </DashboardPage>
    </DashboardShell>
  );
}
