"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, Bug, ChevronDown, Mail, Search, LifeBuoy } from "lucide-react";
import FeatureGuide from "@/components/feature-guide";
import { DashboardPage } from "@/components/dashboard-page";
import { WorkspaceHeader, EmptyPanel } from "@/components/workspace-ui";
import styles from "@/components/workspace.module.css";

const topics = [
  ["How do I track a hackathon?", "Choose an event in Discover or open Track New. Paste the event link and import its details, or enter the name manually. Review the dates and select Track hackathon.", "/hackathon/new", "Track New"],
  ["Why didn’t I receive a reminder email?", "Check the scheduled date, local time and delivery channel. In-app only skips email. HackTrack checks every 15 minutes, so allow time after the scheduled time. Check the address in Settings and look in spam. Processed means the reminder finished running, but inbox delivery is unconfirmed.", "/reminders", "Check reminders"],
  ["How do I change a reminder?", "Delete the scheduled reminder and create a new one. Choose Email or Email + in-app if you want a message in your inbox. Reminders are personal and never go to the whole team.", "/reminders", "Manage reminders"],
  ["How do I invite teammates?", "Open a tracked event and select Team. Invite a teammate by email and check their invitation status there. Use Find Teammates to look for collaborators.", "/dashboard", "Open dashboard"],
  ["What if an event deadline changes?", "Check the organizer’s website and use Edit to correct the saved date. HackTrack reschedules automatic reminders. Check your manual reminders and export a new calendar file if needed.", "/dashboard", "Open dashboard"],
  ["How do I automate an event?", "In Overview open Automation & AI Copilot. Check readiness, choose automatic reminders as the owner, download a calendar or ask a question. You still submit directly to the organizer.", "/dashboard", "Open dashboard"],
  ["Can I import an email, PDF or screenshot?", "Use Track New to paste organizer text or select a PDF or English screenshot. Review the suggested fields before saving. HackTrack never needs access to your inbox.", "/hackathon/new", "Track New"],
  ["Who can see my profile?", "My Profile shows your own tracking activity. To share a public page, set a username in Settings, select Make my profile public and save. The public page shows your bio, social links and public hackathons.", "/settings", "Profile settings"],
];

export default function HelpPage() {
  const [query, setQuery] = useState("");
  const results = topics.filter(([title, answer]) => (title + " " + answer).toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <DashboardPage title="Help" subtitle="Find answers about tracking events, working with teammates and managing your account.">
      <div className={styles.panel+" "+styles.heading}>
        <div><h2 className="text-lg font-bold">New to HackTrack?</h2>
          <p className="text-sm leading-6 text-[#526672]">Take the quick tour or find a tool and open it in a tracked event.</p></div>
        <FeatureGuide query={query}/>
      </div>
      <div className={styles.overview}>
        <section className={`${styles.panel} space-y-5`}>
          <WorkspaceHeader icon={BookOpen} title="Common questions" subtitle="Select a question to see the steps." />
          <input type="search" aria-label="Search help" className={styles.field} value={query} placeholder="Search for reminders, teams or profiles…" onChange={e => setQuery(e.target.value)} />
          <div className="divide-y divide-[#ede5dc]">
            {results.map(([title, answer, href, action]) => (
              <details key={title} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 font-semibold">{title}<ChevronDown size={18} className="shrink-0 group-open:rotate-180" /></summary>
                <p className="max-w-prose leading-7 text-[#526672]">{answer}</p>
                <Link href={href} className="my-2 inline-flex min-h-11 items-center font-semibold text-[#834119] underline underline-offset-4">{action}</Link>
              </details>
            ))}
          </div>
          {!results.length && <EmptyPanel icon={Search} title="No matching questions"><button className="font-semibold underline" onClick={() => setQuery("")}>Show all questions</button> or use Search features above.</EmptyPanel>}
        </section>
        <aside className={`${styles.panel} space-y-4`}>
          <WorkspaceHeader icon={LifeBuoy} title="Get help" subtitle="For account or delivery questions, email support privately." />
          <a className={`${styles.primary} w-full`} href="mailto:support@hack-track.tech"><Mail size={16} />Email support</a>
          <h3 className="border-t border-[#ede5dc] pt-5 font-display">Report a bug</h3>
          <p className="text-sm leading-6 text-[#526672]">Include the steps to reproduce it and what you expected. GitHub issues are public, so remove personal details and credentials.</p>
          <a className={`${styles.secondary} w-full`} href="https://github.com/rudraparmar76/HackTrack/issues/new" target="_blank" rel="noopener noreferrer"><Bug size={16} />Open GitHub</a>
        </aside>
      </div>
    </DashboardPage>
  );
}
