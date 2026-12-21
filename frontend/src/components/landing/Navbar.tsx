"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Menu, X } from "lucide-react";
import Logo from "@/components/Logo";
import s from "./home.module.css";

export default function Navbar({ watchDemo }: { watchDemo: () => void }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <nav
      aria-label="Main"
      className={s.nav}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <div className={s.wrap + " " + s.navBar}>
        <Link href="/" aria-label="HackTrack home" onClick={() => setOpen(false)}>
          <Logo size="md" />
        </Link>
        <button
          className={s.toggle}
          aria-label="Toggle navigation"
          aria-expanded={open}
          aria-controls="nav-links"
          ref={trigger}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <div id="nav-links" className={s.navLinks} data-open={open} onClick={() => setOpen(false)}>
          <Link href="/discover">Discover</Link>
          <a href="#features">Features</a>
          <a href="#walkthrough" onClick={watchDemo}>
            Demo
          </a>
          <a href="#about">About</a>
          <a href="#faq">FAQ</a>
          <Link className={s.mobileLogin} href="/login">
            Sign in
          </Link>
        </div>
        <div className={s.navActions}>
          <Link href="/login">Sign in</Link>
          <Link className={s.primary} href="/login?mode=signup">
            Get started <ArrowUpRight size={17} aria-hidden />
          </Link>
        </div>
      </div>
    </nav>
  );
}
