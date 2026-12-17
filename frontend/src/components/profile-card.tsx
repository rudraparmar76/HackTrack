import { Github, Linkedin, Twitter } from "lucide-react";
import { safeWebUrl } from "@/lib/urls";
import styles from "./workspace.module.css";

export interface ProfileDetails {
  display_name: string | null;
  username: string | null;
  bio: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  twitter_url: string | null;
  created_at: string;
}

export function ProfileCard({ profile, fallback, children }: {
  profile: ProfileDetails; fallback?: string; children?: React.ReactNode;
}) {
  const name = profile.display_name || profile.username || fallback || "Builder";
  const initials = name.trim().split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const links = [
    ["GitHub", Github, safeWebUrl(profile.github_url)],
    ["LinkedIn", Linkedin, safeWebUrl(profile.linkedin_url)],
    ["X / Twitter", Twitter, safeWebUrl(profile.twitter_url)],
  ] as const;
  return (
    <section className={`${styles.panel} space-y-4`}>
      <div className={styles.heading}>
        <div className="flex min-w-0 items-center gap-4">
          <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[#ffe5d2] font-display text-2xl text-[#834119]">{initials}</span>
          <div className="min-w-0">
            <h2 className="font-display text-2xl">{name}</h2>
            <p className="text-sm text-[#526672]">{profile.username && `@${profile.username} · `}Joined {new Date(profile.created_at).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</p>
          </div>
        </div>
        {children}
      </div>
      {profile.bio && <p className="max-w-2xl whitespace-pre-line leading-7">{profile.bio}</p>}
      {links.some(([, , url]) => url) && <div className="flex flex-wrap gap-2">
        {links.map(([label, Icon, url]) => url &&
          <a className={styles.secondary} href={url} target="_blank" rel="noopener noreferrer" key={label}><Icon size={16} />{label}</a>)}
      </div>}
    </section>
  );
}

export function ProfileStats({ metrics }: { metrics: [string, string | number][] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {metrics.map(([label, value]) => (
        <div className={styles.panel} key={label}>
          <dt className="text-sm text-[#526672]">{label}</dt>
          <dd className="mt-1 font-display text-2xl tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
