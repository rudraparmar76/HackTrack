"use client";

import { motion } from "framer-motion";

const cards = [
  {
    iconBg: "bg-[#F4A573]/15",
    iconColor: "#F4A573",
    icon: (
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
        <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" stroke="#F4A573" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" stroke="#F4A573" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    title: "Smart Link Importer",
    stat: "1-Click Sync",
    desc: "Paste any Devfolio, Unstop, or Devpost event link. Deadlines, prize tracks, and guidelines are neatly parsed for you.",
    badge: "Auto Extract",
    badgeColor: "#F4A573",
    featured: false,
  },
  {
    iconBg: "bg-[#9DB67A]/15",
    iconColor: "#9DB67A",
    icon: (
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9" stroke="#9DB67A" strokeWidth="2.5" />
        <path d="M12 7v5l3 3" stroke="#9DB67A" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
    title: "Live Hackathon Radar",
    stat: "7 direct sources",
    desc: "A constantly refreshed, calm directory of worldwide competitions. Find the right challenge without endless browsing.",
    badge: "✦ Most Loved",
    badgeColor: "#9DB67A",
    featured: true,
  },
  {
    iconBg: "bg-[#B0A5D1]/20",
    iconColor: "#B0A5D1",
    icon: (
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
        <path d="M12 2l3 6.5 7 1-5 5 1.5 7-6.5-3.5-6.5 3.5 1.5-7-5-5 7-1L12 2z" stroke="#B0A5D1" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    title: "Portfolio of Wins",
    stat: "100% Yours",
    desc: "A shareable public showcase celebrating your journey, submissions, certificates, and trophies in one friendly link.",
    badge: "Public Profile",
    badgeColor: "#B0A5D1",
    featured: false,
  },
];

const badges = [
  { icon: "💡", text: "AI Idea Co-pilot — Spark winning project angles with calm guidance" },
  { icon: "🤝", text: "Team Collaboration — Invite teammates seamlessly via email" },
];

const container = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12 } },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.25, 1, 0.5, 1] as const } },
};

export default function Features() {
  return (
    <motion.section
      id="features"
      className="features-section max-w-6xl mx-auto px-6 py-20"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-80px" }}
      variants={container}
    >
      <div className="text-center mb-14">
        <motion.span
          variants={item}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-pill bg-[#F4A573]/20 text-[#1B3A47] text-xs font-semibold tracking-wider uppercase mb-3"
        >
          Thoughtful Tools
        </motion.span>
        <motion.h2
          variants={item}
          className="text-3xl sm:text-4xl font-display font-bold text-[#1B3A47]"
        >
          Built for focus, designed for calm
        </motion.h2>
        <motion.p
          variants={item}
          className="font-script text-2xl text-[#5C6B7A] mt-2"
        >
          everything you need to build great things, beautifully organized
        </motion.p>
      </div>

      <div className="features-grid">
        {cards.map((card, i) => (
          <motion.div
            key={card.title}
            variants={item}
            className={`feature-card buoyant-hover relative flex flex-col justify-between ${
              card.featured ? "feature-card-featured border-[#F4A573]" : ""
            } ${i === 1 ? "feature-card-center" : ""}`}
          >
            <div>
              <div className="flex items-center justify-between mb-5">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${card.iconBg}`}>
                  {card.icon}
                </div>
                <span
                  className="text-xs font-bold px-3 py-1 rounded-pill"
                  style={{
                    backgroundColor: `${card.badgeColor}22`,
                    color: "#1B3A47",
                  }}
                >
                  {card.badge}
                </span>
              </div>

              <h3 className="feature-title text-xl font-display font-bold text-[#1B3A47] mb-2">
                {card.title}
              </h3>
              <p className="feature-desc text-sm text-[#5C6B7A] leading-relaxed mb-6">
                {card.desc}
              </p>
            </div>

            <div className="pt-4 border-t border-[#F4A573]/15">
              <span className="text-xs font-bold uppercase tracking-wider text-[#8C9BA8] block mb-1">
                Capability
              </span>
              <p className="text-xl font-extrabold text-[#1B3A47]">
                {card.stat}
              </p>
            </div>
          </motion.div>
        ))}
      </div>

      <motion.div variants={item} className="feature-badges mt-10">
        {badges.map((badge) => (
          <span key={badge.text} className="feature-badge">
            <span className="text-base">{badge.icon}</span> {badge.text}
          </span>
        ))}
      </motion.div>

      <motion.p variants={item} className="feature-fine-print mt-4">
        * Completely free to use. Designed to keep hackathons joyful and organized.
      </motion.p>
    </motion.section>
  );
}
