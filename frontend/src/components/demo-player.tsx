"use client";

import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Play } from "lucide-react";

export type DemoHandle = { play: (from?: number) => void };

const chapters = [
  [0, "Maya’s story"],
  [14.6, "Find an event"],
  [36, "Plan a project"],
  [56.5, "Find teammates"],
  [62.2, "Prepare to submit"],
  [90.4, "Passport"],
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
      const version = window.matchMedia("(max-width: 639px)").matches ? "mobile" : "demo";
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
      if (bounds.top < 72 || bounds.bottom > window.innerHeight) {
        video.scrollIntoView({ block: "center" });
      }
    });
  }
  useImperativeHandle(ref, () => ({ play }));

  const size =
    format === "mobile"
      ? "aspect-[4/5] max-w-md"
      : format === "demo"
        ? "aspect-video"
        : "aspect-[4/5] max-w-md sm:aspect-video sm:max-w-none";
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
          className="block h-full w-full object-contain"
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onError={() => setFailed(true)}
        >
          <track kind="captions" src="/walkthrough/en.vtt" srcLang="en" label="English" default />
        </video>
        {!format && (
          <button
            type="button"
            onClick={() => play()}
            aria-label="Play HackTrack demo, 1 minute 40 seconds"
            className="group absolute inset-0 grid w-full place-items-center bg-[url('/walkthrough/mobile.webp')] bg-cover bg-center sm:bg-[url('/walkthrough/demo.webp')]"
          >
            <span className="relative grid size-16 place-items-center rounded-full bg-[#1B3A47] text-white shadow-xl ring-4 ring-white/90 motion-safe:transition-transform motion-safe:group-hover:scale-110 sm:size-20">
              <Play aria-hidden="true" className="ml-1 size-7 fill-current sm:size-8" />
            </span>
            <span className="absolute bottom-4 right-4 rounded-lg bg-[#1B3A47] px-2.5 py-1 text-sm font-bold text-white">
              1:40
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
              format && time >= seconds && time < (chapters[i + 1]?.[0] ?? 101) ? "true" : undefined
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
