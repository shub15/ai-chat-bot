import { useId } from "react";

/**
 * Hand-drawn vector portrait of Margaret. Kept as inline SVG so the prototype
 * has no external image dependencies and the illustration stays crisp at any size.
 */
export function Portrait({ className = "" }: { className?: string }) {
  const raw = useId();
  const id = raw.replace(/[^a-zA-Z0-9]/g, "");
  const p = (name: string) => `${id}-${name}`;

  return (
    <svg
      viewBox="0 0 480 560"
      className={className}
      role="img"
      aria-label="Illustrated portrait of Margaret, an 82-year-old woman with silver hair in a bun, round glasses and a cream cardigan, sitting in front of a green arch and sweet peas."
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={p("bg")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f6ecdc" />
          <stop offset="100%" stopColor="#ead7bd" />
        </linearGradient>
        <linearGradient id={p("arch")} x1="0" y1="0" x2="0.7" y2="1">
          <stop offset="0%" stopColor="#345c49" />
          <stop offset="100%" stopColor="#1c3a2d" />
        </linearGradient>
        <linearGradient id={p("skin")} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#f2c9ad" />
          <stop offset="65%" stopColor="#e9b99b" />
          <stop offset="100%" stopColor="#dca587" />
        </linearGradient>
        <linearGradient id={p("hair")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ebe7df" />
          <stop offset="55%" stopColor="#cfcac0" />
          <stop offset="100%" stopColor="#b3aea5" />
        </linearGradient>
        <linearGradient id={p("cardigan")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#eadcc5" />
          <stop offset="100%" stopColor="#d2bea0" />
        </linearGradient>
        <linearGradient id={p("blouse")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#c56e55" />
          <stop offset="100%" stopColor="#a6543e" />
        </linearGradient>
        <radialGradient id={p("glow")} cx="0.5" cy="0.35" r="0.65">
          <stop offset="0%" stopColor="#f7d9b8" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#f7d9b8" stopOpacity="0" />
        </radialGradient>
        <clipPath id={p("archclip")}>
          <path d="M46 560V254C46 141 130 56 240 56s194 85 194 198v306Z" />
        </clipPath>
        <filter id={p("soft")} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>

      {/* Card background */}
      <rect width="480" height="560" rx="34" fill={`url(#${p("bg")})`} />

      {/* Quiet decorative shapes outside the arch */}
      <circle cx="410" cy="86" r="54" fill="#df9a72" opacity="0.55" />
      <circle cx="410" cy="86" r="76" fill="none" stroke="#c67752" strokeOpacity="0.35" strokeWidth="1.5" />
      <g opacity="0.55" stroke="#3b604d" strokeWidth="2" fill="none" strokeLinecap="round">
        <path d="M22 542c18-42 38-70 72-92" />
        <path d="M44 504c-2-17 7-29 25-35-1 17-8 28-25 35Z" fill="#7d9b82" />
        <path d="M62 476c16-6 26-19 27-36-17 2-27 15-27 36Z" fill="#7d9b82" />
        <path d="M34 524c16-2 28-10 36-25-17-1-29 8-36 25Z" fill="#7d9b82" />
      </g>

      <g clipPath={`url(#${p("archclip")})`}>
        <rect x="46" y="56" width="388" height="504" fill={`url(#${p("arch")})`} />
        <circle cx="342" cy="172" r="104" fill="#d68b60" opacity="0.92" />
        <circle cx="342" cy="172" r="104" fill="none" stroke="#efb18c" strokeOpacity="0.4" strokeWidth="2" />
        <ellipse cx="240" cy="300" rx="230" ry="250" fill={`url(#${p("glow")})`} />

        {/* Sweet peas and foliage behind Margaret */}
        <g fill="none" stroke="#8fae91" strokeWidth="3" strokeLinecap="round" opacity="0.9">
          <path d="M86 560C90 452 98 368 126 270" />
          <path d="M112 372c-26-16-44-16-62 2" />
          <path d="M120 332c24-12 42-10 58 8" />
          <path d="M128 284c-22-10-34-24-38-44" />
          <path d="M104 414c-22-8-38-6-52 8" />
          <path d="M398 560c-6-86-12-154-32-226" />
          <path d="M380 398c22-10 38-8 52 8" />
          <path d="M372 360c-20-10-32-24-36-42" />
        </g>
        <g fill="#a9c2a4">
          <path d="M100 420c-20-17-40-18-58-3 21 8 40 8 58 3Z" />
          <path d="M114 388c19-5 36 0 50 17-20 3-37-2-50-17Z" />
          <path d="M116 342c20-12 34-29 36-50-14 7-22 18-25 31-13 2-21 8-11 19Z" />
          <path d="M126 292c-20 2-35-6-45-25 19-1 34 7 45 25Z" />
          <path d="M380 392c18-16 36-17 52-3-19 8-36 8-52 3Z" />
          <path d="M372 352c-18 0-32-8-40-25 18 0 31 8 40 25Z" />
          <path d="M388 430c19-8 34-5 47 8-18 5-33 2-47-8Z" />
        </g>
        {/* Sweet pea blossoms */}
        <g>
          <g transform="translate(124 270)">
            <ellipse cx="-11" cy="-6" rx="13" ry="10" fill="#f2c6c2" transform="rotate(-28 -11 -6)" />
            <ellipse cx="9" cy="-9" rx="12" ry="9" fill="#f7ded6" transform="rotate(24 9 -9)" />
            <ellipse cx="1" cy="7" rx="12" ry="9" fill="#e9a19f" transform="rotate(-8 1 7)" />
            <circle cx="1" cy="-2" r="4" fill="#f9ecd9" />
          </g>
          <g transform="translate(146 228) scale(.82)">
            <ellipse cx="-11" cy="-6" rx="13" ry="10" fill="#f7ded6" transform="rotate(-28 -11 -6)" />
            <ellipse cx="9" cy="-9" rx="12" ry="9" fill="#e9a19f" transform="rotate(24 9 -9)" />
            <ellipse cx="1" cy="7" rx="12" ry="9" fill="#f2c6c2" transform="rotate(-8 1 7)" />
            <circle cx="1" cy="-2" r="4" fill="#f9ecd9" />
          </g>
          <g transform="translate(404 352) scale(.88)">
            <ellipse cx="-11" cy="-6" rx="13" ry="10" fill="#f7ded6" transform="rotate(-28 -11 -6)" />
            <ellipse cx="9" cy="-9" rx="12" ry="9" fill="#f2c6c2" transform="rotate(24 9 -9)" />
            <ellipse cx="1" cy="7" rx="12" ry="9" fill="#e9a19f" transform="rotate(-8 1 7)" />
            <circle cx="1" cy="-2" r="4" fill="#f9ecd9" />
          </g>
          <g transform="translate(420 398) scale(.68)">
            <ellipse cx="-11" cy="-6" rx="13" ry="10" fill="#f2c6c2" />
            <ellipse cx="9" cy="-9" rx="12" ry="9" fill="#f7ded6" />
            <ellipse cx="1" cy="7" rx="12" ry="9" fill="#e9a19f" />
            <circle cx="1" cy="-2" r="4" fill="#f9ecd9" />
          </g>
        </g>

        {/* Soft vignette behind the figure so the face stays readable */}
        <ellipse cx="240" cy="330" rx="172" ry="220" fill="#142c22" opacity="0.32" filter={`url(#${p("soft")})`} />

        {/* Shoulders and cardigan */}
        <path
          d="M92 560c2-79 32-132 94-160l54 28 54-28c62 28 92 81 94 160Z"
          fill={`url(#${p("cardigan")})`}
        />
        {/* Blouse */}
        <path
          d="M196 412c14 20 28 32 44 40 16-8 30-20 44-40 14 40 20 88 22 148H174c2-60 8-108 22-148Z"
          fill={`url(#${p("blouse")})`}
        />
        <path
          d="M207 416c10 15 21 25 33 32 12-7 23-17 33-32"
          fill="none"
          stroke="#8e4635"
          strokeOpacity="0.55"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {[468, 510, 552].map((y) => (
          <circle key={y} cx="240" cy={y} r="4.2" fill="#e9c7a0" stroke="#9c6b51" strokeWidth="1.4" />
        ))}

        {/* Cardigan front panels and ribbing */}
        <path
          d="M92 560c2-79 32-132 94-160l32 24c-28 36-44 84-50 136Z"
          fill="#e7d8c0"
        />
        <path
          d="M388 560c-2-79-32-132-94-160l-32 24c28 36 44 84 50 136Z"
          fill="#dfceb3"
        />
        <path
          d="M180 426c-22 32-32 78-36 134M300 426c22 32 32 78 36 134"
          fill="none"
          stroke="#c4b08f"
          strokeWidth="2.2"
          strokeOpacity="0.7"
          strokeLinecap="round"
        />
        <g stroke="#c9b697" strokeOpacity="0.45" strokeWidth="1.4" fill="none">
          <path d="M108 540c6-46 22-86 50-112" />
          <path d="M126 544c5-42 19-78 42-102" />
          <path d="M372 540c-6-46-22-86-50-112" />
          <path d="M354 544c-5-42-19-78-42-102" />
          <path d="M98 556c40-10 82-12 128-8M382 556c-36-9-76-11-120-9" strokeOpacity="0.3" />
        </g>

        {/* Neck */}
        <path
          d="M207 344h66v70c0 25-66 25-66 0Z"
          fill="#dba283"
        />
        <path d="M207 358c18 18 48 18 66 0v26c-20 14-46 14-66 0Z" fill="#cb9074" opacity="0.55" />
        {/* Blouse neckline sits over base of neck */}
        <path
          d="M196 414c12 22 28 36 44 42 16-6 32-20 44-42-14-4-28-15-44-34-16 19-30 30-44 34Z"
          fill="#b35e47"
        />

        {/* Hair bun behind the head */}
        <g>
          <circle cx="334" cy="207" r="46" fill="#c5c0b6" />
          <circle cx="334" cy="207" r="46" fill={`url(#${p("hair")})`} opacity="0.75" />
          <path
            d="M306 188c18-16 42-14 55 4 10 15 5 35-11 45-17 10-38 4-47-11"
            fill="none"
            stroke="#9f9a90"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.7"
          />
          <path
            d="M317 205c12-9 26-7 34 3"
            fill="none"
            stroke="#f4f0e8"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.7"
          />
        </g>

        {/* Ears and pearl earrings */}
        <ellipse cx="156" cy="296" rx="15" ry="24" fill="#e4ad8f" />
        <ellipse cx="324" cy="296" rx="15" ry="24" fill="#dca385" />
        <circle cx="154" cy="321" r="6.2" fill="#fbf3e4" stroke="#c49c55" strokeWidth="1.6" />
        <circle cx="326" cy="321" r="6.2" fill="#fbf3e4" stroke="#c49c55" strokeWidth="1.6" />
        <circle cx="152.2" cy="319" r="1.8" fill="#ffffff" />

        {/* Face */}
        <path
          d="M240 176c61 0 88 52 88 112 0 62-35 106-88 106s-88-44-88-106c0-60 27-112 88-112Z"
          fill={`url(#${p("skin")})`}
        />
        {/* Soft face shading */}
        <path
          d="M304 226c18 32 18 86-2 126-17 34-42 50-74 50 52 0 100-42 100-114 0-24-8-46-24-62Z"
          fill="#c88f74"
          opacity="0.23"
        />
        <ellipse cx="196" cy="326" rx="22" ry="15" fill="#df8d7d" opacity="0.22" />
        <ellipse cx="284" cy="326" rx="22" ry="15" fill="#df8d7d" opacity="0.22" />
        <ellipse cx="240" cy="372" rx="25" ry="10" fill="#d5947b" opacity="0.22" />

        {/* Hair swept back from the forehead */}
        <path
          d="M151 288c-10-68 24-136 92-139 64-3 102 48 91 130-5-27-15-51-34-69-29 19-77 22-117 11-11 18-24 36-32 67Z"
          fill={`url(#${p("hair")})`}
        />
        <path
          d="M160 264c12-42 42-74 87-84-40 19-65 50-75 94Z"
          fill="#f4f0e8"
          opacity="0.7"
        />
        <path
          d="M290 184c24 18 39 48 42 83 4-43-10-79-42-98Z"
          fill="#a9a399"
          opacity="0.6"
        />
        <path
          d="M214 186c25-8 51-10 79-2M186 206c16-11 33-17 51-21M309 229c8 18 12 38 13 57"
          fill="none"
          stroke="#9f9a90"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.6"
        />
        {/* Loose silver wisps at the temples */}
        <path
          d="M163 254c-9 24-10 48-5 72M317 254c9 22 10 44 6 66"
          fill="none"
          stroke="#e9e5dc"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.8"
        />

        {/* Forehead and expression lines, kept gentle */}
        <g fill="none" stroke="#c58f78" strokeLinecap="round">
          <path d="M208 228c20-6 44-6 64 0" strokeWidth="2" opacity="0.5" />
          <path d="M214 240c17-4 36-4 52 0" strokeWidth="1.8" opacity="0.4" />
          <path d="M190 321c-9 11-11 24-6 36M290 321c9 11 11 24 6 36" strokeWidth="2.2" opacity="0.55" />
          <path d="M198 382c8 4 15 5 22 3M282 382c-8 4-15 5-22 3" strokeWidth="1.8" opacity="0.35" />
        </g>

        {/* Eyebrows */}
        <path
          d="M184 268c13-11 32-12 46-3M250 265c14-9 33-8 46 3"
          fill="none"
          stroke="#91887d"
          strokeWidth="5"
          strokeLinecap="round"
        />

        {/* Eyes */}
        <g>
          <path d="M191 291c8-9 22-9 30 0-8 8-22 8-30 0Z" fill="#fdf7ee" />
          <path d="M259 291c8-9 22-9 30 0-8 8-22 8-30 0Z" fill="#fdf7ee" />
          <circle cx="206" cy="291" r="6.2" fill="#4c5a4c" />
          <circle cx="274" cy="291" r="6.2" fill="#4c5a4c" />
          <circle cx="206" cy="291" r="3" fill="#232b24" />
          <circle cx="274" cy="291" r="3" fill="#232b24" />
          <circle cx="208" cy="289" r="1.7" fill="#ffffff" />
          <circle cx="276" cy="289" r="1.7" fill="#ffffff" />
          <path
            d="M190 291c9-10 23-10 31-1M259 290c9-9 23-9 31 1"
            fill="none"
            stroke="#5e5044"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M194 306c8 5 17 5 25 1M261 307c8 4 17 4 25-1"
            fill="none"
            stroke="#c28b74"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.7"
          />
        </g>

        {/* Glasses */}
        <g>
          <ellipse
            cx="206"
            cy="293"
            rx="32"
            ry="27"
            fill="#fff8ea"
            fillOpacity="0.12"
            stroke="#70563e"
            strokeWidth="3.6"
          />
          <ellipse
            cx="274"
            cy="293"
            rx="32"
            ry="27"
            fill="#fff8ea"
            fillOpacity="0.12"
            stroke="#70563e"
            strokeWidth="3.6"
          />
          <path
            d="M238 291c2-5 7-5 9 0M174 288l-20-3M306 288l20-3"
            fill="none"
            stroke="#70563e"
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <path
            d="M186 282c5-8 15-12 25-11M254 282c5-8 15-12 25-11"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.6"
            strokeLinecap="round"
            opacity="0.45"
          />
        </g>

        {/* Nose */}
        <path
          d="M241 295c-3 12-8 22-13 28-3 4-1 8 5 9 5 1 10 0 14-2"
          fill="none"
          stroke="#b57d65"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M229 327c5 3 12 4 18 2"
          fill="none"
          stroke="#a66f59"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.8"
        />

        {/* Smile */}
        <path
          d="M211 343c8 11 19 16 29 16s21-5 29-16c-9 6-19 8-29 8s-20-2-29-8Z"
          fill="#b96960"
        />
        <path
          d="M210 343c9 10 20 14 30 14s21-4 30-14"
          fill="none"
          stroke="#8e4f49"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M224 359c10 4 22 4 32 0"
          fill="none"
          stroke="#d18c80"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.8"
        />
        <path
          d="M207 337c-3 4-4 8-3 12M273 337c3 4 4 8 3 12"
          fill="none"
          stroke="#b37e68"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.65"
        />

        {/* Enamel sweet-pea brooch on the cardigan */}
        <g transform="translate(326 468)">
          <path d="M-2 12c-1 12 2 22 6 30" fill="none" stroke="#4f705d" strokeWidth="3" strokeLinecap="round" />
          <path d="M4 26c8-5 14-13 16-23-10 3-16 11-16 23Z" fill="#7e9c84" />
          <g fill="#e9a6a0">
            <ellipse cx="-9" cy="-7" rx="9" ry="6.5" transform="rotate(-30 -9 -7)" />
            <ellipse cx="8" cy="-8" rx="9" ry="6.5" transform="rotate(25 8 -8)" />
            <ellipse cx="0" cy="6" rx="9" ry="6.5" />
          </g>
          <circle cx="0" cy="-2" r="3.4" fill="#f0d7a2" stroke="#a67a43" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="15" fill="none" stroke="#b58a4e" strokeWidth="1.8" />
        </g>
      </g>

      {/* Arch outline and fine inner keyline */}
      <path
        d="M46 560V254C46 141 130 56 240 56s194 85 194 198v306"
        fill="none"
        stroke="#f9f1e4"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M56 551V254C56 146 136 66 240 66s184 80 184 188v297"
        fill="none"
        stroke="#d9b787"
        strokeOpacity="0.55"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
