"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

const faqs = [
  {
    q: "What platforms does the scraper support?",
    a: "Discover checks Devfolio, Unstop, DevPost, MLH, Hack Club, ETHGlobal and Hack2Skill every three hours. Use Track on a listing to save it to your dashboard.",
  },
  {
    q: "Is HackTrack free to use?",
    a: "Yes, completely free. No credit card, no hidden paywalls. Built to support developers everywhere.",
  },
  {
    q: "How accurate is the auto-scraper?",
    a: "Structured dates, prize pools, and tracks are pulled directly from platform APIs with high precision so you never miss an official detail.",
  },
  {
    q: "Can I use HackTrack with my hackathon team?",
    a: "Absolutely! You can invite your teammates via email to collaborate on a shared workspace with live deadlines and a shared kanban board.",
  },
  {
    q: "Does HackTrack work for in-person local events?",
    a: "Yes, the Discover feed allows you to filter hackathons by location, city, or remote participation.",
  },
  {
    q: "How does the AI idea generator work?",
    a: "Simply attach a problem statement or track theme, and GPT-OSS via Groq will suggest four projects you can build.",
  },
];

const container = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
};

const item = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.25, 1, 0.5, 1] as const } },
};

export default function FAQ() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <motion.section
      className="faq-section max-w-4xl mx-auto my-16 px-6"
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-80px" }}
      variants={container}
    >
      <div className="text-center mb-10">
        <motion.span
          variants={item}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-pill bg-[#B0A5D1]/20 text-[#1B3A47] text-xs font-semibold tracking-wider uppercase mb-3"
        >
          Common Questions
        </motion.span>
        <motion.h2
          variants={item}
          className="text-3xl sm:text-4xl font-display font-bold text-[#1B3A47]"
        >
          Everything you might want to know
        </motion.h2>
        <motion.p
          variants={item}
          className="font-script text-2xl text-[#5C6B7A] mt-1"
        >
          Clear answers, zero confusion
        </motion.p>
      </div>

      <div className="faq-list space-y-4">
        {faqs.map((faq, i) => (
          <motion.div
            key={i}
            variants={item}
            className="faq-item rounded-3xl bg-white border border-[#F4A573]/25 p-6 shadow-warm-sm cursor-pointer transition-all duration-300 hover:shadow-warm hover:border-[#F4A573]"
            onClick={() => setOpen(open === i ? null : i)}
          >
            <div className="faq-question flex items-center justify-between gap-4">
              <div className="faq-question-left flex items-center gap-4">
                <span className="faq-index w-8 h-8 rounded-full bg-[#F4A573]/15 text-[#F4A573] font-bold text-xs flex items-center justify-center flex-shrink-0">
                  0{i + 1}
                </span>
                <span className="faq-q-text text-base sm:text-lg font-bold text-[#1B3A47]">
                  {faq.q}
                </span>
              </div>
              <span className="faq-toggle text-[#F4A573] text-2xl font-bold flex-shrink-0">
                {open === i ? "−" : "+"}
              </span>
            </div>
            <AnimatePresence>
              {open === i && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.35, ease: "easeInOut" }}
                  className="overflow-hidden"
                >
                  <p className="faq-answer text-sm sm:text-base text-[#5C6B7A] leading-relaxed pt-4 pl-12">
                    {faq.a}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        ))}
      </div>
    </motion.section>
  );
}
