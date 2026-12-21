"use client";

import { CompatibilityPanel, MatchDetails, type Matching } from "./compatibility";
import LoadingState from "@/components/loading-state";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";
import { useId, useState, useEffect, useCallback, useRef, useMemo } from "react";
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
  invite_status: "available" | "own" | "member" | "pending" | "full" | "owner_only" | "unavailable";
  skills: string[];
  looking_for: string[];
  message: string;
  discord_handle: string | null;
  twitter_handle: string | null;
  is_active: boolean;
  created_at: string;
  display_name: string;
  is_own?: boolean;
  matching?: Matching;
}

interface FindTeammatesProps {
  hackathonId: string;
  isOwner: boolean;
  roles: string[];
  onInvited: () => void;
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
  const listId = useId();
  const [active, setActive] = useState(-1);
  const [above, setAbove] = useState(false);
  const selected = (name: string) => value.some(tag => tag.toLowerCase() === name.toLowerCase());
  const matches = presets.filter(option => !selected(option) && option.toLowerCase().includes(input.trim().toLowerCase()));
  const expanded = open && matches.length > 0;

  function show() {
    const rect = field.current?.getBoundingClientRect();
    if (rect) setAbove(window.innerHeight - rect.bottom < 235 && rect.top > 235);
    setActive(-1);
    setOpen(true);
  }

  useEffect(() => {
    if (expanded && active >= 0) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [listId, active, expanded]);

  function add(tag: string) {
    const text = tag.trim();
    if (!text) return;
    if (!selected(text)) onChange([...value, text]);
    setInput("");
    field.current?.focus();
    setOpen(false);
  }

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex items-end gap-2">
        <div className="relative min-w-0 flex-1">
          <label>{label}
            <input className={styles.field} ref={field} placeholder={placeholder} value={input}
              role="combobox" autoComplete="off" aria-autocomplete="list" aria-expanded={expanded}
              aria-controls={expanded ? listId : undefined}
              aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
              onChange={e => { setInput(e.target.value); show(); }}
              onFocus={show} onClick={show} onBlur={() => setOpen(false)}
              onKeyDown={e => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === "Enter") {
                  e.preventDefault();
                  add(expanded && active >= 0 ? matches[active] : input);
                } else if (e.key === "Escape" && open) {
                  e.preventDefault();
                  setOpen(false);
                } else if (matches.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
                  e.preventDefault();
                  if (!expanded) show();
                  const step = e.key === "ArrowDown" ? 1 : -1;
                  const start = expanded && active >= 0 ? active : step === 1 ? -1 : 0;
                  setActive((start + step + matches.length) % matches.length);
                }
              }} />
          </label>
          {expanded && (
            <ul id={listId} role="listbox" aria-label={label} className={styles.suggestions}
              style={above ? { bottom: "calc(100% + 4px)" } : { top: "calc(100% + 8px)" }}
              onMouseDown={e => e.preventDefault()}>
              {matches.map((option, i) => (
                <li key={option} role="option" id={`${listId}-${i}`} aria-selected={i === active}
                  onClick={() => add(option)}>{option}</li>
              ))}
            </ul>
          )}
        </div>
        <button type="button" className={styles.secondary} aria-label={`Add to ${label}`} disabled={!input.trim()} onClick={() => add(input)}>
          <Plus size={16} />
        </button>
      </div>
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
function PostInvite({ post, roles, send }: {
  post: LftPost;
  roles: string[];
  send: (id: string, role: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState("Member");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (post.invite_status !== "available") {
    const labels = { pending: "Invite pending", member: "On your team", full: "Team full",
      unavailable: "Invitations unavailable", own: "", owner_only: "" };
    return <span role="status" className={`${styles.tag} bg-[#eaf5ed] text-[#286342]`}>{labels[post.invite_status]}</span>;
  }

  return (
    <Dialog open={open} onOpenChange={next => { if (!busy) { setError(""); setOpen(next); } }}>
      <DialogTrigger asChild>
        <button type="button" className={styles.secondary}><Send size={16} />Invite to team</button>
      </DialogTrigger>
      <DialogContent className={`${styles.dialog} bg-white text-[#1b3a47]`}>
        <DialogHeader>
          <DialogTitle>Invite {post.display_name} to your team?</DialogTitle>
          <DialogDescription>We’ll email an invitation that expires in 7 days. Their email stays private until they accept.</DialogDescription>
        </DialogHeader>
        <form className={styles.form} onSubmit={async e => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          setError("");
          try {
            await send(post.id, role);
            setOpen(false);
          } catch (err) {
            setError(err instanceof Error ? err.message : "Couldn’t send the invitation. Try again.");
          } finally {
            setBusy(false);
          }
        }}>
          <label>Team role
            <select className={styles.field} value={role} disabled={busy} onChange={e => setRole(e.target.value)}>
              {roles.map(option => <option key={option}>{option}</option>)}
            </select>
          </label>
          {error && <p role="alert" className="text-sm text-[#96332b]">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={styles.secondary} disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className={styles.primary} disabled={busy}>
              {busy && <Loader2 className="motion-safe:animate-spin" size={16} />}{busy ? "Sending…" : "Send invite"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LftPostCard({ post, onDelete, invite, explanation }: {
  explanation?: React.ReactNode;
  post: LftPost;
  onDelete: (id: string) => void;
  invite: React.ReactNode;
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
      {explanation}
      {invite && <div>{invite}</div>}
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

export default function FindTeammates({ hackathonId, isOwner, roles, onInvited }: FindTeammatesProps) {
  const supabase = createClient();
  const { toast } = useToast();
  const [posts, setPosts] = useState<LftPost[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [browse, setBrowse] = useState(false);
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

  async function invite(id: string, role: string, fromMatch = false) {
    const token = await getToken();
    if (!token) throw new Error("Sign in again to invite a teammate.");
    const response = await fetch(`${apiUrl}/api/hackathons/${hackathonId}/invites`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ post_id: id, role, from_match: fromMatch }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Couldn’t send the invitation. Try again.");
    setPosts((current) => current.map((post) => (post.id === id ? { ...post, invite_status: "pending" } : post)));
    toast({ title: result.already_invited ? "Invite already pending" : "Invitation sent" });
    onInvited();
  }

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
  const ownPost = useMemo(() => posts.find((p) => p.is_own && p.matching), [posts]);
  const matching = ownPost?.matching;
  const recommended = !browse && !!matching?.settings;
  const matches = useMemo(() => new Map(matching?.matches.map((match) => [match.id, match])), [matching]);

  // Filter posts
  const filteredPosts = useMemo(() => {
    const byId = new Map(posts.map((p) => [p.id, p]));
    const visible = recommended ? Array.from(matches.keys()).flatMap((id) => byId.get(id) || []) : posts;
    if (!filterSkill.trim()) return visible;
    const q = filterSkill.toLowerCase();
    return visible.filter(
      (p) =>
        p.skills.some((s) => s.toLowerCase().includes(q)) ||
        p.looking_for.some((r) => r.toLowerCase().includes(q)),
    );
  }, [posts, filterSkill, matches, recommended]);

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
      setPosts((p) => p.filter((pp) => pp.id !== postId));
      toast({ title: "Post removed" });
      resetForm();
    } catch {
      toast({ title: "Failed to remove", variant: "destructive" });
    }
  };

  if (loading) return <LoadingState label="Loading teammate posts" />;

  return (
    <section className={`${styles.panel} space-y-5`}>
      <WorkspaceHeader
        icon={Users}
        title="Find teammates"
        subtitle={
          loadError
            ? "Posts unavailable"
            : posts.length
              ? `${posts.length} active ${posts.length === 1 ? "post" : "posts"} for this hackathon`
              : "Connect with other participants in this hackathon."
        }
        action={
          !loadError &&
          !showForm && (
            <button className={styles.primary} onClick={startEdit}>
              {ownPost ? (
                <>
                  <Pencil size={16} />
                  Edit my post
                </>
              ) : (
                <>
                  <Plus size={17} />
                  Create post
                </>
              )}
            </button>
          )
        }
      />
      {!isOwner && (
        <p className="text-sm text-[#526672]">Only the workspace owner can invite people to this team.</p>
      )}
      {loadError ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
          <p>Couldn’t load teammate posts.</p>
          <button className={styles.secondary} onClick={fetchPosts}>
            Try again
          </button>
        </div>
      ) : showForm ? (
        <form
          className={`${styles.form} border-t border-[#eee4db] pt-5`}
          onSubmit={(e) => {
            e.preventDefault();
            if (!submitting) handleSubmit();
          }}
        >
          <h3 className="font-display text-lg">{editingPostId ? "Edit your post" : "Introduce yourself"}</h3>
          <p className="text-sm leading-6 text-[#526672]">
            Choose a suggestion or press Enter to add each skill and role. Your post and contact handles will be
            visible to people tracking this event.
          </p>
          <div className={styles.split}>
            <TagInput
              label="Your skills"
              presets={PRESET_SKILLS}
              value={formSkills}
              onChange={setFormSkills}
              placeholder="React, Python, Figma…"
            />
            <TagInput
              label="Roles needed"
              presets={PRESET_ROLES}
              value={formLookingFor}
              onChange={setFormLookingFor}
              placeholder="Designer, developer…"
            />
          </div>
          <div>
            <label>
              Message
              <textarea
                required
                maxLength={300}
                rows={4}
                value={formMessage}
                onChange={(e) => setFormMessage(e.target.value)}
                placeholder="What are you building, and who would you like to work with?"
                className={styles.field}
              />
            </label>
            <div className="mt-1 text-right text-xs text-[#526672]">{formMessage.length}/300</div>
          </div>
          <div className={styles.split}>
            <label>
              Discord (optional)
              <input
                className={styles.field}
                value={formDiscord}
                onChange={(e) => setFormDiscord(e.target.value)}
                placeholder="Username"
              />
            </label>
            <label>
              X (optional)
              <input
                className={styles.field}
                value={formTwitter}
                onChange={(e) => setFormTwitter(e.target.value)}
                placeholder="@username"
              />
            </label>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" disabled={submitting} className={styles.secondary} onClick={resetForm}>
              Cancel
            </button>
            <button className={styles.primary} disabled={submitting}>
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              {editingPostId ? "Save changes" : "Publish post"}
            </button>
          </div>
        </form>
      ) : (
        <>
          <CompatibilityPanel
            matching={matching}
            startPost={startEdit}
            refresh={fetchPosts}
            skills={(tags, setTags) => (
              <TagInput
                label="Missing skills"
                value={tags}
                onChange={setTags}
                presets={PRESET_SKILLS}
                placeholder="Add a skill and press Enter"
              />
            )}
            save={async (settings) => {
              const token = await getToken();
              if (!token) throw Error("Sign in again to update matching.");
              const response = await fetch(apiUrl + "/api/hackathons/" + hackathonId + "/compatibility", {
                method: "POST",
                headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
                body: JSON.stringify({ enabled: !!settings, settings }),
              });
              if (!response.ok) throw Error((await response.json()).error || "Couldn’t save preferences.");
              setBrowse(false);
              setFilterSkill("");
              await fetchPosts();
              toast({
                title: settings ? "Matching preferences saved" : "Matching off",
                description: settings ? undefined : "Preferences cleared. Your regular post stays visible.",
              });
            }}
          />
          {matching?.settings && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Teammate view">
              <button
                className={recommended ? styles.primary : styles.secondary}
                aria-pressed={recommended}
                onClick={() => {
                  setBrowse(false);
                  setFilterSkill("");
                }}
              >
                Recommended ({matches.size})
              </button>
              <button
                className={!recommended ? styles.primary : styles.secondary}
                aria-pressed={!recommended}
                onClick={() => {
                  setBrowse(true);
                  setFilterSkill("");
                }}
              >
                All posts ({posts.length})
              </button>
            </div>
          )}
          {posts.length ? (
            <>
              {(!recommended || matches.size > 0) && (
                <div className="relative">
                  <Search size={17} className="pointer-events-none absolute left-3 top-3.5 text-[#526672]" />
                  <input
                    type="search"
                    aria-label="Filter by skill or role"
                    value={filterSkill}
                    onChange={(e) => setFilterSkill(e.target.value)}
                    className={`${styles.field} !pl-10`}
                    placeholder="Search skills or roles"
                  />
                </div>
              )}
              {filteredPosts.length ? (
                <div className={styles.cards}>
                  {filteredPosts.map((post) => (
                    <LftPostCard
                      key={post.id}
                      post={post}
                      onDelete={deletePost}
                      explanation={
                        recommended &&
                        matching?.settings &&
                        matches.has(post.id) && (
                          <MatchDetails match={matches.get(post.id)!} settings={matching.settings} />
                        )
                      }
                      invite={
                        isOwner &&
                        !post.is_own && (
                          <PostInvite
                            post={post}
                            roles={roles}
                            send={(id, role) => invite(id, role, recommended)}
                          />
                        )
                      }
                    />
                  ))}
                </div>
              ) : (
                (!recommended || matches.size > 0) && (
                  <div role="status" className="text-center">
                    <p className="mb-3 text-sm">No matching posts found.</p>
                    <button className={styles.secondary} onClick={() => setFilterSkill("")}>
                      Clear search
                    </button>
                  </div>
                )
              )}
            </>
          ) : (
            <EmptyPanel icon={MessageCircle} title="No teammate posts yet">
              Share your skills and the roles you need to start a team.
            </EmptyPanel>
          )}
        </>
      )}
    </section>
  );
}
