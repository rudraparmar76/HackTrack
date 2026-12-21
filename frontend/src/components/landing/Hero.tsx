"use client";

import React from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { CirclePlay } from "lucide-react";
import Mascot from "./Mascot";

const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.25, 1, 0.5, 1] as const } },
};

export default function Hero({ watchDemo }: { watchDemo: () => void }) {
  return (
    <section className="hero-section">
      {/* Background Soft Pastel Blobs & Gradients */}
      <div className="hero-nebula" />

      {/* Floating decorative soft pastels */}
      <div className="absolute top-24 left-[10%] w-72 h-72 rounded-full bg-[#B0A5D1]/20 blur-3xl pointer-events-none -z-10 anim-float" />
      <div className="absolute top-36 right-[12%] w-80 h-80 rounded-full bg-[#9DB67A]/20 blur-3xl pointer-events-none -z-10 anim-breathe" />
      <div className="absolute bottom-32 left-[20%] w-64 h-64 rounded-full bg-[#F5867B]/20 blur-3xl pointer-events-none -z-10" />

      <motion.div
        className="hero-content"
        variants={stagger}
        initial="hidden"
        animate="visible"
      >
        {/* Mascot with warm greeting speech bubble */}
        <motion.div variants={fadeUp} className="mb-6">
          <Mascot
            size={150}
            mood="calm"
            showSpeechBubble={true}
            speechText="Take a moment. We'll wait."
          />
        </motion.div>

        {/* Friendly Eyebrow Pill */}
        <motion.div variants={fadeUp} className="hero-eyebrow">
          <span className="w-2.5 h-2.5 rounded-full bg-[#9DB67A]" />
          <span>Mindful Hackathon Workspace</span>
          <span className="text-[#5C6B7A]">•</span>
          <span className="font-script text-base text-[#F4A573]">stress-free tracking</span>
        </motion.div>

        {/* Friendly Display Title */}
        <motion.h1 variants={fadeUp} className="hero-title">
          <span>Hackathons without</span>
          <br />
          <span className="text-[#F4A573]">the burnout.</span>
        </motion.h1>

        {/* Script Accent Subtitle */}
        <motion.p variants={fadeUp} className="font-script text-2xl sm:text-3xl text-[#5C6B7A] -mt-2 mb-4">
          breathe in… gather your team… build something kind
        </motion.p>

        {/* Description */}
        <motion.p variants={fadeUp} className="hero-description">
          From finding the right event to organizing deadlines and sharing your wins,
          HackTrack brings gentle clarity to every stage of your hackathon sprint.
        </motion.p>

        {/* Pill Buttons */}
        <motion.div variants={fadeUp} className="hero-cta-row">
          <Link href="/login?mode=signup" className="btn-primary-lg">
            Start Your Journey →
          </Link>
          <a href="#walkthrough" className="btn-ghost-lg gap-2" onClick={watchDemo}>
            <CirclePlay size={21} aria-hidden="true" />
            Watch demo
          </a>
        </motion.div>

        {/* Calm Stats Bar */}
        <motion.div variants={fadeUp} className="hero-stats">
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#9DB67A] animate-pulse" />
            Updated every <span className="stat-number">3 hours</span>
          </span>
          <span className="stat-separator">•</span>
          <span>🌱 <span className="stat-number">7</span> direct sources</span>
          <span className="stat-separator">•</span>
          <span>✨ <span className="stat-number">100%</span> peaceful focus</span>
        </motion.div>
      </motion.div>

      {/* Gentle Rolling Hills / Wave */}
      <div className="w-full line-none leading-none z-10 -mb-1">
        <svg
          viewBox="0 0 1440 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-16 sm:h-24 text-white/55"
          preserveAspectRatio="none"
        >
          <path
            d="M0,40 C320,110 540,10 920,60 C1200,100 1340,30 1440,50 L1440,120 L0,120 Z"
            fill="currentColor"
          />
        </svg>
      </div>
    </section>
  );
}
