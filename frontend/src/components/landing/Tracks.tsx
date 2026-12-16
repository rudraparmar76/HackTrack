"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

/* ────────────────────────────────────────────
   Warm Humanist Visuals for each feature track
   ──────────────────────────────────────────── */

/** Scraper — Clean warm summary receipt card */
function ScraperVisual() {
  const lines = [
    { label: "Event", value: "AI Global Buildathon", color: "#1B3A47" },
    { label: "Deadline", value: "May 20, 2025 (Calm Reminder)", color: "#F4A573" },
    { label: "Prizes", value: "$25,000 in Tracks", color: "#9DB67A" },
    { label: "Team", value: "2 – 4 Builders", color: "#B0A5D1" },
    { label: "Status", value: "✓ Neatly Synced", color: "#9DB67A" },
  ];

  return (
    <div className="w-full max-w-[260px] bg-white rounded-3xl p-5 border border-[#F4A573]/30 shadow-warm">
      <div className="flex items-center gap-2 mb-4 pb-3 border-b border-[#F4A573]/20">
        <span className="w-3 h-3 rounded-full bg-[#F4A573]" />
        <span className="w-3 h-3 rounded-full bg-[#9DB67A]" />
        <span className="w-3 h-3 rounded-full bg-[#B0A5D1]" />
        <span className="text-xs font-bold text-[#1B3A47] ml-auto">Smart Parse</span>
      </div>
      <div className="space-y-2.5">
        {lines.map((line, i) => (
          <div key={i} className="flex justify-between items-center text-xs">
            <span className="text-[#5C6B7A] font-medium">{line.label}:</span>
            <span className="font-bold" style={{ color: line.color }}>{line.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Discovery — Soft pastel circular radar */
function DiscoveryVisual() {
  return (
    <svg
      width="100%"
      viewBox="0 0 180 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ maxWidth: 220 }}
    >
      <circle cx="90" cy="90" r="75" stroke="#F4A573" strokeWidth="1.5" strokeOpacity="0.3" />
      <circle cx="90" cy="90" r="52" stroke="#9DB67A" strokeWidth="1.5" strokeOpacity="0.4" />
      <circle cx="90" cy="90" r="28" stroke="#B0A5D1" strokeWidth="1.5" strokeOpacity="0.5" />
      
      {/* Center Mascot dot */}
      <circle cx="90" cy="90" r="6" fill="#F4A573" />
      
      {/* Pinging friendly pastel event beacons */}
      <circle cx="65" cy="55" r="5" fill="#9DB67A" className="animate-pulse" />
      <circle cx="120" cy="65" r="4.5" fill="#B0A5D1" className="animate-pulse" />
      <circle cx="75" cy="120" r="5.5" fill="#F4A573" className="animate-pulse" />
      <circle cx="125" cy="115" r="4" fill="#F5867B" className="animate-pulse" />
    </svg>
  );
}

/** Kanban — Rounded pastel pills kanban board */
function KanbanVisual() {
  const columns = [
    { title: "Plan", color: "#9DB67A", count: 2 },
    { title: "Build", color: "#F4A573", count: 3 },
    { title: "Won", color: "#B0A5D1", count: 1 },
  ];

  return (
    <div className="w-full max-w-[260px] flex gap-2.5 bg-[#FFFDFB] p-3 rounded-2xl border border-[#F4A573]/25 shadow-warm-sm">
      {columns.map((col) => (
        <div key={col.title} className="flex-1 flex flex-col gap-1.5">
          <div className="flex items-center justify-between px-1 mb-1">
            <span className="text-[11px] font-bold text-[#1B3A47]">{col.title}</span>
            <span
              className="text-[9px] font-extrabold w-4 h-4 rounded-full flex items-center justify-center text-white"
              style={{ backgroundColor: col.color }}
            >
              {col.count}
            </span>
          </div>
          {Array.from({ length: col.count }).map((_, i) => (
            <div
              key={i}
              className="h-6 rounded-xl border"
              style={{
                backgroundColor: `${col.color}18`,
                borderColor: `${col.color}44`,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** AI — Organic idea spark nodes */
function AIVisual() {
  return (
    <div className="w-full max-w-[250px] bg-white rounded-3xl p-4 border border-[#F4A573]/25 shadow-warm text-center">
      <span className="inline-block px-3 py-1 rounded-pill bg-[#F4A573]/15 text-[#F4A573] text-[11px] font-bold mb-3">
        ✦ AI Spark
      </span>
      <p className="text-xs text-[#1B3A47] font-bold mb-2">
        &quot;Mindful Habit Tracker for Async Remote Teams&quot;
      </p>
      <div className="flex justify-center gap-1.5 flex-wrap">
        <span className="text-[10px] bg-[#9DB67A]/20 text-[#1B3A47] px-2 py-0.5 rounded-pill font-semibold">
          Next.js
        </span>
        <span className="text-[10px] bg-[#B0A5D1]/20 text-[#1B3A47] px-2 py-0.5 rounded-pill font-semibold">
          Tailwind
        </span>
        <span className="text-[10px] bg-[#F5867B]/20 text-[#1B3A47] px-2 py-0.5 rounded-pill font-semibold">
          Feasible: 9.4/10
        </span>
      </div>
    </div>
  );
}

const tracks = [
  {
    title: "1-Click Smart Importer",
    desc: "Simply paste an event link from Devfolio, Unstop, or Devpost. HackTrack's gentle parser extracts registration cutoffs, track prizes, rules, and schedules without opening dozens of browser tabs.",
    visual: <ScraperVisual />,
  },
  {
    title: "Live Hackathon Radar",
    desc: "Discover hackathons without the chaotic search. Regularly synced events filtered by your stack, timeline, or track, presented in a clean and organized layout.",
    visual: <DiscoveryVisual />,
  },
  {
    title: "Peaceful Kanban Stages",
    desc: "Track every project state across Interested, Registered, Building, Submitted, and Won. Drag and drop with smooth buoyant animations and zero friction.",
    visual: <KanbanVisual />,
  },
  {
    title: "AI Project Brainstormer",
    desc: "Stuck on finding a unique problem angle? Our gentle AI helper crafts winning project concepts tailored specifically to the hackathon's sponsor tracks.",
    visual: <AIVisual />,
  },
];

export default function Tracks() {
  const [current, setCurrent] = useState(0);

  return (
    <motion.section
      className="tracks-section max-w-6xl mx-auto my-12 px-6"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, ease: [0.25, 1, 0.5, 1] }}
    >
      <div className="text-center mb-10">
        <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-pill bg-[#9DB67A]/20 text-[#1B3A47] text-xs font-semibold tracking-wider uppercase mb-3">
          Deep Dive
        </span>
        <h2 className="text-3xl sm:text-4xl font-display font-bold text-[#1B3A47]">
          Every feature designed to ease your mind
        </h2>
      </div>

      <div className="tracks-carousel">
        <AnimatePresence mode="wait">
          <motion.div
            key={current}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.4 }}
            className="tracks-card buoyant-hover"
          >
            <div className="tracks-card-left">
              <h3 className="tracks-card-title">{tracks[current].title}</h3>
              <p className="tracks-card-desc">{tracks[current].desc}</p>
              <button
                onClick={() => setCurrent((current + 1) % tracks.length)}
                className="tracks-card-link"
              >
                Next Feature →
              </button>
            </div>
            <div className="tracks-card-right">
              {tracks[current].visual}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="tracks-nav mt-6">
        <button
          className="schedule-arrow"
          onClick={() => setCurrent((current - 1 + tracks.length) % tracks.length)}
          aria-label="Previous track"
        >
          ‹
        </button>
        <span className="tracks-counter">
          {String(current + 1).padStart(2, "0")} / {String(tracks.length).padStart(2, "0")}
        </span>
        <div className="tracks-dots">
          {tracks.map((_, i) => (
            <span
              key={i}
              className={`tracks-dot ${i === current ? "tracks-dot-active" : ""}`}
              onClick={() => setCurrent(i)}
            />
          ))}
        </div>
        <button
          className="schedule-arrow"
          onClick={() => setCurrent((current + 1) % tracks.length)}
          aria-label="Next track"
        >
          ›
        </button>
      </div>
    </motion.section>
  );
}
