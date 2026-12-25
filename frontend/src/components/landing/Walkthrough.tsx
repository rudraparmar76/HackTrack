"use client";

import Link from "next/link";
import type { Ref } from "react";
import { ArrowRight } from "lucide-react";
import DemoPlayer, { type DemoHandle } from "../demo-player";

export default function Walkthrough({ player }: { player: Ref<DemoHandle> }) {
  return (
    <section
      id="walkthrough"
      aria-labelledby="walkthrough-title"
      className="mx-auto max-w-5xl scroll-mt-24 px-4 pt-4 text-center sm:px-8"
    >
      <h2
        id="walkthrough-title"
        className="text-balance font-display text-3xl font-extrabold tracking-tight sm:text-4xl"
      >
        See HackTrack in action
      </h2>
      <p className="mx-auto mb-6 mt-3 max-w-xl text-balance text-base text-[#405968] sm:text-lg">
        Maya’s team has one hour left and no demo. See how they use calendar sync, GitHub commits and AI progress reports to submit on time.
      </p>
      <DemoPlayer ref={player} />
      <div className="mt-5 flex flex-wrap justify-center gap-x-8">
        <Link
          href="/discover"
          className="inline-flex min-h-11 items-center gap-2 font-bold text-[#834119] hover:underline"
        >
          Explore hackathons <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link
          href="/check"
          className="inline-flex min-h-11 items-center gap-2 font-bold text-[#834119] hover:underline"
        >
          Check your submission <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
