"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { TabsList, TabsTrigger } from "./ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import styles from "./workspace.module.css";

const tools = {
  overview: ["Overview", "Project, dates & Copilot"],
  intelligence: ["Intelligence", "Past winners & judging"],
  "idea-check": ["Idea check", "Scope & feasibility"],
  prizes: ["Prizes", "Sponsor requirements"],
  teammates: ["Find teammates", "Skills & availability"],
  team: ["Team", "Members & invitations"],
  progress: ["Progress", "Tasks, GitHub & AI"],
  notes: ["Notes", "Shared decisions"],
  checklist: ["Checklist", "Submission Guardian"],
  "war-room": ["War Room", "Final sprint & handoff"],
  pitch: ["Pitch practice", "Rehearse with AI judges"],
  passport: ["Passport", "Publish a case study"],
} as const;
type Key = keyof typeof tools;
const sections: [string, Key[]][] = [
  ["Plan", ["overview", "intelligence", "idea-check", "prizes"]],
  ["Build together", ["teammates", "team", "progress", "notes"]],
  ["Submit & share", ["checklist", "war-room", "pitch", "passport"]],
];
const pinned: Key[] = ["overview", "checklist", "progress", "team", "war-room", "notes"];

export function WorkspaceNav({active, members, select}: {
  active: string;
  members: number;
  select: (tab: string) => void;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const [slots, setSlots] = useState(2);
  useEffect(() => {
    if (!bar.current) return;
    const observer = new ResizeObserver(([entry]) => {
      // Account for the collapsible sidebar and page zoom as well as the viewport.
      const width = entry.contentRect.width;
      setSlots(width >= 815 ? 6 : width >= 690 ? 5 : width >= 570 ? 4 : width >= 470 ? 3 : width >= 360 ? 2 : 1);
    });
    observer.observe(bar.current);
    return () => observer.disconnect();
  }, []);

  const visible = pinned.slice(0, slots);
  const current = active as Key;
  if (Object.hasOwn(tools,current) && !visible.includes(current)) visible[slots-1] = current;

  const label = (key: Key) => key === "team" ? "Team ("+members+")" : tools[key][0];
  return (
    <div ref={bar} className={styles.toolBar}>
      <TabsList aria-label="Event workspace" className={styles.tabs}>
        {visible.map(key => (
          <TabsTrigger key={key} value={key} aria-label={label(key)} title={label(key)}>
            <span>{label(key)}</span>
          </TabsTrigger>
        ))}
      </TabsList>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button className={styles.allTools} aria-label="All tools">
            All tools <ChevronDown size={16} aria-hidden />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={8} collisionPadding={10}
          className={styles.toolMenu}>
          {sections.map(([group,items])=>
            <div key={group} role="group" aria-label={group}>
              <p>{group}</p>
              {items.map(key=>{
                return <DropdownMenuItem key={key} onSelect={()=>select(key)}
                  aria-current={key===current ? "page" : undefined}>
                  <span>{label(key)}<small aria-hidden>{tools[key][1]}</small></span>
                  {key===current && <Check className="ml-auto" size={15} aria-hidden/>}
                </DropdownMenuItem>
              })}
            </div>)}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
