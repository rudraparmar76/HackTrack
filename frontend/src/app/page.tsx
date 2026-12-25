"use client";

import Navbar from "@/components/landing/Navbar";
import { useRef } from "react";
import type { DemoHandle } from "@/components/demo-player";
import Hero from "@/components/landing/Hero";
import Walkthrough from "@/components/landing/Walkthrough";
import WorkspacePreview from "@/components/landing/WorkspacePreview";
import styles from "@/components/landing/home.module.css";
import Features from "@/components/landing/Features";
import About from "@/components/landing/About";
import FAQ from "@/components/landing/FAQ";
import Footer from "@/components/landing/Footer";

export default function LandingPage() {
  const demo = useRef<DemoHandle>(null);
  function watchDemo() {
    demo.current?.play();
  }
  return (
    <div className={styles.home}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: "HackTrack",
            url: "https://www.hack-track.tech/",
            description:
              "Find hackathons, sync deadlines with Google Calendar, review GitHub commits with AI and check your submission before the deadline.",
            applicationCategory: "DeveloperApplication",
            operatingSystem: "Web",
            offers: { "@type": "Offer", price: "0" },
          }),
        }}
      />
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <Navbar watchDemo={watchDemo} />
      <main id="main-content" tabIndex={-1}>
        <Hero watchDemo={watchDemo} />
        <WorkspacePreview preview={(time) => demo.current?.play(time)} />
        <Features preview={(time) => demo.current?.play(time)} />
        <Walkthrough player={demo} />
        <FAQ />
        <About />
      </main>
      <Footer />
    </div>
  );
}
