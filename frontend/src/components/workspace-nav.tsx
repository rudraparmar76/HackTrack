"use client";

import { useEffect, useRef, useState } from "react";
import {
  AudioLines, BookOpen, BrainCircuit, Check, ClipboardCheck, Compass, Gauge,
  LayoutGrid, Lightbulb, NotebookPen, PanelsTopLeft, SquareKanban, Trophy, Users,
} from "lucide-react";
import { TabsList, TabsTrigger } from "./ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import styles from "./workspace.module.css";

const tools = {
  overview: ["Overview", PanelsTopLeft],
  intelligence: ["Intelligence", BrainCircuit],
  "idea-check": ["Idea check", Lightbulb],
  prizes: ["Prizes", Trophy],
  teammates: ["Find teammates", Compass],
  team: ["Team", Users],
  progress: ["Progress", SquareKanban],
  notes: ["Notes", NotebookPen],
  checklist: ["Checklist", ClipboardCheck],
  "war-room": ["War Room", Gauge],
  pitch: ["Pitch practice", AudioLines],
  passport: ["Passport", BookOpen],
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
      setSlots(width >= 900 ? 6 : width >= 770 ? 5 : width >= 650 ? 4 : width >= 525 ? 3 : 2);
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
        {visible.map(key => {
          const Icon = tools[key][1];
          return <TabsTrigger key={key} value={key} aria-label={label(key)} title={label(key)}>
            <Icon size={17} strokeWidth={1.9} aria-hidden />
            <span>{label(key)}</span>
          </TabsTrigger>
        })}
      </TabsList>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button className={styles.allTools} aria-label="All tools">
            <LayoutGrid size={17} aria-hidden/> <span>All tools</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={8} collisionPadding={10}
          className={styles.toolMenu}>
          {sections.map(([group,items])=>
            <div key={group} role="group" aria-label={group}>
              <p>{group}</p>
              {items.map(key=>{
                const Icon = tools[key][1];
                return <DropdownMenuItem key={key} onSelect={()=>select(key)}
                  aria-current={key===current ? "page" : undefined}>
                  <Icon size={17} aria-hidden/>
                  {label(key)}
                  {key===current && <Check className="ml-auto" size={15} aria-hidden/>}
                </DropdownMenuItem>
              })}
            </div>)}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
