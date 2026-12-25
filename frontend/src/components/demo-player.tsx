"use client";

import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Play } from "lucide-react";
import { minutes, scenes, seconds } from "./walkthrough-timing";

export type DemoHandle = { play: (from?: number) => void };

const chapters = [
  [scenes.intro, "Maya’s story"],
  [scenes.radar, "Find an event"],
  [scenes.calendar, "Calendar sync"],
  [scenes.ideas, "Plan a project"],
  [scenes.teammates, "Find teammates"],
  [scenes.copilot, "AI Copilot"],
  [scenes.github, "GitHub & AI progress"],
  [scenes.warRoom, "Prepare to submit"],
  [scenes.passport, "Passport"],
] as const;

const DemoPlayer = forwardRef<DemoHandle>(function DemoPlayer(_, ref) {
  const player = useRef<HTMLVideoElement>(null);
  const [format, setFormat] = useState<"demo" | "mobile" | null>(null);
  const [failed, setFailed] = useState(false);
  const [time, setTime] = useState(0);

  function play(from?: number) {
    const video = player.current;
    if (!video) return;
    if (!video.hasAttribute("src") || video.error) {
      const version = window.matchMedia("(min-width: 768px)").matches ? "demo" : "mobile";
      setFormat(version);
      setFailed(false);
      video.src = "/walkthrough/" + version + ".mp4";
      video.controls = true;
    }
    if (from !== undefined) video.currentTime = from;
    // Request playback in the initiating click, including on mobile Safari.
    void video.play().catch(() => {
      if (video.error) setFailed(true);
    });
    requestAnimationFrame(() => {
      if (from === undefined) video.focus({ preventScroll: true });
      const bounds = video.getBoundingClientRect();
      if (bounds.top < 80 || bounds.bottom > window.innerHeight) {
        video.scrollIntoView({ block: "center" });
      }
    });
  }
  useImperativeHandle(ref, () => ({ play }));

  // Keep the selected cut and its aspect ratio stable during playback, including rotation.
  const portrait = "aspect-[9/16] max-w-[min(28rem,calc((100svh-6rem)*0.5625))]";
  const size =
    format === "mobile"
      ? portrait
      : format === "demo"
        ? "aspect-video"
        : portrait + " md:aspect-video md:max-w-none";
  return (
    <div>
      <div className={"relative mx-auto overflow-hidden rounded-2xl bg-[#1B3A47] shadow-lg " + size}>
        <video
          ref={player}
          preload="none"
          playsInline
          tabIndex={format ? 0 : -1}
          aria-label="HackTrack product walkthrough"
          aria-hidden={!format}
          className="block h-full w-full scroll-mt-16 object-contain"
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onError={() => setFailed(true)}
        >
          <track kind="captions" src="/walkthrough/en.vtt" srcLang="en" label="English" default />
        </video>
        {!format && (
          <button
            type="button"
            onClick={() => play()}
            aria-label={`Play HackTrack demo, ${minutes} minute ${seconds} seconds`}
            className="group absolute inset-0 grid w-full place-items-center bg-[url('/walkthrough/mobile.webp')] bg-cover bg-center md:bg-[url('/walkthrough/demo.webp')]"
          >
            <span className="relative grid size-16 place-items-center rounded-full bg-[#1B3A47] text-white shadow-xl ring-4 ring-white/90 motion-safe:transition-transform motion-safe:group-hover:scale-110 sm:size-20">
              <Play aria-hidden="true" className="ml-1 size-7 fill-current sm:size-8" />
            </span>
            <span className="absolute bottom-4 right-4 rounded-lg bg-[#1B3A47] px-2.5 py-1 text-sm font-bold text-white">
              {minutes}:{String(seconds).padStart(2, "0")}
            </span>
          </button>
        )}
      </div>
      {failed && (
        <p role="alert" className="mt-4">
          The video couldn’t load.{" "}
          <a className="font-bold underline" href={"/walkthrough/" + (format || "demo") + ".mp4"}>
            Open the video directly
          </a>
        </p>
      )}
      <div
        role="group"
        aria-label="Video chapters"
        className="mt-4 grid grid-cols-2 gap-2 text-left sm:grid-cols-3"
      >
        {chapters.map(([seconds, label], i) => (
          <button
            key={seconds}
            type="button"
            aria-current={
              format && time >= seconds && time < (chapters[i + 1]?.[0] ?? Infinity) ? "true" : undefined
            }
            className="flex min-h-11 flex-wrap items-center gap-x-2 rounded-xl border border-[#e7ded4] bg-white px-3 py-2 text-left text-[13px] font-bold text-[#1b3a47] hover:border-[#d47f48] aria-[current=true]:border-[#24564d] aria-[current=true]:bg-[#e1f3eb]"
            onClick={() => play(seconds)}
          >
            <span className="font-semibold tabular-nums text-[#914014]">
              {Math.floor(seconds / 60)}:{String(Math.floor(seconds % 60)).padStart(2, "0")}
            </span>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
});
export default DemoPlayer;
