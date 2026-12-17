import { cn } from "@/lib/utils";

/**
 * Stylised, fictional map used on marketing pages only. It does not depict a
 * real location or real airspace — it is labelled "Illustrative" wherever shown.
 */
export function MapIllustration({ className, showPath = true }: { className?: string; showPath?: boolean }) {
  return (
    <svg viewBox="0 0 640 420" className={cn("h-full w-full", className)} role="img" aria-label="Illustrative map showing a flight location, a restriction zone and a planned flight area">
      <defs>
        <pattern id="mi-grid" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M32 0H0V32" fill="none" stroke="#94a3b8" strokeOpacity="0.06" />
        </pattern>
        <radialGradient id="mi-vignette" cx="50%" cy="45%" r="70%">
          <stop offset="0.55" stopColor="#060a13" stopOpacity="0" />
          <stop offset="1" stopColor="#060a13" stopOpacity="0.85" />
        </radialGradient>
        <radialGradient id="mi-pin-glow">
          <stop offset="0" stopColor="#3d7cff" stopOpacity="0.45" />
          <stop offset="1" stopColor="#3d7cff" stopOpacity="0" />
        </radialGradient>
        <pattern id="mi-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="7" stroke="#fbbf24" strokeOpacity="0.22" strokeWidth="2" />
        </pattern>
      </defs>

      <rect width="640" height="420" fill="#09111f" />
      {/* land masses */}
      <path d="M0 250 C 80 230, 120 270, 190 255 S 300 210, 360 236 S 470 300, 540 280 S 610 250, 640 262 V420 H0Z" fill="#0c1729" />
      <path d="M0 120 C 70 140, 140 96, 220 118 S 340 150, 400 120 S 520 70, 640 96 V0 H0Z" fill="#0b1526" />
      {/* water */}
      <path d="M-10 300 C 90 286, 150 330, 250 316 S 420 290, 500 330 S 600 360, 660 348" fill="none" stroke="#1d4ed8" strokeOpacity="0.35" strokeWidth="10" strokeLinecap="round" />
      <path d="M-10 300 C 90 286, 150 330, 250 316 S 420 290, 500 330 S 600 360, 660 348" fill="none" stroke="#60a5fa" strokeOpacity="0.25" strokeWidth="1.2" />
      <rect width="640" height="420" fill="url(#mi-grid)" />

      {/* roads */}
      <g fill="none" stroke="#94a3b8" strokeLinecap="round">
        <path d="M0 196 C 120 190, 200 170, 300 182 S 480 214, 640 188" strokeOpacity="0.18" strokeWidth="2.2" />
        <path d="M210 0 C 220 90, 250 160, 262 230 S 300 360, 290 420" strokeOpacity="0.14" strokeWidth="1.6" />
        <path d="M430 0 C 420 80, 450 140, 470 200 S 520 320, 560 420" strokeOpacity="0.1" strokeWidth="1.2" />
        <path d="M60 60 L 180 140 L 250 150" strokeOpacity="0.08" strokeWidth="1" />
        <path d="M330 260 L 420 380" strokeOpacity="0.08" strokeWidth="1" />
      </g>
      {/* settlement blocks */}
      <g fill="#94a3b8" fillOpacity="0.07">
        <rect x="284" y="196" width="22" height="14" rx="2" />
        <rect x="310" y="200" width="16" height="18" rx="2" />
        <rect x="290" y="214" width="14" height="12" rx="2" />
        <rect x="330" y="190" width="20" height="12" rx="2" />
        <rect x="270" y="228" width="18" height="10" rx="2" />
      </g>

      {/* controlled airspace boundary */}
      <path d="M380 -10 L 660 -10 L 660 230 C 600 250, 520 200, 470 150 S 400 40, 380 -10Z" fill="#3d7cff" fillOpacity="0.05" stroke="#3d7cff" strokeOpacity="0.55" strokeDasharray="6 5" />
      <text x="560" y="40" fill="#8fb3ff" fontSize="10.5" fontFamily="var(--font-geist-mono)" letterSpacing="0.06em">CONTROLLED AIRSPACE</text>

      {/* aerodrome FRZ */}
      <g transform="translate(520 120)">
        <circle r="78" fill="url(#mi-hatch)" stroke="#fbbf24" strokeOpacity="0.7" strokeWidth="1.2" />
        <rect x="-36" y="-4" width="72" height="8" rx="2" fill="#cbd5e1" fillOpacity="0.35" transform="rotate(-24)" />
        <text x="-40" y="98" fill="#fbbf24" fontSize="10.5" fontFamily="var(--font-geist-mono)" letterSpacing="0.06em">AERODROME FRZ</text>
      </g>

      {/* planned flight area */}
      <g transform="translate(250 268)">
        <circle r="70" fill="url(#mi-pin-glow)" />
        <circle r="54" fill="#3d7cff" fillOpacity="0.06" stroke="#3d7cff" strokeOpacity="0.8" strokeWidth="1.2" />
        <circle r="54" fill="none" stroke="#2dd4ee" strokeOpacity="0.35" strokeWidth="6" strokeDasharray="1 10" />
        {showPath && (
          <path d="M-34 -18 L 22 -32 L 38 10 L -12 34 Z" fill="none" stroke="#2dd4ee" strokeWidth="1.6" strokeLinejoin="round" strokeDasharray="4 4" />
        )}
        <circle r="7" fill="#3d7cff" stroke="white" strokeWidth="2.5" />
        <g transform="translate(64 -48)">
          <rect x="0" y="-12" width="118" height="22" rx="6" fill="#0e1625" stroke="#94a3b8" strokeOpacity="0.25" />
          <text x="9" y="3" fill="#c4cddb" fontSize="10.5" fontFamily="var(--font-geist-mono)">Survey area · 60 m</text>
        </g>
      </g>

      {/* wind indicator */}
      <g transform="translate(60 360)">
        <circle r="22" fill="#0e1625" stroke="#94a3b8" strokeOpacity="0.2" />
        <path d="M0 -13 L 5 4 L 0 1 L -5 4 Z" fill="#2dd4ee" transform="rotate(235)" />
        <text x="32" y="-2" fill="#c4cddb" fontSize="11" fontFamily="var(--font-geist-mono)">WIND</text>
        <text x="32" y="12" fill="#8b97ab" fontSize="10" fontFamily="var(--font-geist-mono)">illustrative</text>
      </g>

      {/* scale bar */}
      <g transform="translate(470 392)" fontFamily="var(--font-geist-mono)" fontSize="10" fill="#8b97ab">
        <path d="M0 0 H120 M0 -4 V4 M60 -3 V3 M120 -4 V4" stroke="#8b97ab" strokeOpacity="0.6" />
        <text x="0" y="-9">0</text>
        <text x="108" y="-9">1 km</text>
      </g>

      <rect width="640" height="420" fill="url(#mi-vignette)" />
    </svg>
  );
}
