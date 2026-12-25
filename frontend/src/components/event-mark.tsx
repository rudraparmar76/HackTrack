"use client";

import { useState } from "react";
import { safeWebUrl } from "@/lib/urls";

export default function EventMark({ name, url, large = false, hideFallback = false }: {
  name: string;
  url: string | null;
  large?: boolean;
  hideFallback?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  const image = safeWebUrl(url);
  if (hideFallback && (!image || image === failed)) return null;
  return (
    <div aria-hidden="true" className={`grid shrink-0 place-items-center overflow-hidden rounded-2xl border border-[#eee4db] bg-[#fffaf5] ${large ? "size-16 sm:size-20" : "size-14"}`}>
      {image && image !== failed ? (
        <img src={image} alt="" loading={large ? "eager" : "lazy"} referrerPolicy="no-referrer"
          className="size-full min-h-0 min-w-0 object-contain" onError={() => setFailed(image)} />
      ) : (
        <span className="font-display text-xl text-[#924b24]">{Array.from(name.trim())[0]?.toUpperCase() || "H"}</span>
      )}
    </div>
  );
}
