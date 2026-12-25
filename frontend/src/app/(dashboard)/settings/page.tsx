"use client";

import {ConnectedApps} from "@/components/connections";
import LoadingState from "@/components/loading-state";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { Eye, Lock } from "lucide-react";
import Link from "next/link";
import { safeWebUrl } from "@/lib/urls";
import { DashboardPage } from "@/components/dashboard-page";
import { WorkspaceHeader } from "@/components/workspace-ui";
import styles from "@/components/workspace.module.css";
import layout from "@/components/dashboard-page.module.css";

export default function SettingsPage() {
  const supabase = createClient();
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!loading && window.location.hash === "#profile") {
      document.getElementById("profile")?.focus();
    }
  }, [loading]);

  // Account fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  // Profile fields
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [twitterUrl, setTwitterUrl] = useState("");
  const [isPublic, setIsPublic] = useState(false);

  // Username validation
  const [availability, setUsernameStatus] = useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");
  const [originalUsername, setOriginalUsername] = useState("");

  useEffect(() => {
    const getProfile = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return router.replace("/login");

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return router.replace("/login");
      setEmail(user.email || "");

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
      try {
        const res = await fetch(`${apiUrl}/api/profile/me`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (res.ok) {
          const profile = await res.json();
          setName(user.user_metadata.full_name ?? profile.name ?? "");
          setAvatarUrl(user.user_metadata.avatar_url ?? profile.avatar_url ?? "");
          setUsername(profile.username || "");
          setOriginalUsername(profile.username || "");
          setDisplayName(profile.display_name || "");
          setBio(profile.bio || "");
          setGithubUrl(profile.github_url || "");
          setLinkedinUrl(profile.linkedin_url || "");
          setTwitterUrl(profile.twitter_url || "");
          setIsPublic(profile.is_public === true);
        } else setFailed(true);
      } catch { setFailed(true); }
      setLoading(false);
    };
    getProfile();
  }, []);

  const usernameStatus = !username || username === originalUsername ? "idle"
    : !/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(username) ? "invalid" : availability;
  useEffect(() => {
    if (!username || username === originalUsername || !/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(username)) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
        setUsernameStatus("checking");
        const res = await fetch(`${apiUrl}/api/public/profile/${username}`, { signal: controller.signal });
        if (!controller.signal.aborted) setUsernameStatus(res.status === 404 ? "available" : res.ok ? "taken" : "idle");
      } catch {
        if (!controller.signal.aborted) setUsernameStatus("idle");
      }
    }, 500);

    return () => { clearTimeout(timer); controller.abort(); };
  }, [username, originalUsername]);

  const handleSaveAccount = async () => {
    if (avatarUrl && !safeWebUrl(avatarUrl)) return toast({ title: "Enter a valid web address for your avatar.", variant: "destructive" });
    setSaving(true);

    try {
      const { error } = await supabase.auth.updateUser({
        data: { full_name: name, avatar_url: avatarUrl },
      });
      if (error) throw error;
      toast({ title: "Account updated", description: "Your details have been saved." });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfile = async () => {
    if ([githubUrl, linkedinUrl, twitterUrl].some(link => link && !safeWebUrl(link))) {
      return toast({ title: "Enter valid web addresses for your social links.", variant: "destructive" });
    }
    setSaving(true);

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return router.replace("/login");
      const res = await fetch(`${apiUrl}/api/profile/me`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          username: username || null,
          display_name: displayName || null,
          bio: bio || null,
          github_url: githubUrl || null,
          linkedin_url: linkedinUrl || null,
          twitter_url: twitterUrl || null,
          is_public: isPublic,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save profile");
      }

      setOriginalUsername(username);
      router.refresh();
      toast({ title: "Profile updated", description: "Your public profile has been saved." });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const links = [
    ["GitHub", githubUrl, setGithubUrl],
    ["LinkedIn", linkedinUrl, setLinkedinUrl],
    ["X / Twitter", twitterUrl, setTwitterUrl],
  ] as const;
  const feedback = {
    idle: "Use 3–30 lowercase letters, numbers or internal hyphens.",
    checking: "Checking username…",
    taken: "This username is already in use.",
    invalid: "Use 3–30 lowercase letters or numbers, with hyphens only between them.",
    available: "No public profile found. Availability is confirmed on save.",
  };

  return (
    <DashboardPage title="Settings" subtitle="Manage connections, profile visibility and sign-in details."
      action={<Link href="/profile" className={styles.secondary}><Eye size={17} />My Profile</Link>}>
      {loading ? <LoadingState label="Loading settings" /> : failed ?
        <div role="alert" className={styles.panel}>Couldn’t load your settings. <button className={styles.secondary} onClick={() => location.reload()}>Retry</button></div> :
        <div className={styles.overview}>
          <ConnectedApps />
          <form id="profile" aria-label="Edit profile" tabIndex={-1} className={`${styles.panel} ${styles.form} scroll-mt-20`} onSubmit={e => { e.preventDefault(); void handleSaveProfile(); }}>
            <WorkspaceHeader title="Profile" subtitle="Choose a username, write a short introduction and add links." />
            <div className={layout.split}>
              <label>Display name<input className={styles.field} value={displayName} onChange={e => setDisplayName(e.target.value)} /></label>
              <label>Username
                <input className={styles.field} required={isPublic} maxLength={30} autoCapitalize="none" value={username}
                  aria-invalid={["invalid","taken"].includes(usernameStatus)} aria-describedby="username-hint"
                  onChange={e => { setUsernameStatus("idle"); setUsername(e.target.value.trim().toLowerCase()); }} />
              </label>
            </div>
            <p id="username-hint" role="status" className={`text-sm ${["taken","invalid"].includes(usernameStatus) ? "text-[#96332b]" : "text-[#526672]"}`}>{feedback[usernameStatus]}</p>
            <label>Bio<textarea className={styles.field} rows={3} maxLength={200} value={bio} onChange={e => setBio(e.target.value)} />
              <span className="text-right text-xs font-normal text-[#526672]">{bio.length} / 200</span>
            </label>
            <h3 className="border-t border-[#eadfd2] pt-4">Social links</h3>
            {links.map(([label, value, change]) => (
              <label key={label}>{label}<input type="url" placeholder="https://…" className={styles.field} value={value} onChange={e => change(e.target.value)} /></label>
            ))}
            <div className="flex items-start gap-3 rounded-[12px] bg-[#edf6f0] p-4">
              <input className="mt-1 size-5 shrink-0 accent-[#1b3a47]" type="checkbox" id="public" checked={isPublic} onChange={e => setIsPublic(e.target.checked)} />
              <label htmlFor="public" className="cursor-pointer">Make my profile public
                <span className="text-sm font-normal text-[#526672]">{isPublic
                  ? `Anyone can see your bio, links and public hackathon activity at /u/${username || "username"} once saved.`
                  : "Your profile page will be visible only to you."}</span>
              </label>
            </div>
            <button className={`${styles.primary} justify-self-start`} disabled={saving || ["invalid","taken","checking"].includes(usernameStatus)}>Save profile</button>
          </form>
          <form className={`${styles.panel} ${styles.form}`} onSubmit={e => { e.preventDefault(); void handleSaveAccount(); }}>
            <WorkspaceHeader title="Account" subtitle="Your sign-in details." />
            <div className="flex items-center gap-3">
              <Avatar className="size-12"><AvatarImage src={safeWebUrl(avatarUrl)} alt="" referrerPolicy="no-referrer" />
                <AvatarFallback>{(name || email).slice(0,1).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 text-sm"><span className="flex items-center gap-1 font-semibold"><Lock size={13} />Email</span>{email}</div>
            </div>
            <label>Full name<input className={styles.field} autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></label>
            <label>Avatar URL<input type="url" placeholder="https://…" className={styles.field} value={avatarUrl} onChange={e => setAvatarUrl(e.target.value)} /></label>
            <button className={styles.primary} disabled={saving}>Save account</button>
          </form>
        </div>}
    </DashboardPage>
  );
}
