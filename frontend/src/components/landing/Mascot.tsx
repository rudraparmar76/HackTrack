"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";

interface MascotProps {
  size?: number;
  className?: string;
  mood?: "calm" | "happy" | "thinking" | "focus";
  showSpeechBubble?: boolean;
  speechText?: string;
}

export default function Mascot({
  size = 180,
  className = "",
  mood = "calm",
  showSpeechBubble = false,
  speechText = "Take a moment. We'll wait.",
}: MascotProps) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div className={`relative inline-flex flex-col items-center select-none ${className}`}>
      {/* Speech bubble */}
      {showSpeechBubble && (
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: [0.25, 1, 0.5, 1] }}
          className="mb-3 px-4 py-2 bg-white/90 backdrop-blur-md rounded-pill shadow-warm border border-[#F4A573]/25 text-[#1B3A47] text-sm font-sans font-semibold tracking-wide flex items-center gap-2"
        >
          <span className="w-2 h-2 rounded-full bg-[#9DB67A] animate-pulse" />
          <span className="font-script text-base text-[#1B3A47] font-semibold">{speechText}</span>
          <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white/90 rotate-45 border-r border-b border-[#F4A573]/25" />
        </motion.div>
      )}

      {/* Floating & Breathing Character Body */}
      <motion.div
        animate={{
          y: isHovered ? -8 : [0, -6, 0],
          scale: [1, 1.025, 1],
        }}
        transition={{
          y: {
            duration: 4,
            repeat: Infinity,
            ease: "easeInOut",
          },
          scale: {
            duration: 3.6,
            repeat: Infinity,
            ease: "easeInOut",
          },
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="relative cursor-pointer"
        style={{ width: size, height: size }}
      >
        {/* Soft Warm Shadow underneath */}
        <motion.div
          animate={{
            scale: [0.85, 1.05, 0.85],
            opacity: [0.35, 0.2, 0.35],
          }}
          transition={{
            duration: 3.6,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-3/4 h-5 bg-[#F4A573] rounded-[50%] blur-md -z-10"
        />

        {/* Mascot SVG */}
        <svg
          viewBox="0 0 200 200"
          width={size}
          height={size}
          className="w-full h-full drop-shadow-[0_12px_24px_rgba(244,165,115,0.35)]"
        >
          <defs>
            {/* Gentle Warm Coral Gradient */}
            <radialGradient id="mascotBodyGrad" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#FFA679" />
              <stop offset="70%" stopColor="#F4A573" />
              <stop offset="100%" stopColor="#E28956" />
            </radialGradient>

            {/* Cheek blush gradient */}
            <radialGradient id="blushGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F5867B" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#F5867B" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Main Round Headspace Body */}
          <circle
            cx="100"
            cy="100"
            r="82"
            fill="url(#mascotBodyGrad)"
          />

          {/* Ambient light highlight on forehead */}
          <ellipse
            cx="80"
            cy="45"
            rx="38"
            ry="18"
            fill="#FFFFFF"
            opacity="0.22"
            transform="rotate(-15 80 45)"
          />

          {/* Left Cheek Blush */}
          <circle cx="56" cy="116" r="16" fill="url(#blushGrad)" />

          {/* Right Cheek Blush */}
          <circle cx="144" cy="116" r="16" fill="url(#blushGrad)" />

          {/* Eyes: Calm curved arches or friendly dots */}
          {mood === "calm" || isHovered ? (
            /* Peaceful closed smiling eyes */
            <g stroke="#1B3A47" strokeWidth="4.5" strokeLinecap="round" fill="none">
              <path d="M 60 96 Q 72 84 84 96" />
              <path d="M 116 96 Q 128 84 140 96" />
            </g>
          ) : mood === "happy" ? (
            /* Happy wide eyes */
            <g fill="#1B3A47">
              <circle cx="72" cy="94" r="7" />
              <circle cx="128" cy="94" r="7" />
              <circle cx="74" cy="91" r="2.5" fill="#FFFFFF" />
              <circle cx="130" cy="91" r="2.5" fill="#FFFFFF" />
            </g>
          ) : (
            /* Relaxed open eyes */
            <g fill="#1B3A47">
              <circle cx="72" cy="95" r="6" />
              <circle cx="128" cy="95" r="6" />
              <circle cx="74" cy="92.5" r="2" fill="#FFFFFF" />
              <circle cx="130" cy="92.5" r="2" fill="#FFFFFF" />
            </g>
          )}

          {/* Gentle Smile */}
          <path
            d="M 88 116 Q 100 128 112 116"
            fill="none"
            stroke="#1B3A47"
            strokeWidth="4"
            strokeLinecap="round"
          />

          {/* Tiny gentle reflection dots */}
          <circle cx="136" cy="62" r="3.5" fill="#FFFFFF" opacity="0.4" />
          <circle cx="145" cy="72" r="2" fill="#FFFFFF" opacity="0.3" />
        </svg>
      </motion.div>
    </div>
  );
}
