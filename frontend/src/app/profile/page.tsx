import Link from "next/link";
import { redirect } from "next/navigation";
import { Edit3, Lock, ArrowUpRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import DashboardShell from "@/components/DashboardShell";
import { DashboardPage } from "@/components/dashboard-page";
import { ProfileCard, type ProfileDetails } from "@/components/profile-card";
import { WorkspaceHeader, EmptyPanel } from "@/components/workspace-ui";
import styles from "@/components/workspace.module.css";
import layout from "@/components/dashboard-page.module.css";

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
      <DashboardPage title="My Profile" subtitle={!activity.error && (
        <dl className={layout.metrics}>
          {[
            ["Tracked", events.length],
            ["Building", events.filter(h => h.status === "building").length],
            ["Submitted", events.filter(h => h.status === "submitted").length],
            ["Wins", events.filter(h => h.won || h.status === "won").length],
          ].map(([label, count]) => (
            <div key={label}><dt>{label}</dt><dd>{count}</dd></div>
          ))}
        </dl>
      )}
        action={<Link href="/settings#profile" className={styles.primary}><Edit3 size={16} />Edit profile</Link>}>
        {profile ? (
          <ProfileCard profile={profile} fallback={user.user_metadata.full_name || user.user_metadata.name}>
            {published ? <Link className={styles.secondary} href={`/u/${profile.username}`}>View public profile<ArrowUpRight size={16} /></Link>
              : <span className={`${styles.tag} self-start bg-[#e5f2ea] text-[#24614e]`}><Lock size={14} />Private profile</span>}
          </ProfileCard>
        ) : <p role="alert" className={styles.panel}>Couldn’t load your profile. Refresh the page to try again.</p>}
        {activity.error ? <p role="alert" className={styles.panel}>Couldn’t load your activity.</p> : <>
          <section className={`${styles.panel} space-y-4`}>
            <WorkspaceHeader title="Recently tracked" subtitle="Only you can see this list."
              action={<Link href="/dashboard" className={layout.quietLink}>All hackathons</Link>} />
            {events.length ? <ul className="divide-y divide-[#ede5dc]">{events.slice(0, 6).map(h => (
              <li key={h.id}><Link className="flex flex-wrap items-center justify-between gap-2 py-3 hover:underline" href={`/hackathon/${h.id}`}>
                <span className="font-semibold">{h.name}<span className="block text-sm font-normal text-[#526672]">{h.platform}</span></span>
                <span className={`${styles.tag} capitalize bg-[#edf6f0] text-[#225d43]`}>{h.status}</span>
              </Link></li>
            ))}</ul> : <EmptyPanel title="No hackathons yet"><Link href="/hackathon/new" className="underline">Track your first hackathon</Link> to see it here.</EmptyPanel>}
          </section>
        </>}
      </DashboardPage>
    </DashboardShell>
  );
}
