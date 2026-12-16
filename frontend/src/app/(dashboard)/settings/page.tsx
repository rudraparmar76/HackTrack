"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import {
  User,
  Settings,
  Loader2,
  Github,
  Linkedin,
  Twitter,
  Globe,
  Check,
  X,
  ExternalLink,
  Eye,
  EyeOff,
  Link2,
} from "lucide-react";

export default function SettingsPage() {
  const supabase = createClient();
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"account" | "profile">("account");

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
  const [isPublic, setIsPublic] = useState(true);

  // Username validation
  const [availability, setUsernameStatus] = useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");
  const [originalUsername, setOriginalUsername] = useState("");

  useEffect(() => {
    const getProfile = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setEmail(user.email || "");

      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
      try {
        const res = await fetch(`${apiUrl}/api/profile/me`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (res.ok) {
          const profile = await res.json();
          setName(profile.name || "");
          setAvatarUrl(profile.avatar_url || "");
          setUsername(profile.username || "");
          setOriginalUsername(profile.username || "");
          setDisplayName(profile.display_name || "");
          setBio(profile.bio || "");
          setGithubUrl(profile.github_url || "");
          setLinkedinUrl(profile.linkedin_url || "");
          setTwitterUrl(profile.twitter_url || "");
          setIsPublic(profile.is_public !== false);
        }
      } catch {}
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
        setUsernameStatus(res.status === 404 ? "available" : "taken");
      } catch {
        if (!controller.signal.aborted) setUsernameStatus("idle");
      }
    }, 500);

    return () => { clearTimeout(timer); controller.abort(); };
  }, [username, originalUsername]);

  const handleSaveAccount = async () => {
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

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
    setSaving(true);
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
    try {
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
      toast({ title: "Profile updated", description: "Your public profile has been saved." });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-[#F4A573]" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1B3A47] font-display flex items-center gap-3">
          <Settings className="w-7 h-7 text-[#F4A573]" /> Settings
        </h1>
        <p className="text-sm text-[#5C6B7A] mt-1">Manage your account credentials and personal profile.</p>
      </div>

      {/* Tab Switcher */}
      <div className="flex gap-1.5 bg-[#FFE8D6] p-1.5 rounded-full border border-[#F0D5BA] w-fit">
        <button
          onClick={() => setActiveTab("account")}
          className={`px-5 py-2 rounded-full text-xs font-semibold transition-all ${
            activeTab === "account"
              ? "bg-white text-[#1B3A47] shadow-sm"
              : "text-[#5C6B7A] hover:text-[#1B3A47]"
          }`}
        >
          <User className="w-3.5 h-3.5 inline mr-1.5 -mt-0.5" />
          Account
        </button>
        <button
          onClick={() => setActiveTab("profile")}
          className={`px-5 py-2 rounded-full text-xs font-semibold transition-all ${
            activeTab === "profile"
              ? "bg-white text-[#1B3A47] shadow-sm"
              : "text-[#5C6B7A] hover:text-[#1B3A47]"
          }`}
        >
          <Globe className="w-3.5 h-3.5 inline mr-1.5 -mt-0.5" />
          Public Profile
        </button>
      </div>

      {/* Account Tab */}
      {activeTab === "account" && (
        <div className="rounded-3xl p-6 sm:p-8 bg-white border border-[#F0D5BA] shadow-sm space-y-6">
          <div className="flex items-center gap-4">
            <Avatar className="w-16 h-16 border-2 border-[#F0D5BA]">
              <AvatarImage src={avatarUrl} />
              <AvatarFallback className="bg-[#FFE8D6] text-[#F4A573] text-xl font-bold">
                {(name || email || "U").charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-bold text-[#1B3A47] text-base">{name || "User"}</p>
              <p className="text-xs text-[#5C6B7A]">{email}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#1B3A47]">Full Name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] placeholder:text-[#8C9BA8] rounded-xl focus-visible:ring-[#F4A573]"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#1B3A47]">Email</Label>
              <Input
                value={email}
                disabled
                className="bg-[#FFF9F3] border-[#F0D5BA] text-[#5C6B7A] opacity-60 rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#1B3A47]">Avatar URL</Label>
              <Input
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://..."
                className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] placeholder:text-[#8C9BA8] rounded-xl focus-visible:ring-[#F4A573]"
              />
            </div>
          </div>

          <Button
            onClick={handleSaveAccount}
            disabled={saving}
            className="gap-2 text-xs font-medium rounded-full bg-[#F4A573] hover:bg-[#F2945B] text-white shadow-sm px-6 h-10"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Save Changes
          </Button>
        </div>
      )}

      {/* Profile Tab */}
      {activeTab === "profile" && (
        <div className="space-y-5">
          {/* Visibility Toggle */}
          <div className="rounded-3xl p-5 bg-white border border-[#F0D5BA] shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-3">
              {isPublic ? (
                <div className="w-10 h-10 rounded-full bg-[#EAF3DE] border border-[#9DB67A]/30 flex items-center justify-center">
                  <Eye className="w-5 h-5 text-[#9DB67A]" />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#F3EBF9] border border-[#B0A5D1]/30 flex items-center justify-center">
                  <EyeOff className="w-5 h-5 text-[#B0A5D1]" />
                </div>
              )}
              <div>
                <p className="text-sm font-bold text-[#1B3A47]">
                  Public Profile {isPublic ? "Enabled" : "Disabled"}
                </p>
                <p className="text-xs text-[#5C6B7A]">
                  {isPublic
                    ? "Anyone can view your profile and hackathon history"
                    : "Your profile is hidden from public view"}
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsPublic(!isPublic)}
              className={`relative w-12 h-6 rounded-full transition-colors duration-200 ${
                isPublic ? "bg-[#9DB67A]" : "bg-[#D5C2AF]"
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${
                  isPublic ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Profile Fields */}
          <div className="rounded-3xl p-6 sm:p-8 bg-white border border-[#F0D5BA] shadow-sm space-y-5">
            {/* Username */}
            <div className="space-y-1.5">
              <Label className="flex items-center gap-2 text-xs font-semibold text-[#1B3A47]">
                Username
                {usernameStatus === "checking" && (
                  <Loader2 className="w-3 h-3 animate-spin text-[#8C9BA8]" />
                )}
                {usernameStatus === "available" && (
                  <span className="flex items-center gap-1 text-xs text-[#9DB67A] font-semibold">
                    <Check className="w-3 h-3" /> Available
                  </span>
                )}
                {usernameStatus === "taken" && (
                  <span className="flex items-center gap-1 text-xs text-[#F5867B] font-semibold">
                    <X className="w-3 h-3" /> Taken
                  </span>
                )}
                {usernameStatus === "invalid" && (
                  <span className="flex items-center gap-1 text-xs text-[#F4A573] font-semibold">
                    <X className="w-3 h-3" /> Invalid
                  </span>
                )}
              </Label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-sm text-[#8C9BA8]">@</span>
                <Input
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                  className="pl-8 bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] placeholder:text-[#8C9BA8] rounded-xl focus-visible:ring-[#F4A573]"
                  placeholder="your-username"
                  maxLength={30}
                />
              </div>
              <p className="text-[11px] text-[#8C9BA8]">
                hack-track.tech/u/{username || "..."}
              </p>
            </div>

            {/* Display Name */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#1B3A47]">Display Name</Label>
              <Input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your display name"
                className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] placeholder:text-[#8C9BA8] rounded-xl focus-visible:ring-[#F4A573]"
              />
            </div>

            {/* Bio */}
            <div className="space-y-1.5">
              <Label className="flex items-center justify-between text-xs font-semibold text-[#1B3A47]">
                Bio
                <span className={`text-[11px] ${bio.length > 200 ? "text-[#F5867B] font-semibold" : "text-[#8C9BA8]"}`}>
                  {bio.length}/200
                </span>
              </Label>
              <Textarea
                value={bio}
                onChange={(e) => setBio(e.target.value.slice(0, 200))}
                placeholder="Builder, designer, mindful hacker..."
                rows={3}
                className="resize-none bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] placeholder:text-[#8C9BA8] rounded-xl focus-visible:ring-[#F4A573]"
              />
            </div>
          </div>

          {/* Social Links */}
          <div className="rounded-3xl p-6 sm:p-8 bg-white border border-[#F0D5BA] shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-[#1B3A47] flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#F4A573]" /> Social Links
            </h3>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5 text-xs font-semibold text-[#1B3A47]">
                  <Github className="w-3.5 h-3.5 text-[#5C6B7A]" /> GitHub
                </Label>
                <Input
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/username"
                  className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] placeholder:text-[#8C9BA8] rounded-xl focus-visible:ring-[#F4A573]"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5 text-xs font-semibold text-[#1B3A47]">
                  <Linkedin className="w-3.5 h-3.5 text-[#0A66C2]" /> LinkedIn
                </Label>
                <Input
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/username"
                  className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] placeholder:text-[#8C9BA8] rounded-xl focus-visible:ring-[#F4A573]"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5 text-xs font-semibold text-[#1B3A47]">
                  <Twitter className="w-3.5 h-3.5 text-[#1DA1F2]" /> Twitter / X
                </Label>
                <Input
                  value={twitterUrl}
                  onChange={(e) => setTwitterUrl(e.target.value)}
                  placeholder="https://twitter.com/username"
                  className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] placeholder:text-[#8C9BA8] rounded-xl focus-visible:ring-[#F4A573]"
                />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3">
            <Button
              onClick={handleSaveProfile}
              disabled={saving || usernameStatus === "taken" || usernameStatus === "invalid"}
              className="gap-2 text-xs font-medium rounded-full bg-[#F4A573] hover:bg-[#F2945B] text-white shadow-sm px-6 h-10"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Save Profile
            </Button>
            {username && isPublic && (
              <a
                href={`/u/${username}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4A573] hover:text-[#E07A3E] transition-colors"
              >
                View Public Profile <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
