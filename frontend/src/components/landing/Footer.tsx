"use client";

import Link from "next/link";
import Logo from "@/components/Logo";
import { featuredPlatforms } from "@/lib/platforms";

const resources = [
  { label: "Discover Events", href: "/discover", external: false },
  { label: "Submission Guardian", href: "/check", external: false },
  { label: "GitHub Repository", href: "https://github.com/rudraparmar76/HackTrack", external: true },
  { label: "Report an issue", href: "https://github.com/rudraparmar76/HackTrack/issues", external: true },
  { label: "Sign In", href: "/login", external: false },
];

export default function Footer() {
  return (
    <footer className="landing-footer">
      <div className="footer-columns">
        <div className="flex flex-col gap-4 max-w-sm">
          <Logo size="md" showText />
          <p className="text-sm text-[#5C6B7A] leading-relaxed">
            Find your next event, build with your team and share what you shipped.
          </p>
          <span className="font-script text-xl text-[#93441C]">Happy hacking!</span>
        </div>

        <div className="footer-col">
          <h2 className="footer-col-header">Event sources</h2>
          <ul className="footer-links">
            {featuredPlatforms.map(({ name, href }) => (
              <li key={name}>
                <Link href={href} prefetch={false} className="footer-link">
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <nav className="footer-col" aria-label="Footer">
          <h2 className="footer-col-header">Navigation</h2>
          <div className="footer-links">
            {resources.map((r) =>
              r.external ? (
                <a
                  key={r.label}
                  href={r.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-link text-sm"
                >
                  {r.label} <span aria-hidden="true">↗</span>
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ) : (
                <Link key={r.label} href={r.href} className="footer-link text-sm">
                  {r.label}
                </Link>
              ),
            )}
          </div>
        </nav>
      </div>

      <div className="footer-bottom">
        <span className="footer-copy text-sm text-[#8C9BA8]">
          © 2026 HackTrack. Crafted with warm intention.
        </span>
        <div className="footer-socials">
          <a
            href="https://github.com/rudraparmar76/HackTrack"
            target="_blank"
            rel="noopener noreferrer"
            className="footer-social p-2 rounded-full hover:bg-[#F4A573]/15 text-[#1B3A47]"
            aria-label="GitHub"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
          </a>
        </div>
      </div>
    </footer>
  );
}
