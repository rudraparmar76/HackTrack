"use client";

import { motion } from "framer-motion";
import Mascot from "./Mascot";

export default function DiscordCTA() {
  return (
    <motion.section
      className="cta-section max-w-4xl mx-auto my-16 px-6 text-center"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, ease: [0.25, 1, 0.5, 1] }}
    >
      <div className="relative overflow-hidden bg-white/80 backdrop-blur-md rounded-[36px] p-10 sm:p-16 border border-[#F4A573]/30 shadow-warm flex flex-col items-center">
        {/* Mascot companion */}
        <Mascot size={120} mood="happy" className="mb-6" />

        <h2 className="text-3xl sm:text-4xl font-display font-bold text-[#1B3A47] mb-2">
          Ready for your next mindful sprint?
        </h2>

        <p className="font-script text-2xl sm:text-3xl text-[#F4A573] mb-6">
          take a breath, gather your ideas, let’s build
        </p>

        <p className="text-[#5C6B7A] max-w-md text-base sm:text-lg mb-8 leading-relaxed">
          HackTrack is completely open source and community-driven. Star us on GitHub to follow our roadmap and help spread peaceful hacking.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <a
            href="https://github.com/rudraparmar76/HackTrack"
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary-lg shadow-warm"
          >
            ⭐ Star on GitHub
          </a>
          <a
            href="/discover"
            className="btn-ghost-lg"
          >
            Explore Events →
          </a>
        </div>
      </div>
    </motion.section>
  );
}
