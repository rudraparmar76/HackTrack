"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { EmptyPanel, WorkspaceHeader } from "./workspace-ui";
import styles from "./workspace.module.css";
import { useToast } from "@/hooks/use-toast";
import {
  Users,
  Plus,
  X,
  Loader2,
  Search,
  MessageCircle,
  Trash2,
  Pencil,
  Send,
} from "lucide-react";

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
function TagInput({ label, value, onChange, presets, placeholder }: {
  label: string;
  value: string[];
  onChange: (tags: string[]) => void;
  presets: string[];
  placeholder: string;
}) {
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const selected = (name: string) => value.some(tag => tag.toLowerCase() === name.toLowerCase());
  const matches = presets.filter(option => !selected(option) && option.toLowerCase().includes(input.trim().toLowerCase()));

  function add(tag: string) {
    const text = tag.trim();
    if (!text) return;
    if (!selected(text)) onChange([...value, text]);
    setInput("");
    field.current?.focus();
    setOpen(false);
  }

  return (
    <div className="min-w-0 space-y-2" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <div className="flex items-end gap-2">
        <label className="flex-1">{label}
          <input className={styles.field} ref={field} placeholder={placeholder} value={input}
            onChange={e => { setInput(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
            onKeyDown={e => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); add(input); }
              if (e.key === "Escape") setOpen(false);
            }} />
        </label>
        <button type="button" className={styles.secondary} aria-label={`Add to ${label}`} disabled={!input.trim()} onClick={() => add(input)}>
          <Plus size={16} />
        </button>
      </div>
      {open && matches.length > 0 && (
        <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-[#e8dfd7] bg-[#fffbf7] p-2">
          {matches.map(option => (
            <button type="button" key={option} className="min-h-9 rounded-lg border border-[#eadfd6] bg-white px-2.5 text-sm hover:bg-orange-50"
              onMouseDown={e => e.preventDefault()} onClick={() => add(option)}>{option}</button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {value.map(tag => (
          <button type="button" key={tag} onClick={() => onChange(value.filter(v => v !== tag))}
            aria-label={`Remove ${tag}`} className={`${styles.tag} min-h-9 bg-[#eaf5ed] text-[#286342]`}>
            <span>{tag}</span><X size={15} className="shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
}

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
function LftPostCard({ post, onDelete }: {
  post: LftPost;
  onDelete: (id: string) => void;
}) {
  const handle = post.twitter_handle?.replace(/^@/, "");
  return (
    <article className={`${styles.tile} flex flex-col gap-4`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className={styles.avatar} aria-hidden="true">{post.display_name.charAt(0).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold">{post.display_name}{post.is_own && " (you)"}</h3>
          <time dateTime={post.created_at} className="text-sm text-[#526672]">{timeAgo(post.created_at)}</time>
        </div>
        {post.is_own && (
          <button className={`${styles.action} ${styles.danger}`} aria-label="Remove post" onClick={() => onDelete(post.id)}><Trash2 size={16} /></button>
        )}
      </div>
      <p className="whitespace-pre-line text-[15px] leading-6 text-[#405968]">{post.message}</p>
      <dl className="space-y-3">
        {[{ label: "Skills", items: post.skills, tone: "bg-[#eaf5ed] text-[#286342]" },
          { label: "Looking for", items: post.looking_for, tone: "bg-[#fff0df] text-[#82451e]" }].map(group => (
          <div key={group.label}>
            <dt className="mb-1.5 text-sm font-bold">{group.label}</dt>
            <dd className="flex flex-wrap gap-1.5">
              {group.items.map((item, index) => <span key={index} className={`${styles.tag} ${group.tone}`}><span>{item}</span></span>)}
            </dd>
          </div>
        ))}
      </dl>
      {(post.discord_handle || handle) && (
        <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-[#eee4db] pt-3 text-sm font-semibold">
          {post.discord_handle && <span>Discord · {post.discord_handle}</span>}
          {handle && <a href={`https://x.com/${encodeURIComponent(handle)}`} target="_blank" rel="noopener noreferrer"
            className="text-[#165e70] underline underline-offset-2">X · @{handle}</a>}
        </div>
      )}
    </article>
  );
}

export default function FindTeammates({ hackathonId }: FindTeammatesProps) {
  const supabase = createClient();
  const { toast } = useToast();
  const [posts, setPosts] = useState<LftPost[]>([]);
  const [loadError, setLoadError] = useState(false);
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
      if (!token) throw new Error();
      const res = await fetch(`${apiUrl}/api/hackathons/${hackathonId}/lft`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data)) throw new Error();
      setPosts(data);
      setLoadError(false);
    } catch {
      setLoadError(true);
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
    try {
      const token = await getToken();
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
          description: "Other participants can now see your post.",
        });
        resetForm();
        setFilterSkill("");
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
    if (!confirm("Remove your teammate post? Others won't be able to see it anymore.")) return;
    try {
      const token = await getToken();
      const res = await fetch(`${apiUrl}/api/lft/${postId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      setPosts(p => p.filter(pp => pp.id !== postId));
      toast({ title: "Post removed" });
      resetForm();
    } catch {
      toast({ title: "Failed to remove", variant: "destructive" });
    }
  };

  if (loading) return <p className={styles.panel} role="status">Loading teammate posts…</p>;

  return (
    <section className={`${styles.panel} space-y-5`}>
      <WorkspaceHeader icon={Users} title="Find teammates"
        subtitle={loadError ? "Posts unavailable" : posts.length ? `${posts.length} active ${posts.length === 1 ? "post" : "posts"} for this hackathon` : "Connect with other participants in this hackathon."}
        action={!loadError && !showForm && (
          <button className={styles.primary} onClick={startEdit}>
            {ownPost ? <><Pencil size={16} />Edit my post</> : <><Plus size={17} />Create post</>}
          </button>
        )} />
      {loadError ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
          <p>Couldn’t load teammate posts.</p>
          <button className={styles.secondary} onClick={fetchPosts}>Try again</button>
        </div>
      ) : showForm ? (
        <form className={`${styles.form} border-t border-[#eee4db] pt-5`} onSubmit={e => { e.preventDefault(); if (!submitting) handleSubmit(); }}>
          <h3 className="font-display text-lg">{editingPostId ? "Edit your post" : "Introduce yourself"}</h3>
          <p className="text-sm leading-6 text-[#526672]">Choose a suggestion or press Enter to add each skill and role. Your post and contact handles will be visible to people tracking this event.</p>
          <div className={styles.split}>
            <TagInput label="Your skills" presets={PRESET_SKILLS} value={formSkills} onChange={setFormSkills} placeholder="React, Python, Figma…" />
            <TagInput label="Roles needed" presets={PRESET_ROLES} value={formLookingFor} onChange={setFormLookingFor} placeholder="Designer, developer…" />
          </div>
          <div>
            <label>Message
              <textarea required maxLength={300} rows={4} value={formMessage} onChange={e => setFormMessage(e.target.value)}
                placeholder="What are you building, and who would you like to work with?" className={styles.field} />
            </label>
            <div className="mt-1 text-right text-xs text-[#526672]">{formMessage.length}/300</div>
          </div>
          <div className={styles.split}>
            <label>Discord (optional)<input className={styles.field} value={formDiscord} onChange={e => setFormDiscord(e.target.value)} placeholder="Username" /></label>
            <label>X (optional)<input className={styles.field} value={formTwitter} onChange={e => setFormTwitter(e.target.value)} placeholder="@username" /></label>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" disabled={submitting} className={styles.secondary} onClick={resetForm}>Cancel</button>
            <button className={styles.primary} disabled={submitting}>
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              {editingPostId ? "Save changes" : "Publish post"}
            </button>
          </div>
        </form>
      ) : posts.length ? (
        <>
          <div className="relative">
            <Search size={17} className="pointer-events-none absolute left-3 top-3.5 text-[#526672]" />
            <input type="search" aria-label="Filter by skill or role" value={filterSkill} onChange={e => setFilterSkill(e.target.value)}
              className={`${styles.field} !pl-10`} placeholder="Search skills or roles" />
          </div>
          {filteredPosts.length ? (
            <div className={styles.cards}>
              {filteredPosts.map(post => <LftPostCard key={post.id} post={post} onDelete={deletePost} />)}
            </div>
          ) : (
            <div role="status" className="text-center">
              <p className="mb-3 text-sm">No matching posts found.</p>
              <button className={styles.secondary} onClick={() => setFilterSkill("")}>Clear search</button>
            </div>
          )}
        </>
      ) : (
        <EmptyPanel icon={MessageCircle} title="No teammate posts yet">Share your skills and the roles you need to start a team.</EmptyPanel>
      )}
    </section>
  );
}
