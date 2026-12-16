"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Users,
  Plus,
  X,
  ChevronDown,
  ChevronUp,
  Loader2,
  Search,
  MessageCircle,
  Trash2,
  Pencil,
  Send,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

// ─── Constants ──────────────────────────────────────────────────────────────
const PRESET_SKILLS = [
  "React", "Next.js", "Vue", "Angular", "Svelte",
  "Node.js", "Express", "Python", "Django", "Flask", "FastAPI",
  "Java", "Go", "Rust", "C++",
  "TypeScript", "JavaScript",
  "Machine Learning", "Deep Learning", "NLP", "Computer Vision",
  "Flutter", "React Native", "Swift", "Kotlin",
  "UI/UX Design", "Figma", "Graphic Design",
  "AWS", "GCP", "Azure", "Docker", "Kubernetes",
  "PostgreSQL", "MongoDB", "Firebase", "Supabase",
  "Solidity", "Web3", "Blockchain",
  "Data Science", "Data Engineering",
  "DevOps", "CI/CD",
];

const PRESET_ROLES = [
  "Frontend Dev", "Backend Dev", "Full Stack Dev",
  "ML Engineer", "Data Scientist", "AI/ML",
  "Designer", "UI/UX Designer",
  "Mobile Dev", "iOS Dev", "Android Dev",
  "DevOps Engineer", "Cloud Engineer",
  "Project Manager", "Presenter",
  "Blockchain Dev", "Smart Contract Dev",
  "Data Engineer", "QA/Tester",
];

interface LftPost {
  id: string;
  hackathon_id: string;
  user_id: string;
  skills: string[];
  looking_for: string[];
  message: string;
  discord_handle: string | null;
  twitter_handle: string | null;
  is_active: boolean;
  created_at: string;
  display_name: string;
  is_own?: boolean;
}

interface FindTeammatesProps {
  hackathonId: string;
}

// ─── Tag Input Component ───────────────────────────────────────────────────
function TagInput({
  value,
  onChange,
  presets,
  placeholder,
  color = "coral",
}: {
  value: string[];
  onChange: (tags: string[]) => void;
  presets: string[];
  placeholder: string;
  color?: "coral" | "lavender" | "sage";
}) {
  const [input, setInput] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(
    () =>
      presets.filter(
        (p) =>
          p.toLowerCase().includes(input.toLowerCase()) &&
          !value.includes(p)
      ),
    [presets, input, value]
  );

  const addTag = (tag: string) => {
    const t = tag.trim();
    if (t && !value.includes(t)) {
      onChange([...value, t]);
    }
    setInput("");
  };

  const removeTag = (tag: string) => {
    onChange(value.filter((v) => v !== tag));
  };

  // Close dropdown on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const pillColor =
    color === "lavender"
      ? "bg-[#F3EBF9] text-[#6E59A8] border-[#B0A5D1]/30"
      : color === "sage"
      ? "bg-[#EAF3DE] text-[#2D5A27] border-[#9DB67A]/30"
      : "bg-[#FFF0E6] text-[#E07A3E] border-[#F4A573]/30";

  return (
    <div ref={wrapperRef} className="relative">
      {/* Selected tags */}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {value.map((tag) => (
            <span
              key={tag}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium border ${pillColor}`}
            >
              {tag}
              <button
                onClick={() => removeTag(tag)}
                className="hover:opacity-70 transition-opacity"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="relative">
        <Input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setShowDropdown(true);
          }}
          onFocus={() => setShowDropdown(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && input.trim()) {
              e.preventDefault();
              addTag(input);
            }
            if (e.key === "Backspace" && !input && value.length > 0) {
              removeTag(value[value.length - 1]);
            }
          }}
          placeholder={placeholder}
          className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm pr-8 text-[#1B3A47] placeholder:text-[#8C9BA8] rounded-xl"
        />
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C9BA8]" />
      </div>

      {/* Dropdown */}
      <AnimatePresence>
        {showDropdown && filtered.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className="absolute z-50 mt-1 w-full max-h-48 overflow-y-auto rounded-2xl border border-[#F0D5BA] bg-white shadow-lg p-1"
          >
            {filtered.slice(0, 15).map((opt) => (
              <button
                key={opt}
                onClick={() => {
                  addTag(opt);
                  setShowDropdown(false);
                }}
                className="w-full text-left px-3.5 py-2 text-xs text-[#1B3A47] hover:bg-[#FFF5EA] rounded-xl transition-colors font-medium"
              >
                {opt}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Time Ago ───────────────────────────────────────────────────────────────
function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

// ─── Post Card ──────────────────────────────────────────────────────────────
function LftPostCard({
  post,
  onEdit,
  onDelete,
}: {
  post: LftPost;
  onEdit: () => void;
  onDelete: (id: string) => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8, height: 0 }}
      transition={{ duration: 0.25 }}
      className={`rounded-2xl p-5 border transition-all ${
        post.is_own 
        ? "border-[#F4A573] bg-[#FFF8F2] shadow-sm" 
        : "border-[#F0D5BA] bg-white hover:border-[#F4A573] hover:shadow-md"
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#FFE8D6] flex items-center justify-center text-sm font-bold text-[#F4A573] shrink-0 border border-[#F0D5BA]">
            {post.display_name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#1B3A47] truncate flex items-center gap-2">
              {post.display_name}
              {post.is_own && (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#FFE8D6] text-[#F4A573] border border-[#F0D5BA]">
                  You
                </span>
              )}
            </p>
            <p className="text-xs text-[#8C9BA8]">{timeAgo(post.created_at)}</p>
          </div>
        </div>
        {post.is_own && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={onEdit}
              className="p-1.5 rounded-full text-[#5C6B7A] hover:text-[#1B3A47] hover:bg-[#FFF5EA] transition-all"
              title="Edit post"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onDelete(post.id)}
              className="p-1.5 rounded-full text-[#5C6B7A] hover:text-[#F5867B] hover:bg-[#FDE8E7] transition-all"
              title="Remove post"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Message */}
      <p className="text-sm text-[#5C6B7A] leading-relaxed mb-4">{post.message}</p>

      {/* Skills */}
      <div className="mb-3">
        <p className="text-[10px] uppercase tracking-wider text-[#8C9BA8] font-bold mb-1.5">My Skills</p>
        <div className="flex flex-wrap gap-1.5">
          {post.skills.map((s) => (
            <span
              key={s}
              className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#FFF0E6] text-[#E07A3E] border border-[#F4A573]/25"
            >
              {s}
            </span>
          ))}
        </div>
      </div>

      {/* Looking for */}
      <div className="mb-4">
        <p className="text-[10px] uppercase tracking-wider text-[#8C9BA8] font-bold mb-1.5">Looking For</p>
        <div className="flex flex-wrap gap-1.5">
          {post.looking_for.map((r) => (
            <span
              key={r}
              className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F3EBF9] text-[#6E59A8] border border-[#B0A5D1]/30"
            >
              {r}
            </span>
          ))}
        </div>
      </div>

      {/* Contact */}
      {(post.discord_handle || post.twitter_handle) && (
        <div className="flex items-center gap-2 pt-3 border-t border-[#F0D5BA]">
          {post.discord_handle && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[#F0F2FA] text-[#5865F2] border border-[#5865F2]/20">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
              </svg>
              {post.discord_handle}
            </span>
          )}
          {post.twitter_handle && (
            <a
              href={`https://twitter.com/${post.twitter_handle.replace("@", "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[#F0F7FD] text-[#1DA1F2] border border-[#1DA1F2]/20 hover:bg-[#E5F2FB] transition-colors"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
              </svg>
              @{post.twitter_handle.replace("@", "")}
            </a>
          )}
        </div>
      )}
    </motion.div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────
export default function FindTeammates({ hackathonId }: FindTeammatesProps) {
  const supabase = createClient();
  const { toast } = useToast();
  const [posts, setPosts] = useState<LftPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterSkill, setFilterSkill] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [formSkills, setFormSkills] = useState<string[]>([]);
  const [formLookingFor, setFormLookingFor] = useState<string[]>([]);
  const [formMessage, setFormMessage] = useState("");
  const [formDiscord, setFormDiscord] = useState("");
  const [formTwitter, setFormTwitter] = useState("");
  const [editingPostId, setEditingPostId] = useState<string | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

  const getToken = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token || "";
  }, [supabase]);

  // Fetch posts
  const fetchPosts = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(`${apiUrl}/api/hackathons/${hackathonId}/lft`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (Array.isArray(data)) setPosts(data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [apiUrl, hackathonId, getToken]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- State is populated after the asynchronous session and data requests.
    void fetchPosts();
  }, [fetchPosts]);

  // Check if user already has a post
  const ownPost = useMemo(() => posts.find((p) => p.is_own), [posts]);

  // Filter posts
  const filteredPosts = useMemo(() => {
    if (!filterSkill.trim()) return posts;
    const q = filterSkill.toLowerCase();
    return posts.filter(
      (p) =>
        p.skills.some((s) => s.toLowerCase().includes(q)) ||
        p.looking_for.some((r) => r.toLowerCase().includes(q))
    );
  }, [posts, filterSkill]);

  // Open form for editing
  const startEdit = useCallback(() => {
    if (ownPost) {
      setFormSkills(ownPost.skills);
      setFormLookingFor(ownPost.looking_for);
      setFormMessage(ownPost.message);
      setFormDiscord(ownPost.discord_handle || "");
      setFormTwitter(ownPost.twitter_handle || "");
      setEditingPostId(ownPost.id);
    }
    setShowForm(true);
  }, [ownPost]);

  // Reset form
  const resetForm = () => {
    setFormSkills([]);
    setFormLookingFor([]);
    setFormMessage("");
    setFormDiscord("");
    setFormTwitter("");
    setEditingPostId(null);
    setShowForm(false);
  };

  // Submit (upsert)
  const handleSubmit = async () => {
    if (formSkills.length === 0) {
      toast({ title: "Add at least one skill", variant: "destructive" });
      return;
    }
    if (formLookingFor.length === 0) {
      toast({ title: "Add at least one role you're looking for", variant: "destructive" });
      return;
    }
    if (!formMessage.trim()) {
      toast({ title: "Write a short message", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    const token = await getToken();
    try {
      const res = await fetch(`${apiUrl}/api/hackathons/${hackathonId}/lft`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          skills: formSkills,
          looking_for: formLookingFor,
          message: formMessage.trim().slice(0, 300),
          discord_handle: formDiscord.trim() || null,
          twitter_handle: formTwitter.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Error", description: data.error, variant: "destructive" });
      } else {
        toast({
          title: editingPostId ? "Post updated!" : "Post published!",
          description: "Your profile is now visible to other participants.",
        });
        resetForm();
        fetchPosts();
      }
    } catch {
      toast({ title: "Network error", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  // Delete post
  const deletePost = async (postId: string) => {
    if (!confirm("Remove your LFT post? Others won't be able to see it anymore.")) return;
    const token = await getToken();
    try {
      const res = await fetch(`${apiUrl}/api/lft/${postId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setPosts((p) => p.filter((pp) => pp.id !== postId));
        toast({ title: "Post removed" });
        resetForm();
      }
    } catch {
      toast({ title: "Failed to remove", variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-[#F4A573]" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl p-5 border border-[#F0D5BA] bg-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-10 h-10 rounded-full flex items-center justify-center bg-[#FFE8D6] text-[#F4A573] border border-[#F0D5BA]">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#1B3A47]">
                Find Teammates
              </h3>
              <p className="text-xs text-[#5C6B7A]">
                {posts.length} {posts.length === 1 ? "person" : "people"} looking for teammates
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={ownPost ? startEdit : () => setShowForm(!showForm)}
            className={`gap-1.5 text-xs h-9 rounded-full font-medium shrink-0 ${
              ownPost
                ? "bg-[#FFE8D6] text-[#F4A573] hover:bg-[#FFDBC1] border border-[#F0D5BA]"
                : "bg-[#F4A573] hover:bg-[#F2945B] text-white shadow-sm"
            }`}
          >
            {ownPost ? (
              <>
                <Pencil className="w-3.5 h-3.5" /> Edit Your Post
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" /> Post Your Profile
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Post Form (collapsible) */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <div className="rounded-2xl p-6 space-y-4 border border-[#F0D5BA] bg-white shadow-md">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-[#1B3A47] flex items-center gap-2">
                  <span className="text-[#F4A573]"><MessageCircle className="w-4 h-4" /></span>
                  {editingPostId ? "Edit Your Post" : "Post Your Profile"}
                </h4>
                <button
                  onClick={resetForm}
                  className="p-1 rounded-full text-[#8C9BA8] hover:text-[#1B3A47] hover:bg-[#FFF5EA] transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Skills */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#1B3A47]">Your Skills *</Label>
                <TagInput
                  value={formSkills}
                  onChange={setFormSkills}
                  presets={PRESET_SKILLS}
                  placeholder="Search or type a skill, press Enter..."
                  color="coral"
                />
              </div>

              {/* Looking for */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#1B3A47]">Looking For *</Label>
                <TagInput
                  value={formLookingFor}
                  onChange={setFormLookingFor}
                  presets={PRESET_ROLES}
                  placeholder="Search or type a role, press Enter..."
                  color="lavender"
                />
              </div>

              {/* Message */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold text-[#1B3A47]">Message *</Label>
                  <span
                    className={`text-[11px] ${
                      formMessage.length > 280
                        ? "text-[#F5867B] font-semibold"
                        : "text-[#8C9BA8]"
                    }`}
                  >
                    {formMessage.length}/300
                  </span>
                </div>
                <textarea
                  value={formMessage}
                  onChange={(e) => setFormMessage(e.target.value.slice(0, 300))}
                  placeholder="Tell others about yourself and what you're looking for..."
                  className="w-full bg-[#FFF9F3] border border-[#F0D5BA] rounded-xl px-3 py-2.5 text-sm text-[#1B3A47] placeholder:text-[#8C9BA8] focus:outline-none focus:ring-2 focus:ring-[#F4A573] min-h-[80px] resize-none transition-all"
                  maxLength={300}
                />
              </div>

              {/* Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#1B3A47]">Discord Handle</Label>
                  <Input
                    value={formDiscord}
                    onChange={(e) => setFormDiscord(e.target.value)}
                    placeholder="username#0000"
                    className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm text-[#1B3A47] rounded-xl placeholder:text-[#8C9BA8]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#1B3A47]">Twitter/X Handle</Label>
                  <Input
                    value={formTwitter}
                    onChange={(e) => setFormTwitter(e.target.value)}
                    placeholder="@username"
                    className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm text-[#1B3A47] rounded-xl placeholder:text-[#8C9BA8]"
                  />
                </div>
              </div>

              {/* Submit */}
              <Button
                onClick={handleSubmit}
                disabled={submitting}
                className="w-full gap-2 text-xs bg-[#F4A573] hover:bg-[#F2945B] text-white font-medium rounded-full h-10 shadow-sm"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {editingPostId ? "Update Post" : "Publish Post"}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search / Filter */}
      {posts.length > 0 && (
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C9BA8]" />
          <Input
            value={filterSkill}
            onChange={(e) => setFilterSkill(e.target.value)}
            placeholder="Filter by skill or role..."
            className="pl-10 bg-white border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm h-10 text-[#1B3A47] placeholder:text-[#8C9BA8] rounded-full shadow-sm"
          />
          {filterSkill && (
            <button
              onClick={() => setFilterSkill("")}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8C9BA8] hover:text-[#1B3A47] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Posts List */}
      <div className="space-y-3">
        <AnimatePresence mode="popLayout">
          {filteredPosts.map((post) => (
            <LftPostCard
              key={post.id}
              post={post}
              onEdit={startEdit}
              onDelete={deletePost}
            />
          ))}
        </AnimatePresence>

        {/* Filter no results */}
        {filterSkill && filteredPosts.length === 0 && posts.length > 0 && (
          <div className="text-center py-10 bg-white rounded-2xl border border-[#F0D5BA]">
            <Search className="w-10 h-10 text-[#D5C2AF] mx-auto mb-3" />
            <p className="text-sm font-semibold text-[#1B3A47]">No results for &quot;{filterSkill}&quot;</p>
            <p className="text-xs text-[#5C6B7A] mt-1">Try a different skill or role name</p>
          </div>
        )}

        {/* Empty state */}
        {posts.length === 0 && (
          <div className="text-center py-14 bg-white rounded-2xl border border-[#F0D5BA]">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#FFE8D6] flex items-center justify-center border border-[#F0D5BA]">
              <Users className="w-8 h-8 text-[#F4A573]" />
            </div>
            <p className="text-base font-bold text-[#1B3A47] mb-1">No one&apos;s looking for teammates yet</p>
            <p className="text-xs text-[#5C6B7A] mb-4">Be the first to post your profile!</p>
            <Button
              size="sm"
              onClick={() => setShowForm(true)}
              className="gap-1.5 text-xs bg-[#F4A573] hover:bg-[#F2945B] text-white font-medium rounded-full shadow-sm"
            >
              <Plus className="w-3 h-3" /> Post Your Profile
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
