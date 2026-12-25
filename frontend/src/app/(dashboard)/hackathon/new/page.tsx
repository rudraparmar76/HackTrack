"use client";

import { discoveryPlatforms } from "@/lib/platforms";
import { safeWebUrl } from "@/lib/urls";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { DashboardPage } from "@/components/dashboard-page";
import { WorkspaceHeader } from "@/components/workspace-ui";
import DocumentImport from "@/components/document-import";
import styles from "@/components/workspace.module.css";
import layout from "@/components/dashboard-page.module.css";
import { Plus, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";

interface ScrapedData {
  name: string;
  platform: string;
  banner_url: string;
  description: string;
  registration_deadline: string;
  submission_deadline: string;
  result_date?: string;
  prize_pool: string;
  team_size: { min: number; max: number };
  problem_statements: { track: string; title: string }[];
  resource_links?: { text: string; url: string; type: string }[];
  scrape_success: boolean;
  start_date?: string;
  end_date?: string;
}

export default function NewHackathonPage() {
  const router = useRouter();
  const supabase = createClient();
  const { toast } = useToast();

  const [url, setUrl] = useState("");
  const [scraping, setScraping] = useState(false);
  const [importError, setImportError] = useState("");
  const [scraped, setScraped] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [name, setName] = useState("");
  const [platform, setPlatform] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [registrationDeadline, setRegistrationDeadline] = useState("");
  const [submissionDeadline, setSubmissionDeadline] = useState("");
  const [resultDate, setResultDate] = useState("");
  const [prizePool, setPrizePool] = useState("");
  const [teamMin, setTeamMin] = useState("");
  const [teamMax, setTeamMax] = useState("");
  const [status, setStatus] = useState("interested");
  const [problemStatements, setProblemStatements] = useState<{ track: string; title: string }[]>([]);
  const [resourceLinks, setResourceLinks] = useState<{ text: string; url: string; type: string }[]>([]);
  const [inviteEmails, setInviteEmails] = useState("");

  const handleScrape = async () => {
    if (!url.trim()) return;
    setScraping(true);
    setScraped(false);
    setImportError("");
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Sign in again to import an event.");
      const res = await fetch(`${apiUrl}/api/scrape`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data: ScrapedData & { error?: string } = await res.json();
      if (!res.ok || !data.scrape_success) throw new Error(data.error || "Could not read this event. You can enter its details below.");

      setName(data.name || "");
      setPlatform(data.platform === "DevPost" ? "Devpost" : data.platform || "");
      setBannerUrl(data.banner_url || "");
      setDescription(data.description || "");
      setRegistrationDeadline(data.registration_deadline?.split("T")[0] || "");
      setSubmissionDeadline(data.submission_deadline?.split("T")[0] || "");
      setResultDate(data.result_date?.split("T")[0] || "");
      setStartDate(data.start_date?.split("T")[0] || "");
      setEndDate(data.end_date?.split("T")[0] || "");
      setPrizePool(data.prize_pool || "");
      setTeamMin(String(data.team_size?.min ?? ""));
      setTeamMax(String(data.team_size?.max ?? ""));
      setProblemStatements(data.problem_statements || []);
      setResourceLinks((data.resource_links || []).filter(link => safeWebUrl(link.url)));
      setScraped(true);

    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Import failed. Enter the details below.");
    } finally {
      setScraping(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast({ title: "Name required", description: "Please enter a hackathon name.", variant: "destructive" });
      return;
    }
    if ((teamMin && Number(teamMin) < 1) || (teamMax && Number(teamMax) < Math.max(1, Number(teamMin))) || (startDate && endDate && endDate < startDate)) {
      toast({ title: "Check the date range and team size", variant: "destructive" });
      return;
    }
    if ((url && !safeWebUrl(url)) || (bannerUrl && !safeWebUrl(bannerUrl))) {
      toast({ title: "Enter a valid web address for the event and banner", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: hack, error } = await supabase.from("hackathons").insert({
        user_id: user.id,
        name: name.trim(),
        url: url || null,
        platform: platform || null,
        banner_url: bannerUrl || null,
        description: description || null,
        start_date: startDate || null,
        end_date: endDate || null,
        registration_deadline: registrationDeadline || null,
        submission_deadline: submissionDeadline || null,
        result_date: resultDate || null,
        prize_pool: prizePool || null,
        team_size_min: parseInt(teamMin) || null,
        team_size_max: parseInt(teamMax) || null,
        resource_links: resourceLinks,
        status,
      }).select().single();

      if (error) throw error;

      // Insert problem statements
      if (problemStatements.length > 0 && hack) {
        const { error: trackError } = await supabase.from("problem_statements").insert(
          problemStatements.map((ps) => ({
            hackathon_id: hack.id,
            title: ps.title,
            track: ps.track,
          }))
        );
        if (trackError) toast({ title: "Event saved, but tracks could not be saved", variant: "destructive" });
      }

      const inviteList = inviteEmails
        .split(/[\n,]/)
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean);

      if (inviteList.length > 0 && hack) {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

        if (token) {
          const inviteResults = await Promise.allSettled(
            inviteList.map((email) =>
              fetch(`${apiUrl}/api/hackathons/${hack.id}/invites`, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ email, role: "Member" }),
              })
            )
          );

          const successfulInvites = inviteResults.filter((result) => result.status === "fulfilled" && result.value.ok).length;
          if (successfulInvites < inviteList.length) toast({ title: "Some invites could not be sent", description: "Open the team tab to review invitations.", variant: "destructive" });
          if (successfulInvites > 0) {
            toast({
              title: "Team invites sent",
              description: `${successfulInvites} teammate(s) were invited by email.`,
            });
          }
        }
      }

      toast({ title: "Hackathon added!", description: `${name} has been added to your dashboard.` });
      router.push(hack?.id ? "/hackathon/" + encodeURIComponent(hack.id) : "/dashboard");
    } catch (error: any) {
      toast({
        title: "Error saving",
        description: error.message || "Something went wrong.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const dates = [
    ["Registration deadline", registrationDeadline, setRegistrationDeadline],
    ["Start date", startDate, setStartDate],
    ["End date", endDate, setEndDate],
    ["Submission deadline", submissionDeadline, setSubmissionDeadline],
    ["Result date", resultDate, setResultDate],
  ] as const;

  return (
    <DashboardPage title="Track New" subtitle="Import an event or start with just the hackathon name.">
      <div className={layout.sheet}>
      <form className={styles.form} onSubmit={e => { e.preventDefault(); void handleScrape(); }}>
        <WorkspaceHeader title="Import from a link" />
        <div className="flex flex-wrap gap-3">
          <input aria-label="Hackathon URL" type="text" inputMode="url" autoComplete="url"
            onPaste={event => {
              const pasted = event.clipboardData.getData("text").trim();
              if (pasted && !/\s/.test(pasted) && (event.currentTarget.selectionEnd ?? 0) - (event.currentTarget.selectionStart ?? 0) === url.length) {
                event.preventDefault();
                setUrl(pasted.replace(/^(?:https?:\/\/)?(?=[\w.-]+\.)/i, "https://"));
                setScraped(false);
                setImportError("");
              }
            }} className={`${styles.field} flex-[1_1_18rem]`} placeholder="https://…" value={url}
            disabled={scraping} onChange={e => { setUrl(e.target.value); setScraped(false); setImportError(""); }} />
          <button className={styles.secondary} disabled={!safeWebUrl(url) || scraping || saving}>{scraping ? "Importing…" : "Import details"}</button>
        </div>
        {importError && <p role="alert" className="text-sm text-[#96332b]">{importError}</p>}
        {scraped && <p role="status" className="text-sm text-[#24614e]">Details imported. Check the dates and fill in anything missing.</p>}
      </form>
      <DocumentImport disabled={scraping||saving} apply={fields=>{
        let count=0;
        for(const [key,value,set] of [
          ["name",name,setName],["url",url,setUrl],["description",description,setDescription],
          ["registration_deadline",registrationDeadline,setRegistrationDeadline],["submission_deadline",submissionDeadline,setSubmissionDeadline],
          ["start_date",startDate,setStartDate],["end_date",endDate,setEndDate],["result_date",resultDate,setResultDate],
          ["team_size_min",teamMin,setTeamMin],["team_size_max",teamMax,setTeamMax],["prize_pool",prizePool,setPrizePool]
        ] as const){
          const field=fields[key];
          if(field&&!value.trim()&&(key!=="url"||safeWebUrl(field))){set(field);count++}
        }
        return count;
      }}/>
      </div>
      <form onSubmit={e => { e.preventDefault(); void handleSave(); }}>
        <fieldset disabled={scraping || saving} className="min-w-0 space-y-5">
          <div className={styles.overview}>
            <div className="min-w-0 space-y-5">
              <section className={`${styles.panel} ${styles.form}`}>
                <WorkspaceHeader title="Event details" subtitle="Only the hackathon name is required." />
                <label>Hackathon name<input className={styles.field} required value={name} onChange={e => setName(e.target.value)} placeholder="Enter the event name" /></label>
                <div className={layout.split}>
                  <label>Platform
                    <select className={styles.field} value={platform} onChange={e => setPlatform(e.target.value)}>
                      <option value="">Choose a platform</option>
                      {[...discoveryPlatforms.map(p => p === "DevPost" ? "Devpost" : p), "Other"].map(p => <option key={p}>{p}</option>)}
                    </select>
                  </label>
                  <label>Status
                    <select className={styles.field} value={status} onChange={e => setStatus(e.target.value)}>
                      {["Interested", "Registered", "Ideating", "Building", "Submitted", "Won", "Lost", "Withdrew"].map(p => <option key={p} value={p.toLowerCase()}>{p}</option>)}
                    </select>
                  </label>
                </div>
                <p className="text-sm text-[#526672]">Choose the stage you’ve already reached. Register and submit on the organizer’s site.</p>
                <label>Description<textarea className={styles.field} rows={4} value={description} onChange={e => setDescription(e.target.value)} placeholder="What are you building?" /></label>
                <div className={layout.split}>
                  <label>Prize pool<input className={styles.field} value={prizePool} onChange={e => setPrizePool(e.target.value)} /></label>
                  <label>Banner URL<input className={styles.field} type="url" value={bannerUrl} onChange={e => setBannerUrl(e.target.value)} placeholder="https://…" /></label>
                </div>
                {!!resourceLinks.length && <div className="flex flex-wrap gap-3">
                  {resourceLinks.map((link, i) => <a className="text-sm font-semibold underline" key={i} href={safeWebUrl(link.url)} target="_blank" rel="noopener noreferrer">{link.text || link.url}</a>)}
                </div>}
              </section>
              <section className={`${styles.panel} ${styles.form}`}>
                <WorkspaceHeader title="Tracks" subtitle="Keep the challenges you’re considering in one place."
                  action={<button type="button" className={styles.secondary} onClick={() => setProblemStatements([...problemStatements, { track: "", title: "" }])}><Plus size={16} />Add track</button>} />
                {problemStatements.map((ps, i) => (
                  <div key={i} className="flex items-end gap-2">
                    <div className={`${styles.split} flex-1 min-w-0`}>
                      {(["track", "title"] as const).map(key => (
                        <label key={key}>{key === "track" ? "Track name" : "Problem statement"}
                          <input required={key === "title"} className={styles.field} value={ps[key] || ""}
                            onChange={e => setProblemStatements(problemStatements.map((row, index) => index === i ? { ...row, [key]: e.target.value } : row))} />
                        </label>
                      ))}
                    </div>
                    <button type="button" aria-label={`Remove track ${i + 1}`} className={`${styles.action} ${styles.danger}`} onClick={() => setProblemStatements(problemStatements.filter((_, index) => index !== i))}><Trash2 size={17} /></button>
                  </div>
                ))}
              </section>
              <details className={styles.panel}>
                <summary className={layout.disclosure}>
                  <span>Team size and invitations{(teamMin || teamMax) && (
                    <span className="block text-sm font-medium text-[#506672]">
                      {teamMin && teamMax ? `${teamMin}–${teamMax} members` : teamMin ? "Minimum " + teamMin : "Maximum " + teamMax}
                    </span>
                  )}</span>
                </summary>
                <div className={styles.form + " mt-3"}>
                <div className={layout.split}>
                  <label>Minimum<input className={styles.field} type="number" min={1} value={teamMin} onChange={e => setTeamMin(e.target.value)} /></label>
                  <label>Maximum<input className={styles.field} type="number" min={teamMin || 1} value={teamMax} onChange={e => setTeamMax(e.target.value)} /></label>
                </div>
                <label>Invite teammates<textarea rows={2} className={styles.field} value={inviteEmails} onChange={e => setInviteEmails(e.target.value)} placeholder="Email addresses" /></label>
                <p className="text-sm text-[#526672]">Separate addresses with commas or new lines. Saving sends the invitations.</p>
                </div>
              </details>
            </div>
            <div className="min-w-0 space-y-5">
              <section className={`${styles.panel} ${styles.form}`}>
                <WorkspaceHeader title="Key dates" subtitle="Use the organizer’s latest dates." />
                {dates.map(([label, value, change]) => <label key={label}>{label}<input type="date" className={styles.field} value={value} onChange={e => change(e.target.value)} /></label>)}
              </section>
              {inviteEmails.trim() && <p className={layout.muted}>Saving this event will send the invitations listed under Team size and invitations.</p>}
              <div className="flex flex-wrap justify-end gap-3">
                <Link className={styles.secondary} href="/dashboard">Cancel</Link>
                <button className={styles.primary} disabled={saving || scraping}>{saving ? "Saving…" : "Track hackathon"}</button>
              </div>
            </div>
          </div>
        </fieldset>
      </form>
    </DashboardPage>
  );
}
