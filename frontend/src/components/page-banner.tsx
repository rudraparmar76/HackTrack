import type { ReactNode } from "react";
import Flight from "./landing/Flight";
import s from "./page-banner.module.css";

export type Scene = "flight" | "balloon" | "compass" | "mail" | "medal";

function Illustration({ scene }: { scene: Scene }) {
  if (scene === "flight") return <Flight className={s.flight} />;
  return (
    <svg
      aria-hidden
      viewBox="0 0 290 168"
      className={s.art}
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <circle cx="165" cy="85" r="73" fill="#ffce7f" opacity=".58" />
      <circle cx="165" cy="85" r="79" stroke="#fff9ed" strokeWidth="1.5" />
      <g className={s.clouds} fill="#fffdf8">
        <path d="M15 70q6-11 19-10c6-24 34-20 39-5q14-3 20 15ZM198 101q4-10 16-10c6-20 29-22 38-4q15-3 20 14Z" />
        <path stroke="#fff" strokeWidth="2" d="M28 75h34m5 0h6m143 31h43" />
      </g>
      <path
        d="M0 109q47 35 62-4c5-29-38-22-24 5q16 28 92-3"
        stroke="#49807b"
        strokeDasharray="4 6"
        strokeWidth="1.7"
      />
      <g stroke="#213f4a" strokeWidth="2.7" className={s.object}>
        {scene === "balloon" && (
          <>
            <path d="M150 100l6 26h18l6-26" fill="#fff7e5" />
            <path
              d="M151 106C142 94 115 80 118 53C124-3 207-3 212 53C215 80 187 94 179 106Z"
              fill="#ff9960"
            />
            <path d="M157 106C117 47 156 13 165 13S212 47 173 106Z" fill="#fff5de" />
            <path d="M165 14q-16 33-3 92h6q13-58-3-92Z" fill="#68bcb0" strokeWidth="1.8" />
            <path d="M150 106h30M151 122h28l-3 15h-22Z" fill="#ce7b47" />
            <path d="M151 126h28" strokeWidth="2" />
            <path d="M133 43q3-9 10-13" stroke="#ffcf94" strokeWidth="5" />
          </>
        )}
        {scene === "mail" && (
          <g transform="rotate(-12 161 83)">
            <path d="M107 67l51-43q5-4 10 0l51 43v63H107Z" fill="#ed8e56" />
            <rect x="122" y="39" width="81" height="80" rx="6" fill="#fffdf6" />
            <path d="M135 55h52m-52 11h36" stroke="#6da9a0" strokeWidth="4" />
            <path d="M107 67l56 37 56-37v61q0 4-4 4H111q-4 0-4-4Z" fill="#ffbf83" />
            <path d="M109 130l49-38q5-4 10 0l49 38" fill="#ffe1aa" />
            <circle cx="163" cy="101" r="12" fill="#58afa3" />
            <path d="M158 101l4 4 6-8" stroke="white" />
          </g>
        )}
        {scene === "compass" && (
          <>
            <circle cx="164" cy="20" r="10" fill="#ffb16a" />
            <circle cx="164" cy="82" r="56" fill="#ffb16a" />
            <circle cx="164" cy="82" r="46" fill="#fffcf1" />
            <path d="M164 42v7m0 66v7m-40-40h7m66 0h7m-68-28 4 4m48 48 4 4" stroke="#6ea6a1" />
            <g className={s.needle}>
              <path d="M189 53l-13 40-37 18 13-40Z" fill="#57b9ae" />
              <path d="M189 53l-13 40-24-22Z" fill="#ff915b" />
              <circle cx="164" cy="82" r="6" fill="white" />
            </g>
          </>
        )}
        {scene === "medal" && (
          <>
            <path d="M143 83l-24 58 22-8 10 17 14-48 14 48 10-17 22 8-24-58Z" fill="#58baad" />
            <circle cx="165" cy="66" r="50" fill="#ffab5f" />
            <circle cx="165" cy="66" r="41" fill="#ffdc90" stroke="#d87b34" />
            <path d="M165 34l10 20 22 4-16 16 4 22-20-11-20 11 4-22-16-16 22-4Z" fill="#fff9e9" />
          </>
        )}
      </g>
      <path
        className={s.stars}
        fill="#e87c34"
        d="M92 18q0 12 9 12-9 0-9 12 0-12-9-12 9 0 9-12M242 36q0 14 10 14-10 0-10 14 0-14-10-14 10 0 10-14m14-8q0 8 6 8-6 0-6 8 0-8-6-8 6 0 6-8"
      />
    </svg>
  );
}

export function PageBanner({
  title,
  subtitle,
  scene = "flight",
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  scene?: Scene;
  children?: ReactNode;
}) {
  const split = title.lastIndexOf(" ");
  return (
    <header className={s.frame}>
      <div className={s.banner} data-scene={scene}>
        <div className={s.text}>
          <h1>
            {split < 0 ? (
              title
            ) : (
              <>
                {title.slice(0, split)} <em>{title.slice(split + 1)}</em>
              </>
            )}
          </h1>
          {subtitle && <p>{subtitle}</p>}
          {children && <div className={s.actions}>{children}</div>}
        </div>
        <div className={s.scene} aria-hidden>
          <Illustration scene={scene} />
        </div>
      </div>
    </header>
  );
}
