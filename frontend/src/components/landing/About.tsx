"use client";

import { motion } from "framer-motion";

export default function About() {
  return (
    <motion.section
      id="about"
      className="about-section max-w-4xl mx-auto my-16 px-6"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, ease: [0.25, 1, 0.5, 1] }}
    >
      <div className="about-content relative overflow-hidden bg-white/90 backdrop-blur-md rounded-[32px] p-8 sm:p-12 border border-[#F4A573]/30 shadow-warm">
        {/* Soft pastel ambient accent */}
        <div className="absolute top-0 right-0 w-48 h-48 bg-[#9DB67A]/15 rounded-full blur-2xl pointer-events-none" />

        <div className="flex items-center gap-3 mb-6">
          <span className="w-3 h-3 rounded-full bg-[#F4A573]" />
          <span className="text-xs font-bold uppercase tracking-wider text-[#5C6B7A]">
            Our Philosophy
          </span>
        </div>

        <h3 className="text-2xl sm:text-3xl font-display font-bold text-[#1B3A47] mb-4">
          Hackathons shouldn’t be about chronic sleep deprivation.
        </h3>

        <div className="space-y-4 text-base sm:text-lg text-[#5C6B7A] leading-relaxed">
          <p>
            HackTrack was born from a simple realization: competitive software engineering is most rewarding when hackers feel supported, calm, and clear-headed.
          </p>
          <p>
            Instead of frantic Discord pings and missed deadline panics at 2 AM, we give you a serene command center. Centralize your team’s kanban board, automate link parsing, and keep your creativity centered on what truly matters.
          </p>
        </div>

        {/* Script Quote */}
        <div className="mt-8 pt-6 border-t border-[#F4A573]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="font-script text-2xl sm:text-3xl text-[#F4A573]">
            &quot;The best ideas happen when your mind is at peace.&quot;
          </p>
          <span className="text-xs font-bold text-[#8C9BA8] uppercase tracking-wider">
            Built with care for creators
          </span>
        </div>
      </div>
    </motion.section>
  );
}
