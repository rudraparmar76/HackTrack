"use client";

import { safeWebUrl } from "@/lib/urls";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  Link2,
  Loader2,
  CheckCircle2,
  FileText,
  ArrowLeft,
  Sparkles,
  Trash2,
  Calendar,
  Users,
} from "lucide-react";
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
        body: JSON.stringify({ url }),
      });
      const data: ScrapedData & { error?: string } = await res.json();
      if (!res.ok || !data.scrape_success) throw new Error(data.error || "Could not read this event. You can enter its details below.");

      if (data.scrape_success || data.name) {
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
        setResourceLinks(data.resource_links || []);
        setScraped(true);

        toast({
          title: data.scrape_success ? "Scraped successfully!" : "Partial data extracted",
          description: data.scrape_success
            ? "Review the imported fields and add any missing details."
            : "Some fields were extracted. Fill in the rest manually.",
        });
      } else {
        toast({
          title: "Scraping failed",
          description: "Could not extract data. Please fill in the fields manually.",
          variant: "destructive",
        });
      }
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Import failed. Enter the details below.");
      toast({
        title: "Scraping failed",
        description: "Server error. Please fill in details manually.",
        variant: "destructive",
      });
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
        name,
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
      router.push("/dashboard");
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

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-12">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          href="/dashboard"
          aria-label="Back to dashboard"
          className="p-2.5 rounded-full border border-[#F0D5BA] bg-white hover:bg-[#FFF5EA] text-[#5C6B7A] hover:text-[#1B3A47] transition-all shadow-sm"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1B3A47] font-display">
            Add Hackathon
          </h1>
          <p className="text-xs sm:text-sm text-[#5C6B7A] mt-0.5">
            Paste a link to auto-fill details or enter them manually.
          </p>
        </div>
      </div>

      {/* URL Scraper */}
      <div className="rounded-3xl p-6 sm:p-7 space-y-4 border border-[#F0D5BA] bg-white shadow-sm relative overflow-hidden">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-10 h-10 rounded-full bg-[#FFE8D6] border border-[#F0D5BA] flex items-center justify-center text-[#915325]">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-sm sm:text-base text-[#1B3A47]">
              Smart Link Scraper
            </h2>
            <p className="text-xs text-[#5C6B7A] mt-0.5">
              Supports Devfolio, Unstop, Devpost, and DoraHacks
            </p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 w-full">
            <Link2 className="absolute left-3.5 top-3 h-4 w-4 text-[#586976]" />
            <Input
              aria-label="Hackathon event URL" type="url" disabled={scraping} placeholder="https://…"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="pl-10 w-full bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm text-[#1B3A47] placeholder:text-[#586976] rounded-xl h-10"
            />
          </div>
          <Button
            onClick={handleScrape}
            disabled={scraping || !url.trim()}
            className="gap-2 w-full sm:w-auto text-xs font-semibold rounded-full bg-[#F4A573] hover:bg-[#F2945B] text-[#1B3A47] shadow-sm h-10 px-5 disabled:opacity-50"
          >
            {scraping ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Extracting...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> Autofill
              </>
            )}
          </Button>
        </div>
        {importError && <p role="alert" className="text-sm text-red-800">{importError}</p>}
        {scraped && (
          <div role="status" className="flex items-center gap-2 text-xs font-medium text-[#2D5A27] bg-[#EAF3DE] border border-[#9DB67A]/30 p-2.5 rounded-xl">
            <CheckCircle2 className="w-4 h-4 text-[#9DB67A] shrink-0" />
            Data extracted! Review and adjust the details below before saving.
          </div>
        )}
      </div>

      {/* Form */}
      <div className="rounded-3xl p-6 sm:p-8 space-y-6 border border-[#F0D5BA] bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-[#F0D5BA] pb-4">
          <div className="w-10 h-10 rounded-full bg-[#FFE8D6] border border-[#F0D5BA] flex items-center justify-center text-[#915325]">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-base text-[#1B3A47]">
              Event Details
            </h2>
            <p className="text-xs text-[#5C6B7A]">Core information about the hackathon</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="hackathon-name" className="text-xs font-semibold text-[#1B3A47]">Hackathon Name *</Label>
            <Input id="hackathon-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. HackIndia 2025"
              className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm text-[#1B3A47] rounded-xl"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="platform" className="text-xs font-semibold text-[#1B3A47]">Platform</Label>
            <Select value={platform} onValueChange={setPlatform}>
              <SelectTrigger id="platform" className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] focus:ring-[#F4A573] text-sm rounded-xl">
                <SelectValue placeholder="Select platform" />
              </SelectTrigger>
              <SelectContent className="bg-white border-[#F0D5BA] rounded-xl">
                <SelectItem value="Devfolio" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Devfolio</SelectItem>
                <SelectItem value="Unstop" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Unstop</SelectItem>
                <SelectItem value="Devpost" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Devpost</SelectItem>
                <SelectItem value="DoraHacks" className="hover:bg-[#FFF5EA] text-[#1B3A47]">DoraHacks</SelectItem>
                <SelectItem value="Other" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="status" className="text-xs font-semibold text-[#1B3A47]">Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger id="status" className="bg-[#FFF9F3] border-[#F0D5BA] text-[#1B3A47] focus:ring-[#F4A573] text-sm rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white border-[#F0D5BA] rounded-xl">
                <SelectItem value="interested" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Interested</SelectItem>
                <SelectItem value="registered" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Registered</SelectItem>
                <SelectItem value="ideating" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Ideating</SelectItem>
                <SelectItem value="building" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Building</SelectItem>
                <SelectItem value="submitted" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Submitted</SelectItem>
                <SelectItem value="won" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Won</SelectItem>
                <SelectItem value="lost" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Lost</SelectItem>
                <SelectItem value="withdrew" className="hover:bg-[#FFF5EA] text-[#1B3A47]">Withdrew</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="banner-image-url" className="text-xs font-semibold text-[#1B3A47]">Banner Image URL</Label>
            <Input id="banner-image-url"
              value={bannerUrl}
              onChange={(e) => setBannerUrl(e.target.value)}
              placeholder="https://..."
              className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm text-[#1B3A47] rounded-xl placeholder:text-[#586976]"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prize-pool" className="text-xs font-semibold text-[#1B3A47]">Prize Pool</Label>
            <Input id="prize-pool"
              value={prizePool}
              onChange={(e) => setPrizePool(e.target.value)}
              placeholder="e.g. ₹5,00,000 or $10,000"
              className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm text-[#1B3A47] rounded-xl placeholder:text-[#586976]"
            />
          </div>

          <div className="sm:col-span-2 space-y-1.5">
            <Label htmlFor="description" className="text-xs font-semibold text-[#1B3A47]">Description</Label>
            <Textarea id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of the hackathon theme, goals, or prizes..."
              rows={3}
              className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm text-[#1B3A47] rounded-xl placeholder:text-[#586976] resize-none"
            />
          </div>
        </div>

        {/* Dates */}
        <div className="pt-2 border-t border-[#F0D5BA]">
          <h3 className="font-bold text-sm mb-3 flex items-center gap-2 text-[#1B3A47]">
            <Calendar className="w-4 h-4 text-[#915325]" /> Important Dates
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="start-date" className="text-xs font-semibold text-[#5C6B7A]">Start Date</Label>
              <Input id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm text-[#1B3A47] rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="end-date" className="text-xs font-semibold text-[#5C6B7A]">End Date</Label>
              <Input id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm text-[#1B3A47] rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="registration-deadline" className="text-xs font-semibold text-[#5C6B7A]">Registration Deadline</Label>
              <Input id="registration-deadline"
                type="date"
                value={registrationDeadline}
                onChange={(e) => setRegistrationDeadline(e.target.value)}
                className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm text-[#1B3A47] rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="submission-deadline" className="text-xs font-semibold text-[#5C6B7A]">Submission Deadline</Label>
              <Input id="submission-deadline"
                type="date"
                value={submissionDeadline}
                onChange={(e) => setSubmissionDeadline(e.target.value)}
                className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm text-[#1B3A47] rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="result-date" className="text-xs font-semibold text-[#5C6B7A]">Result Date</Label>
              <Input id="result-date"
                type="date"
                value={resultDate}
                onChange={(e) => setResultDate(e.target.value)}
                className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm text-[#1B3A47] rounded-xl"
              />
            </div>
          </div>
        </div>

        {/* Team Size */}
        <div className="pt-2 border-t border-[#F0D5BA]">
          <h3 className="font-bold text-sm mb-3 flex items-center gap-2 text-[#1B3A47]">
            <Users className="w-4 h-4 text-[#915325]" /> Team Size
          </h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="min-members" className="text-xs font-semibold text-[#5C6B7A]">Min Members</Label>
              <Input id="min-members"
                type="number"
                value={teamMin}
                onChange={(e) => setTeamMin(e.target.value)}
                min="1"
                className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm text-[#1B3A47] rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="max-members" className="text-xs font-semibold text-[#5C6B7A]">Max Members</Label>
              <Input id="max-members"
                type="number"
                value={teamMax}
                onChange={(e) => setTeamMax(e.target.value)}
                min="1"
                className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm text-[#1B3A47] rounded-xl"
              />
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="invite-teammates-by-email-optional" className="text-xs font-semibold text-[#1B3A47]">Invite Teammates by Email (optional)</Label>
          <Textarea id="invite-teammates-by-email-optional"
            value={inviteEmails}
            onChange={(e) => setInviteEmails(e.target.value)}
            placeholder="teammate1@email.com, teammate2@email.com"
            rows={2}
            className="bg-[#FFF9F3] border-[#F0D5BA] focus-visible:ring-[#F4A573] text-sm text-[#1B3A47] placeholder:text-[#586976] rounded-xl resize-none"
          />
          <p className="text-[11px] text-[#586976]">Comma or new line separated. Invitations are dispatched after saving.</p>
        </div>

        {/* Problem Statements */}
        <div className="pt-4 border-t border-[#F0D5BA]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-sm text-[#1B3A47]">
              Tracks & Problem Statements
            </h3>
            <button
              type="button"
              onClick={() => setProblemStatements([...problemStatements, { track: "", title: "" }])}
              className="text-xs text-[#915325] hover:text-[#E07A3E] font-semibold bg-[#FFE8D6] px-3 py-1.5 rounded-full border border-[#F0D5BA] transition-colors"
            >
              + Add Track
            </button>
          </div>
          {problemStatements.length === 0 ? (
            <p className="text-xs text-[#586976] italic">No problem statements added yet.</p>
          ) : (
            <div className="space-y-2.5">
              {problemStatements.map((ps, i) => (
                <div key={i} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 bg-[#FFF9F3] rounded-2xl p-3 border border-[#F0D5BA]">
                  <Input
                    aria-label={`Track name ${i + 1}`}
                    value={ps.track}
                    onChange={(e) => {
                      const updated = [...problemStatements];
                      updated[i] = { ...updated[i], track: e.target.value };
                      setProblemStatements(updated);
                    }}
                    placeholder="Track Name"
                    className="w-full sm:w-36 h-9 text-xs font-semibold bg-white border-[#F0D5BA] text-[#1B3A47] rounded-xl focus-visible:ring-[#F4A573]"
                  />
                  <Input
                    aria-label={`Problem statement ${i + 1}`}
                    value={ps.title}
                    onChange={(e) => {
                      const updated = [...problemStatements];
                      updated[i] = { ...updated[i], title: e.target.value };
                      setProblemStatements(updated);
                    }}
                    placeholder="Problem statement detail..."
                    className="w-full sm:flex-1 h-9 text-xs bg-white border-[#F0D5BA] text-[#1B3A47] rounded-xl focus-visible:ring-[#F4A573]"
                  />
                  <button
                    onClick={() => setProblemStatements(problemStatements.filter((_, j) => j !== i))}
                    className="text-[#586976] hover:text-[#F5867B] hover:bg-[#FDE8E7] transition-colors p-2 rounded-full self-end sm:self-auto"
                    title="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Resource Links */}
        {resourceLinks.length > 0 && (
          <div className="pt-4 border-t border-[#F0D5BA]">
            <h3 className="font-bold text-sm mb-3 text-[#1B3A47]">
              Resource Links
            </h3>
            <div className="space-y-2">
              {resourceLinks.map((link, i) => (
                <a
                  key={i}
                  href={safeWebUrl(link.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 bg-[#FFF9F3] rounded-xl px-3.5 py-2.5 text-xs hover:bg-[#FFE8D6] transition-colors group border border-[#F0D5BA]"
                >
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-white border border-[#F0D5BA] text-[#1B3A47]">
                    {link.type === 'google_drive' ? 'Drive' : link.type}
                  </span>
                  <span className="text-[#1B3A47] font-medium truncate flex-1">
                    {link.text || link.url}
                  </span>
                  <Link2 className="w-3.5 h-3.5 text-[#586976] group-hover:text-[#915325] shrink-0" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Save Actions */}
        <div className="flex justify-end gap-3 pt-6 border-t border-[#F0D5BA]">
          <Link href="/dashboard">
            <Button
              variant="outline"
              className="text-xs font-medium rounded-full border-[#F0D5BA] text-[#5C6B7A] hover:bg-[#FFF5EA] hover:text-[#1B3A47] px-5 h-10"
            >
              Cancel
            </Button>
          </Link>
          <Button
            onClick={handleSave}
            disabled={saving || scraping}
            className="gap-2 text-xs font-semibold rounded-full bg-[#F4A573] hover:bg-[#F2945B] text-[#1B3A47] shadow-sm px-6 h-10"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Saving...
              </>
            ) : (
              "Save Hackathon"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
