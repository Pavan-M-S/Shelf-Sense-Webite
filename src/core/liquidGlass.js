/**
 * Platform-agnostic optical math and SVG displacement-map generators
 * for Apple-style Liquid Glass ray-bending refraction & chromatic caustics.
 */

export const GLASS_OPTICS_DEFAULTS = Object.freeze({
  lightAngleDeg: 215,
  spotXPercent: 22,
  spotYPercent: 14,
  causticShiftPx: 0,
});

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Computes light-ray angle, specular focal coordinates, and scroll shift
 * from normalized pointer coordinates [0..1] and page scroll progress [0..1].
 */
export function computeLightOptics({
  pointerX = 0.25,
  pointerY = 0.18,
  scrollProgress = 0,
} = {}) {
  const px = clamp(Number.isFinite(pointerX) ? pointerX : 0.25, 0, 1);
  const py = clamp(Number.isFinite(pointerY) ? pointerY : 0.18, 0, 1);
  const sp = clamp(Number.isFinite(scrollProgress) ? scrollProgress : 0, 0, 1);

  const dx = px - 0.5;
  const dy = py - 0.5;
  const pointerAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const scrollSweep = sp * 42;
  const rawAngle = (215 + pointerAngle * 0.22 + scrollSweep + 360) % 360;

  return {
    lightAngleDeg: Number(rawAngle.toFixed(1)),
    spotXPercent: Number((14 + px * 72).toFixed(1)),
    spotYPercent: Number((10 + py * 68).toFixed(1)),
    causticShiftPx: Number(((sp - 0.5) * 14).toFixed(1)),
  };
}

/**
 * Encodes an SVG string cleanly into a UTF-8 data URI for <feImage>.
 */
function encodeSvgDataUri(svgMarkup) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    svgMarkup.replace(/\s+/g, ' ').trim()
  )}`;
}

/**
 * Generates an X-axis bevel displacement map SVG data URI (Red channel only, G=0, B=0).
 * Neutral X (zero displacement) is rgb(128, 0, 0) in sRGB space.
 * Smooth curved bevel near the left/right boundaries bends light rays inward along edges.
 */
export function createHorizontalBevelMapUri({ bezelPercent = 12 } = {}) {
  const b = clamp(Number(bezelPercent) || 12, 4, 30);
  const rightStart = 100 - b;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs>
        <linearGradient id="gx" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="rgb(248,0,0)"/>
          <stop offset="${(b * 0.45).toFixed(2)}%" stop-color="rgb(184,0,0)"/>
          <stop offset="${b.toFixed(2)}%" stop-color="rgb(128,0,0)"/>
          <stop offset="${rightStart.toFixed(2)}%" stop-color="rgb(128,0,0)"/>
          <stop offset="${(rightStart + b * 0.55).toFixed(2)}%" stop-color="rgb(72,0,0)"/>
          <stop offset="100%" stop-color="rgb(8,0,0)"/>
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill="url(#gx)"/>
    </svg>
  `;
  return encodeSvgDataUri(svg);
}

/**
 * Generates a Y-axis bevel displacement map SVG data URI (Green channel only, R=0, B=0).
 * Neutral Y (zero displacement) is rgb(0, 128, 0) in sRGB space.
 * Smooth curved bevel near the top/bottom boundaries refracts light at glass lip curvature.
 */
export function createVerticalBevelMapUri({ bezelPercent = 16 } = {}) {
  const b = clamp(Number(bezelPercent) || 16, 4, 35);
  const bottomStart = 100 - b;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs>
        <linearGradient id="gy" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="rgb(0,248,0)"/>
          <stop offset="${(b * 0.45).toFixed(2)}%" stop-color="rgb(0,184,0)"/>
          <stop offset="${b.toFixed(2)}%" stop-color="rgb(0,128,0)"/>
          <stop offset="${bottomStart.toFixed(2)}%" stop-color="rgb(0,128,0)"/>
          <stop offset="${(bottomStart + b * 0.55).toFixed(2)}%" stop-color="rgb(0,72,0)"/>
          <stop offset="100%" stop-color="rgb(0,8,0)"/>
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill="url(#gy)"/>
    </svg>
  `;
  return encodeSvgDataUri(svg);
}

/**
 * Detects whether the current browser reliably renders SVG url(#...) inside CSS backdrop-filter.
 * Note: Firefox parses backdrop-filter: url(#...) as valid via CSS.supports(), but silently drops
 * the entire backdrop-filter pass when url(#...) is present, so we gate SVG backdrop-filter
 * cleanly to Blink/Chromium engines while rendering full optical bevel refraction in all browsers.
 */
export function detectRefractionEngine(nav = typeof navigator !== 'undefined' ? navigator : null) {
  const ua = (nav?.userAgent || '').toLowerCase();
  if (!ua) return 'optical';
  if (ua.includes('firefox') || ua.includes('gecko/')) {
    return 'gecko-optical';
  }
  if (ua.includes('chrome/') || ua.includes('chromium/') || ua.includes('edg/') || ua.includes('brave')) {
    return 'blink';
  }
  if (ua.includes('safari/')) {
    return 'webkit-optical';
  }
  return 'optical';
}
