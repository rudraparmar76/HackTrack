"use client";

import Navbar from "@/components/landing/Navbar";
import { useRef } from "react";
import type { DemoHandle } from "@/components/demo-player";
import Hero from "@/components/landing/Hero";
import Walkthrough from "@/components/landing/Walkthrough";
import Schedule from "@/components/landing/Schedule";
import Features from "@/components/landing/Features";
import BreathingWidget from "@/components/landing/BreathingWidget";
import About from "@/components/landing/About";
import Tracks from "@/components/landing/Tracks";
import FAQ from "@/components/landing/FAQ";
import DiscordCTA from "@/components/landing/DiscordCTA";
import Footer from "@/components/landing/Footer";

export default function LandingPage() {
  const demo = useRef<DemoHandle>(null);
  function watchDemo() {
    demo.current?.play();
  }
  return (
    <div className="landing-page min-h-screen bg-[#FFEDD5] text-[#1B3A47]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: "HackTrack",
            url: "https://hack-track.tech",
            description: "All-in-one hackathon tracking platform",
            applicationCategory: "DeveloperApplication",
            operatingSystem: "Web",
            offers: { "@type": "Offer", price: "0" },
          }),
        }}
      />
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <Navbar watchDemo={watchDemo} />
      <main id="main-content" tabIndex={-1}>
        <Hero watchDemo={watchDemo} />
        <Walkthrough player={demo} />
        <Schedule />
        <Features />
        <BreathingWidget />
        <About />
        <Tracks />
        <FAQ />
        <DiscordCTA />
      </main>
      <Footer />
    </div>
  );
}
