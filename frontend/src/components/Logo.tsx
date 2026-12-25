"use client";

import React from "react";

const sizes = {
  sm: { icon: 26, fontSize: 16, gap: 8 },
  md: { icon: 34, fontSize: 20, gap: 10 },
  lg: { icon: 46, fontSize: 26, gap: 12 },
} as const;

type LogoSize = keyof typeof sizes;

export default function Logo({
  size = "md",
  showText = true,
  wordmark = false,
  className = "",
}: {
  size?: LogoSize;
  showText?: boolean;
  wordmark?: boolean;
  className?: string;
}) {
  const s = sizes[size];

  return (
    <span
      className={`inline-flex items-center select-none ${className}`}
      style={{ gap: s.gap }}
    >
      {/* Warm Headspace Mascot Symbol */}
      {!wordmark && <svg
        width={s.icon}
        height={s.icon}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          filter: "drop-shadow(0 4px 10px rgba(244,165,115,0.35))",
          flexShrink: 0,
        }}
      >
        <circle cx="20" cy="20" r="18" fill="#F4A573" />
        {/* Soft highlight */}
        <circle cx="15" cy="12" r="5" fill="#FFFFFF" opacity="0.3" />
        {/* Gentle smiling face */}
        <path
          d="M13 18C13 18 15 16 17 18"
          stroke="#1B3A47"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M23 18C23 18 25 16 27 18"
          stroke="#1B3A47"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M16 23Q20 26 24 23"
          stroke="#1B3A47"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>}

      {/* Text logo */}
      {showText && (
        <span
          className="font-display font-black tracking-tight"
          style={{
            fontSize: s.fontSize,
            lineHeight: 1,
          }}
        >
          <span style={{ color: "#1B3A47" }}>Hack</span>
          <span style={{ color: wordmark ? "#ac451e" : "#F4A573" }}>Track</span>
        </span>
      )}
    </span>
  );
}
