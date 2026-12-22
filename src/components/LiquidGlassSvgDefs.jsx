import React, { useMemo } from 'react';
import {
  createHorizontalBevelMapUri,
  createVerticalBevelMapUri,
} from '../core/liquidGlass.js';

/**
 * Global zero-layout SVG filter definitions for Apple Liquid Glass optical refraction:
 * - `#lg-refract-card`: Convex beveled edge displacement + RGB chromatic dispersion (Chromium/Brave)
 * - `#lg-refract-pill`: High-curvature pill/navbar edge displacement (Chromium/Brave)
 * - `#lg-caustic-ray`: Refractive light-stream distortion for floating background caustics (All browsers incl. Firefox)
 */
export default function LiquidGlassSvgDefs() {
  const maps = useMemo(() => {
    return {
      cardX: createHorizontalBevelMapUri({ bezelPercent: 11 }),
      cardY: createVerticalBevelMapUri({ bezelPercent: 15 }),
      pillX: createHorizontalBevelMapUri({ bezelPercent: 14 }),
      pillY: createVerticalBevelMapUri({ bezelPercent: 26 }),
    };
  }, []);

  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      className="fixed top-0 left-0 pointer-events-none opacity-0"
      style={{ position: 'fixed', width: 0, height: 0, overflow: 'hidden' }}
    >
      <defs>
        {/* 1. Card Optical Refraction + Chromatic RGB Dispersion (Blink backdrop-filter) */}
        <filter
          id="lg-refract-card"
          x="-6%"
          y="-6%"
          width="112%"
          height="112%"
          colorInterpolationFilters="sRGB"
        >
          <feImage href={maps.cardX} x="0%" y="0%" width="100%" height="100%" preserveAspectRatio="none" result="xMap" />
          <feImage href={maps.cardY} x="0%" y="0%" width="100%" height="100%" preserveAspectRatio="none" result="yMap" />
          <feComposite in="xMap" in2="yMap" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="bevelMap" />

          {/* Slight RGB channel dispersion mimicking glass refractive index variance */}
          <feDisplacementMap in="SourceGraphic" in2="bevelMap" scale="26" xChannelSelector="R" yChannelSelector="G" result="dispRedSrc" />
          <feColorMatrix
            in="dispRedSrc"
            type="matrix"
            values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
            result="dispRed"
          />

          <feDisplacementMap in="SourceGraphic" in2="bevelMap" scale="22" xChannelSelector="R" yChannelSelector="G" result="dispGreenSrc" />
          <feColorMatrix
            in="dispGreenSrc"
            type="matrix"
            values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
            result="dispGreen"
          />

          <feDisplacementMap in="SourceGraphic" in2="bevelMap" scale="18" xChannelSelector="R" yChannelSelector="G" result="dispBlueSrc" />
          <feColorMatrix
            in="dispBlueSrc"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
            result="dispBlue"
          />

          <feBlend in="dispRed" in2="dispGreen" mode="screen" result="dispRG" />
          <feBlend in="dispRG" in2="dispBlue" mode="screen" />
        </filter>

        {/* 2. Pill / Navbar High-Curvature Bevel Refraction (Blink backdrop-filter) */}
        <filter
          id="lg-refract-pill"
          x="-8%"
          y="-8%"
          width="116%"
          height="116%"
          colorInterpolationFilters="sRGB"
        >
          <feImage href={maps.pillX} x="0%" y="0%" width="100%" height="100%" preserveAspectRatio="none" result="pxMap" />
          <feImage href={maps.pillY} x="0%" y="0%" width="100%" height="100%" preserveAspectRatio="none" result="pyMap" />
          <feComposite in="pxMap" in2="pyMap" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="pillBevel" />
          <feDisplacementMap in="SourceGraphic" in2="pillBevel" scale="18" xChannelSelector="R" yChannelSelector="G" />
        </filter>

        {/* 3. Foreground Caustic Ray-Bending Filter (Works in ALL browsers including Firefox) */}
        <filter
          id="lg-caustic-ray"
          x="-12%"
          y="-12%"
          width="124%"
          height="124%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.024" numOctaves="2" seed="7" result="waveField" />
          <feDisplacementMap in="SourceGraphic" in2="waveField" scale="22" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  );
}
