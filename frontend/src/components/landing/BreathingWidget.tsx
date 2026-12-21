"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";

export default function BreathingWidget() {
  const [phase, setPhase] = useState<"inhale" | "hold" | "exhale">("inhale");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (!isActive) return;

    const interval = setInterval(() => {
      setPhase((prev) => {
        if (prev === "inhale") return "hold";
        if (prev === "hold") return "exhale";
        return "inhale";
      });
    }, 3200);

    return () => clearInterval(interval);
  }, [isActive]);

  const phaseCopy = {
    inhale: "Breathe in…",
    hold: "Pause & center…",
    exhale: "Breathe out…",
  };

  const phaseSubtext = {
    inhale: "Clear the noise from your sprint",
    hold: "Take a moment. We'll wait.",
    exhale: "Release the pressure, enjoy the build",
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="relative overflow-hidden rounded-[32px] bg-white/80 backdrop-blur-md border border-[#F4A573]/30 p-8 sm:p-12 shadow-warm text-center max-w-2xl mx-auto my-16">
      {/* Background ambient gentle glow */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#FFE2C5]/30 to-transparent pointer-events-none" />

      {/* Pill header */}
      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-pill bg-[#9DB67A]/20 text-[#1B3A47] text-xs font-semibold tracking-wider uppercase mb-6">
        <span className="w-2 h-2 rounded-full bg-[#9DB67A] animate-pulse" />
        Hackathon Mindfulness
      </div>

      <h3 className="text-2xl sm:text-3xl font-display font-bold text-[#1B3A47] mb-2">
        Find your calm in the hackathon storm
      </h3>
      <p className="text-[#5C6B7A] text-sm sm:text-base mb-8 max-w-md mx-auto">
        Great projects aren’t built on sleepless panic. Steady breath, clean architecture, restful momentum.
      </p>

      {/* Breathing circles */}
      <div className="relative w-48 h-48 sm:w-56 sm:h-56 mx-auto flex items-center justify-center mb-8">
        {/* Outer expanding ripple */}
        <motion.div
          animate={{
            scale: phase === "inhale" ? 1.35 : phase === "hold" ? 1.35 : 0.95,
            opacity: phase === "inhale" ? 0.35 : phase === "hold" ? 0.4 : 0.15,
          }}
          transition={{ duration: 3.2, ease: "easeInOut" }}
          className="absolute inset-0 rounded-full bg-[#B0A5D1] blur-md"
        />

        {/* Middle breathing ring */}
        <motion.div
          animate={{
            scale: phase === "inhale" ? 1.18 : phase === "hold" ? 1.18 : 0.9,
            borderColor:
              phase === "inhale"
                ? "rgba(244, 165, 115, 0.6)"
                : phase === "hold"
                ? "rgba(157, 182, 122, 0.6)"
                : "rgba(176, 165, 209, 0.5)",
          }}
          transition={{ duration: 3.2, ease: "easeInOut" }}
          className="absolute inset-4 rounded-full border-2 border-dashed"
        />

        {/* Inner solid sphere */}
        <motion.div
          animate={{
            scale: phase === "inhale" ? 1.08 : phase === "hold" ? 1.08 : 0.88,
            backgroundColor:
              phase === "inhale"
                ? "#F4A573"
                : phase === "hold"
                ? "#9DB67A"
                : "#B0A5D1",
          }}
          transition={{ duration: 3.2, ease: "easeInOut" }}
          className="w-28 h-28 sm:w-32 sm:h-32 rounded-full flex flex-col items-center justify-center text-[#193b49] shadow-warm"
        >
          <AnimatePresence mode="wait">
            <motion.span
              key={phase}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.4 }}
              className="text-sm font-bold tracking-wide"
            >
              {phase === "inhale" ? "Inhale" : phase === "hold" ? "Hold" : "Exhale"}
            </motion.span>
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Dynamic phase text */}
      <div className="h-14 flex flex-col items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.p
            key={phase}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.5 }}
            className="text-xl sm:text-2xl font-display font-semibold text-[#1B3A47]"
          >
            {phaseCopy[phase]}
          </motion.p>
        </AnimatePresence>
        <p className="font-script text-lg text-[#5C6B7A] mt-1">
          {phaseSubtext[phase]}
        </p>
      </div>
    </div>
    </MotionConfig>
  );
}
