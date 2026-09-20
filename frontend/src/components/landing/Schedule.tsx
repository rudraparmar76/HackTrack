"use client";

import { useState } from "react";
import { motion } from "framer-motion";

const steps = [
  { step: "01", title: "Discover", desc: "Browse curated hackathons at your own pace", color: "#9DB67A" },
  { step: "02", title: "Import", desc: "Auto-extract deadlines without the clutter", color: "#F4A573" },
  { step: "03", title: "Build", desc: "Peaceful kanban stages for you and your team", color: "#B0A5D1" },
  { step: "04", title: "Submit", desc: "Gentle reminders so you never rush at 2 AM", color: "#F5867B" },
  { step: "05", title: "Celebrate", desc: "Showcase your wins proudly in your portfolio", color: "#9DB67A" },
];

export default function Schedule() {
  const [active, setActive] = useState(2);

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, ease: [0.25, 1, 0.5, 1] }}
      className="schedule-section max-w-6xl mx-auto my-12 rounded-[32px] bg-white/70 backdrop-blur-md border border-[#F4A573]/25 shadow-warm p-8 sm:p-12"
    >
      <div className="text-center mb-8">
        <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-pill bg-[#B0A5D1]/20 text-[#1B3A47] text-xs font-semibold tracking-wider uppercase mb-3">
          Gentle Workflow
        </span>
        <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#1B3A47]">
          From first spark to finish line
        </h2>
        <p className="font-script text-xl text-[#5C6B7A] mt-1">
          One calm step at a time
        </p>
      </div>

      <div className="schedule-container">
        <button
          className="schedule-arrow"
          onClick={() => setActive(Math.max(0, active - 1))}
          aria-label="Previous step"
        >
          ‹
        </button>

        <div className="timeline-wrapper">
          <div className="timeline-line" />
          <div className="timeline-steps">
            {steps.map((step, i) => {
              const isActive = i === active;
              return (
                <div
                  key={i}
                  className="timeline-step"
                  onClick={() => setActive(i)}
                >
                  <div
                    className={`timeline-dot ${isActive ? "timeline-dot-active" : ""}`}
                    style={isActive ? { backgroundColor: step.color } : {}}
                  />
                  <div
                    className={`timeline-card ${isActive ? "timeline-card-active" : ""}`}
                    style={
                      isActive
                        ? {
                            borderColor: step.color,
                            boxShadow: `0 8px 24px ${step.color}33`,
                          }
                        : {}
                    }
                  >
                    <span
                      className="text-xs font-bold mb-1 block"
                      style={{ color: isActive ? step.color : "#8C9BA8" }}
                    >
                      {step.step}
                    </span>
                    <span className="timeline-title">{step.title}</span>
                    <span className="timeline-desc">{step.desc}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <button
          className="schedule-arrow"
          onClick={() => setActive(Math.min(steps.length - 1, active + 1))}
          aria-label="Next step"
        >
          ›
        </button>
      </div>
    </motion.section>
  );
}
