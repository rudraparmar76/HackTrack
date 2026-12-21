import s from "./home.module.css";

export default function Flight({ className = s.flight }: { className?: string }) {
  return (
    <svg viewBox="0 0 730 580" aria-hidden="true" className={className} fill="none">
      <defs>
        <radialGradient id="sky-light">
          <stop stopColor="#ffdfa0" />
          <stop offset="1" stopColor="#ffcf87" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="morning" x2="0" y2="1">
          <stop stopColor="#ffcf83" />
          <stop offset="1" stopColor="#ffe7b4" />
        </linearGradient>
        <radialGradient id="peel" cx=".32" cy=".18" r=".86">
          <stop stopColor="#ffdb95" />
          <stop offset=".59" stopColor="#ffab62" />
          <stop offset=".9" stopColor="#f68c53" />
          <stop offset="1" stopColor="#ea7045" />
        </radialGradient>
        <linearGradient id="glass" x2=".7" y2="1">
          <stop stopColor="#a6e9e1" />
          <stop offset=".55" stopColor="#61b3bd" />
          <stop offset="1" stopColor="#377c94" />
        </linearGradient>
        <linearGradient id="plane" x2=".5" y2="1">
          <stop stopColor="#fff9e5" />
          <stop offset=".67" stopColor="#fffef8" />
          <stop offset="1" stopColor="#ffdbaf" />
        </linearGradient>
        <linearGradient id="fold" x2=".8" y2=".45">
          <stop stopColor="#da8054" />
          <stop offset="1" stopColor="#ffc79c" />
        </linearGradient>
        <linearGradient id="cloud" x2="0" y2="1">
          <stop stopColor="#fffefa" />
          <stop offset="1" stopColor="#fff7e8" />
        </linearGradient>
        <g id="puff">
          <path d="M0 49Q6 37 24 37C24 9 53 6 61 16C92-18 129 4 133 30Q162 28 168 50Z" fill="url(#cloud)" />
          <path d="M13 60H108M124 60H134" stroke="white" strokeWidth="4" strokeLinecap="round" />
        </g>
        <path id="spark" d="M0-17Q1-2 13 0Q1 1 0 17Q-2 1-13 0Q-1-2 0-17Z" fill="currentColor" />
        <g id="lens" stroke="#1c4051" strokeWidth="6">
          <rect x="-42" y="-30" width="84" height="60" rx="25" fill="#275365" />
          <rect
            x="-36"
            y="-27"
            width="72"
            height="47"
            rx="20"
            fill="url(#glass)"
            stroke="#183e4b"
            strokeWidth="3"
          />
          <path
            d="M-15-24L-33-3V7L-5-24ZM3-24L-31 12L-26 15L10-24Z"
            fill="white"
            opacity=".55"
            stroke="none"
          />
        </g>
      </defs>

      <circle cx="422" cy="269" r="325" fill="url(#sky-light)" />
      <circle cx="427" cy="270" r="207" fill="url(#morning)" opacity=".9" />
      <circle cx="427" cy="270" r="223" stroke="#fff6d6" strokeWidth="2" />
      <use href="#puff" transform="translate(509 116) scale(1.05)" />
      <use href="#puff" transform="translate(28 147) scale(.71)" />
      <use href="#puff" transform="translate(594 314) scale(.8)" />
      <g stroke="#275260" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M134 89Q147 86 155 97Q158 83 172 80M182 116Q192 113 199 122Q202 111 212 110" />
      </g>
      <path
        d="M-36 430C38 501 190 490 166 415C147 356 64 393 111 447C171 515 301 429 382 335"
        stroke="#397276"
        opacity=".8"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeDasharray="8 11"
      />
      <g color="#e57d34">
        <use href="#spark" x="89" y="259" />
        <use href="#spark" transform="translate(233 175) scale(.75)" />
        <use href="#spark" transform="translate(552 76) scale(.86)" />
        <use href="#spark" transform="translate(583 59) scale(.45)" />
        <use href="#spark" x="560" y="377" />
        <use href="#spark" transform="translate(588 358) scale(.58)" />
      </g>
      <g className={s.pilot}>
        <path
          d="M329 296Q263 326 185 301Q151 289 94 306"
          stroke="#fffdf2"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M179 346L49 367M229 377L190 385M295 451L208 488"
          stroke="#fffbeb"
          strokeWidth="5"
          strokeLinecap="round"
        />
        {/* Scarf tails */}
        <path
          d="M377 289C322 277 293 198 218 218Q171 229 143 204L150 233L123 244C200 278 241 219 282 276Q322 328 377 317"
          fill="#246d73"
          stroke="#193f4c"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M354 290C275 292 226 241 188 263Q154 281 117 266L127 287L104 304Q152 319 194 298C247 278 285 339 379 321"
          fill="#5eb5aa"
          stroke="#193f4c"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path d="M153 221l-12 26m12 31-12 30" stroke="#a1dbbd" strokeWidth="7" />
        {/* Pilot */}
        <g transform="rotate(-10 362 220)">
          <circle cx="362" cy="225" r="117" fill="url(#peel)" stroke="#303d40" strokeWidth="5" />
          <path d="M263 186C277 117 384 85 445 144" stroke="#ffe0a2" strokeWidth="9" strokeLinecap="round" />
          <path
            d="M250 184Q263 147 327 141L334 174Q289 176 250 221Z"
            fill="#245060"
            stroke="#193f4c"
            strokeWidth="5"
          />
          <path
            d="M278 183Q307 149 351 144L392 144Q423 151 437 176"
            stroke="#a15c37"
            opacity=".22"
            strokeWidth="14"
          />
          <path d="M361 145Q375 134 397 147" stroke="#183e4b" strokeWidth="16" />
          <use href="#lens" transform="translate(329 146) rotate(-6)" />
          <use href="#lens" transform="translate(427 143) rotate(8) scale(.94 1)" />
          <path
            d="M328 219Q341 205 353 219M404 216Q417 202 428 216"
            stroke="#193c47"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M359 240Q382 251 403 237Q398 259 383 260Q365 261 359 240Z"
            fill="#1b3a47"
            stroke="#1b3a47"
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <path d="M372 255Q383 247 394 253Q384 263 372 255" fill="#f99176" />
          <ellipse cx="317" cy="238" rx="17" ry="9" fill="#f57950" opacity=".84" />
          <ellipse cx="447" cy="232" rx="14" ry="9" fill="#f57950" opacity=".84" />
        </g>
        {/* Folded paper plane */}
        <path
          d="M105 319L675 201L374 468L302 378L247 423L231 361Z"
          fill="url(#plane)"
          stroke="#243f49"
          strokeWidth="5.5"
          strokeLinejoin="round"
        />
        <path d="M231 361L675 201L302 378L247 423Z" fill="url(#fold)" />
        <path d="M281 352L675 201L374 468Z" fill="url(#plane)" />
        <path d="M247 423L281 352L302 378Z" fill="#c6734d" />
        <path
          d="M231 361L655 209M247 422L281 352L655 210M281 352L302 378"
          stroke="#314752"
          strokeWidth="3.6"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <path d="M304 356L625 228L372 451Z" fill="#fff7e9" />
        <path
          d="M105 319L675 201L374 468L302 378L247 423L231 361Z"
          stroke="#203f49"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M322 275C315 252 274 267 269 291C266 312 282 318 298 308L318 292Q327 286 322 275Z"
          fill="url(#peel)"
          stroke="#233d44"
          strokeWidth="4.5"
        />
        <path
          d="M450 246C452 222 487 213 497 242Q503 264 481 269Q451 272 450 246Z"
          fill="url(#peel)"
          stroke="#233d44"
          strokeWidth="4.5"
        />
      </g>
    </svg>
  );
}
