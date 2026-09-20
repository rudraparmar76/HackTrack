"use client";

import { motion } from "framer-motion";
import { HelpCircle, Mail, BookOpen, Bug, ExternalLink, HeartHandshake } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const faqs = [
  {
    question: "How do I start tracking a hackathon?",
    answer: "You can easily track any hackathon from the 'Discover' tab. If your hackathon is not listed there, click 'Track New' in the sidebar to manually add your own hackathon with custom details."
  },
  {
    question: "Can I manage a hackathon team?",
    answer: "Yes! When you open a specific hackathon from your Dashboard, you can invite team members via their email. They will receive an invitation to join your workspace."
  },
  {
    question: "Are deadlines automatically synchronized?",
    answer: "Hackathons added via the 'Discover' platform are automatically synchronized and kept up to date. For manually tracked hackathons, you can easily update their timelines whenever you wish."
  },
  {
    question: "How do reminders work?",
    answer: "HackTrack highlights upcoming milestones and deadlines in your Dashboard and Reminders tab so you can stay calm, focused, and stress-free throughout your hackathon journey."
  }
];

export default function HelpPage() {
  return (
    <div className="space-y-8 pb-10 max-w-4xl mx-auto">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1B3A47] font-display">Support & Guides</h1>
          <p className="text-sm text-[#5C6B7A] mt-1">We&apos;re here to help you navigate your hackathons smoothly and with peace of mind.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Main Content Area */}
        <div className="md:col-span-2 space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl p-6 sm:p-8 bg-white border border-[#F0D5BA] shadow-sm relative overflow-hidden"
          >
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-full bg-[#FFE8D6] border border-[#F0D5BA] flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-[#F4A573]" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#1B3A47]">Frequently Asked Questions</h2>
                <p className="text-xs text-[#5C6B7A]">Quick answers to common questions</p>
              </div>
            </div>
            
            <div className="space-y-4">
              {faqs.map((faq, idx) => (
                <div key={idx} className="p-4 rounded-2xl bg-[#FFF9F3] border border-[#F0D5BA] transition-colors hover:border-[#F4A573]/50">
                  <h3 className="text-[#1B3A47] text-sm font-semibold mb-2 flex items-start gap-2">
                    <span className="text-[#F4A573] font-bold">•</span>
                    {faq.question}
                  </h3>
                  <p className="text-xs text-[#5C6B7A] leading-relaxed pl-3.5">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Sidebar Controls Area */}
        <div className="space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="rounded-3xl p-6 bg-white border border-[#F0D5BA] shadow-sm"
          >
            <div className="w-10 h-10 rounded-full bg-[#EAF3DE] border border-[#9DB67A]/30 flex items-center justify-center mb-3">
              <Mail className="w-5 h-5 text-[#9DB67A]" />
            </div>
            <h2 className="text-sm font-bold text-[#1B3A47] mb-2">
              Contact Support
            </h2>
            <p className="text-xs text-[#5C6B7A] mb-5 leading-relaxed">
              Have questions or need assistance with your team setup? Reach out directly to our friendly team.
            </p>
            <a href="mailto:support@hack-track.tech">
              <Button className="w-full text-xs font-medium rounded-full bg-[#F4A573] hover:bg-[#F2945B] text-white shadow-sm">
                Send an Email
              </Button>
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="rounded-3xl p-6 bg-white border border-[#F0D5BA] shadow-sm"
          >
            <div className="w-10 h-10 rounded-full bg-[#FDE8E7] border border-[#F5867B]/30 flex items-center justify-center mb-3">
              <Bug className="w-5 h-5 text-[#F5867B]" />
            </div>
            <h2 className="text-sm font-bold text-[#1B3A47] mb-2">
              Feedback & Issues
            </h2>
            <p className="text-xs text-[#5C6B7A] mb-5 leading-relaxed">
              Noticed something that could be improved? Let us know on GitHub and we&apos;ll polish it up.
            </p>
            <Link href="https://github.com/rudraparmar76/HackTrack/issues/new" target="_blank" rel="noopener noreferrer">
              <Button variant="outline" className="w-full text-xs rounded-full gap-2 border-[#F0D5BA] text-[#5C6B7A] hover:bg-[#FFF5EA] hover:text-[#1B3A47]">
                Open GitHub Issue <ExternalLink className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
