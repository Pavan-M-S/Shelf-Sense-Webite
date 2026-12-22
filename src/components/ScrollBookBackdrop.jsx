import React from 'react';

/**
 * Fixed scroll-driven background illustration layer for ShelfSense.
 * Uses GPU-composited transforms (`translate3d`, `rotate`) tied to normalized `scrollProgress`
 * to drift books, RFID tag waves, WS2812B LED nodes, and ESP32 circuit motifs smoothly.
 */
export default function ScrollBookBackdrop({
  scrollProgress = 0,
  themeMode = 'dark',
}) {
  const p = Math.min(Math.max(scrollProgress, 0), 1);
  const isLight = themeMode === 'light';
  const strokeOpacity = isLight ? 0.14 : 0.16;

  // Smooth GPU parallax displacements driven by page scroll
  const leftBookY = Math.round(p * -260);
  const leftBookRot = (-8 + p * 18).toFixed(2);

  const rightOpenBookY = Math.round(p * -340);
  const rightOpenBookRot = (6 - p * 16).toFixed(2);

  const midStackY = Math.round(p * -190);
  const rfidChipY = Math.round(p * -290);
  const rfidRot = Math.round(p * 35);

  const activeLedIndex = Math.min(Math.floor(p * 12), 11);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* 0. Ambient Refractive Light Streams (visually bend & scatter through Liquid Glass overlays) */}
      <div
        className="absolute inset-x-[-10%] top-[10%] h-[340px] opacity-40"
        style={{
          transform: `translate3d(${Math.round((p - 0.5) * 48)}px, ${Math.round(p * -90)}px, 0) rotate(-7deg)`,
          background:
            'radial-gradient(58% 68% at 28% 45%, var(--zone-aurora-a), transparent 72%), radial-gradient(48% 64% at 74% 55%, var(--zone-aurora-b), transparent 74%)',
          willChange: 'transform',
        }}
      />

      {/* 1. Left Top-to-Mid Scrolling Tilted Hardcover Book */}
      <div
        className="hidden sm:block absolute top-[18%] left-[3%] w-28 md:w-36"
        style={{
          opacity: strokeOpacity,
          transform: `translate3d(0, ${leftBookY}px, 0) rotate(${leftBookRot}deg)`,
          willChange: 'transform',
        }}
      >
        <svg viewBox="0 0 120 140" className="w-full h-auto" fill="none">
          <rect
            x="16"
            y="14"
            width="84"
            height="112"
            rx="10"
            stroke="var(--theme-accent, #00f0ff)"
            strokeWidth="1.6"
          />
          <rect
            x="16"
            y="14"
            width="15"
            height="112"
            rx="4"
            fill="var(--theme-accent, #00f0ff)"
            fillOpacity="0.14"
          />
          <line
            x1="42"
            y1="38"
            x2="86"
            y2="38"
            stroke="var(--theme-accent, #00f0ff)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <line
            x1="42"
            y1="52"
            x2="76"
            y2="52"
            stroke="var(--theme-accent-2, #34d399)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Embedded RFID Chip Silhouette */}
          <rect
            x="48"
            y="78"
            width="34"
            height="24"
            rx="4"
            stroke="var(--theme-accent-2, #34d399)"
            strokeWidth="1.3"
          />
          <path
            d="M64 85C67 87.5 67 92.5 64 95M70 82C74 86 74 94 70 98"
            stroke="var(--theme-accent, #00f0ff)"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* 2. Right Upper-Mid Scrolling Open Book with Floating Pages */}
      <div
        className="hidden md:block absolute top-[46%] right-[4%] w-36 lg:w-44"
        style={{
          opacity: strokeOpacity,
          transform: `translate3d(0, ${rightOpenBookY}px, 0) rotate(${rightOpenBookRot}deg)`,
          willChange: 'transform',
        }}
      >
        <svg viewBox="0 0 160 120" className="w-full h-auto" fill="none">
          {/* Left Page */}
          <path
            d="M16 24 C42 18, 66 22, 80 30 L80 100 C66 92, 42 90, 16 96 Z"
            stroke="var(--theme-accent-2, #34d399)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Right Page */}
          <path
            d="M144 24 C118 18, 94 22, 80 30 L80 100 C94 92, 118 90, 144 96 Z"
            stroke="var(--theme-accent, #00f0ff)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Page Lines */}
          <line x1="28" y1="42" x2="68" y2="45" stroke="var(--theme-accent-2, #34d399)" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="28" y1="54" x2="66" y2="57" stroke="var(--theme-accent-2, #34d399)" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="28" y1="66" x2="62" y2="69" stroke="var(--theme-accent-2, #34d399)" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="92" y1="45" x2="132" y2="42" stroke="var(--theme-accent, #00f0ff)" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="94" y1="57" x2="132" y2="54" stroke="var(--theme-accent, #00f0ff)" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="114" cy="74" r="7" stroke="var(--theme-accent, #00f0ff)" strokeWidth="1.2" strokeDasharray="2 2" />
        </svg>
      </div>

      {/* 3. Lower-Left Stacked Library Books & Spatial Coordinate Badge */}
      <div
        className="hidden lg:block absolute top-[78%] left-[4%] w-36"
        style={{
          opacity: strokeOpacity * 0.9,
          transform: `translate3d(${Math.round(p * 32)}px, ${midStackY}px, 0)`,
          willChange: 'transform',
        }}
      >
        <svg viewBox="0 0 140 110" className="w-full h-auto" fill="none">
          {/* Stacked Books */}
          <rect x="18" y="68" width="104" height="22" rx="4" stroke="var(--theme-accent, #00f0ff)" strokeWidth="1.5" />
          <rect x="26" y="44" width="92" height="22" rx="4" stroke="var(--theme-accent-2, #34d399)" strokeWidth="1.5" />
          <rect x="22" y="20" width="84" height="22" rx="4" stroke="var(--theme-accent, #00f0ff)" strokeWidth="1.5" />
          <line x1="34" y1="79" x2="72" y2="79" stroke="var(--theme-accent, #00f0ff)" strokeWidth="1.4" />
          <line x1="40" y1="55" x2="82" y2="55" stroke="var(--theme-accent-2, #34d399)" strokeWidth="1.4" />
        </svg>
      </div>

      {/* 4. Right Mid-Lower Rotating 13.56 MHz RFID & ESP32 Node */}
      <div
        className="hidden xl:block absolute top-[82%] right-[6%] w-32"
        style={{
          opacity: strokeOpacity * 0.9,
          transform: `translate3d(0, ${rfidChipY}px, 0) rotate(${rfidRot}deg)`,
          willChange: 'transform',
        }}
      >
        <svg viewBox="0 0 120 120" className="w-full h-auto" fill="none">
          <circle cx="60" cy="60" r="46" stroke="var(--theme-accent, #00f0ff)" strokeWidth="1.2" strokeDasharray="5 4" />
          <circle cx="60" cy="60" r="30" stroke="var(--theme-accent-2, #34d399)" strokeWidth="1.2" />
          <rect x="44" y="44" width="32" height="32" rx="6" stroke="var(--theme-accent, #00f0ff)" strokeWidth="1.5" />
          <circle cx="60" cy="60" r="5" fill="var(--theme-accent-2, #34d399)" fillOpacity="0.4" />
        </svg>
      </div>

      {/* 5. Far-Right Vertical WS2812B LED Strip Scroll Progress Track */}
      <div className="hidden xl:flex fixed right-3 top-1/2 -translate-y-1/2 flex-col items-center gap-2 opacity-45">
        {Array.from({ length: 12 }).map((_, idx) => {
          const lit = idx <= activeLedIndex;
          return (
            <span
              key={idx}
              className="h-2 w-2 rounded-full transition-all duration-300"
              style={{
                backgroundColor: lit
                  ? idx % 2 === 0
                    ? 'var(--theme-accent, #00f0ff)'
                    : 'var(--theme-accent-2, #34d399)'
                  : isLight
                  ? 'rgba(15, 23, 42, 0.14)'
                  : 'rgba(255, 255, 255, 0.14)',
                boxShadow: lit ? '0 0 10px var(--theme-accent, #00f0ff)' : 'none',
                transform: idx === activeLedIndex ? 'scale(1.45)' : 'scale(1)',
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
