"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";

export default function Walkthrough() {
  const player = useRef<HTMLVideoElement>(null);
  const [format, setFormat] = useState<"demo" | "mobile" | null>(null);
  const [failed, setFailed] = useState(false);

  function play() {
    const video = player.current;
    if (!video) return;

    // Choose once, on demand. Rotating a phone must not restart playback.
    const version = window.matchMedia("(max-width: 639px)").matches ? "mobile" : "demo";
    setFormat(version);
    video.src = `/walkthrough/${version}.mp4`;
    video.controls = true;
    video.focus({ preventScroll: true });
    void video.play().catch(() => {
      // Keep native controls available if the browser requires another tap.
      if (video.error) setFailed(true);
    });
  }

  const size = format === "mobile" ? "aspect-[4/5] max-w-md" :
    format === "demo" ? "aspect-video" : "aspect-[4/5] max-w-md sm:aspect-video sm:max-w-none";

  return (
    <section id="walkthrough" aria-labelledby="walkthrough-title"
      className="mx-auto max-w-5xl scroll-mt-24 px-4 pt-4 text-center sm:px-8">
      <h2 id="walkthrough-title" className="text-balance font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
        See HackTrack in 90 seconds
      </h2>
      <p className="mx-auto mt-3 max-w-xl text-balance text-base text-[#405968] sm:text-lg">
        Follow Maya from a missed deadline to a new project idea, a teammate and a working demo.
      </p>
      <div className={`relative mx-auto mt-6 overflow-hidden rounded-2xl bg-[#1B3A47] shadow-[0_22px_48px_-22px_rgba(82,47,26,0.38)] ring-1 ring-[#a65b2f]/20 sm:rounded-3xl ${size}`}>
        <video ref={player} preload="none" playsInline tabIndex={format ? 0 : -1}
          aria-label="HackTrack product walkthrough" aria-hidden={!format}
          className="block h-full w-full focus-visible:outline focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-white"
          onError={() => setFailed(true)}>
          <track kind="captions" src="/walkthrough/en.vtt" srcLang="en" label="English" default />
        </video>
        {!format && (
          <button type="button" onClick={play} aria-label="Play HackTrack demo, 90 seconds"
            className="group absolute inset-0 grid w-full place-items-center bg-[url('/walkthrough/mobile.webp')] bg-cover bg-center focus-visible:outline focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-[#1B3A47] sm:bg-[url('/walkthrough/demo.webp')]">
            <span className="absolute inset-0 bg-[#1B3A47]/10" />
            <span className="relative grid size-16 place-items-center rounded-full bg-[#1B3A47] text-white shadow-xl ring-4 ring-white/90 motion-safe:transition-transform motion-safe:group-hover:scale-110 sm:size-20">
              <Play aria-hidden="true" className="ml-1 size-7 fill-current sm:size-8" />
            </span>
            <span className="absolute bottom-4 right-4 rounded-lg bg-[#1B3A47] px-2.5 py-1 text-sm font-bold text-white">1:30</span>
          </button>
        )}
      </div>
      {failed && (
        <p role="alert" className="mt-4">
          The video couldn’t load. <a className="font-bold underline" href="/walkthrough/demo.mp4">Open the video directly</a>
        </p>
      )}
      <div className="mt-5 flex flex-wrap justify-center gap-x-8">
      <Link href="/discover" className="inline-flex min-h-11 items-center gap-2 font-bold text-[#834119] hover:underline">
        Explore hackathons <ArrowRight size={18} aria-hidden="true" />
      </Link>
      <Link href="/check" className="inline-flex min-h-11 items-center gap-2 font-bold text-[#834119] hover:underline">
        Check your submission <ArrowRight size={18} aria-hidden="true" />
      </Link>
      </div>
    </section>
  );
}
