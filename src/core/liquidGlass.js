/**
 * Platform-agnostic optical math for Apple-style Liquid Glass.
 * Computes signed-distance-field (SDF) rounded-rectangle convex surface normals
 * and applies Snell's Law refraction to produce an accurate displacement field
 * (R = X offset, G = Y offset, centered at 128) for single-pass SVG feDisplacementMap.
 */

export const GLASS_OPTICS_DEFAULTS = Object.freeze({
  lightAngleDeg: 135,
  spotXPercent: 25,
  spotYPercent: 0,
  causticShiftPx: 0,
});

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Signed distance to a rounded rectangle centered at the origin.
 * Returns <= 0 inside the shape and > 0 outside.
 */
export function roundedRectSdf(px, py, halfW, halfH, radius) {
  const r = Math.min(Math.max(radius, 0), halfW, halfH);
  const qx = Math.abs(px) - (halfW - r);
  const qy = Math.abs(py) - (halfH - r);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return outside + inside - r;
}

/**
 * Apple squircle convex bezel profile: smooth continuous slope from edge (t=0) to flat core (t=1).
 * h(t) = (1 - (1 - t)^4)^(1/4)
 */
export function convexSquircleHeight(t) {
  const x = clamp(t, 0, 1);
  return Math.pow(1 - Math.pow(1 - x, 4), 0.25);
}

/**
 * Computes light-highlight coordinates from normalized pointer [0..1] and scroll [0..1].
 */
export function computeLightOptics({
  pointerX = 0.25,
  pointerY = 0.18,
  scrollProgress = 0,
} = {}) {
  const px = clamp(Number.isFinite(pointerX) ? pointerX : 0.25, 0, 1);
  const py = clamp(Number.isFinite(pointerY) ? pointerY : 0.18, 0, 1);
  const sp = clamp(Number.isFinite(scrollProgress) ? scrollProgress : 0, 0, 1);

  return {
    lightAngleDeg: Number((125 + (px - 0.5) * 32 + sp * 18).toFixed(1)),
    spotXPercent: Number((12 + px * 76).toFixed(1)),
    spotYPercent: Number((6 + py * 50).toFixed(1)),
    causticShiftPx: Number(((sp - 0.5) * 8).toFixed(1)),
  };
}

/**
 * Generates an RGBA Uint8ClampedArray displacement map matching exact element dimensions.
 * - Center flat region is exactly rgb(128, 128, 128) (zero distortion).
 * - Curved outer bezel bends rays inward according to Snell's Law (IOR air=1.0 -> glass=ior).
 * Returns `{ data, maxShift }` where `maxShift` is the pixel scale to pass to feDisplacementMap.
 */
export function computeSnellDisplacementField({
  width,
  height,
  radius = 16,
  bezel = 14,
  thickness = 18,
  ior = 1.5,
} = {}) {
  const w = Math.max(Math.round(width), 1);
  const h = Math.max(Math.round(height), 1);
  const safeBezel = Math.max(bezel, 1);
  const halfW = w / 2;
  const halfH = h / 2;
  const safeRadius = Math.min(Math.max(radius, 0), halfW, halfH);

  const rawX = new Float32Array(w * h);
  const rawY = new Float32Array(w * h);
  let maxMag = 0;

  // Precompute 1D Snell refraction shift along the bezel normal using central derivative
  const samples = 64;
  const shiftLut = new Float32Array(samples + 1);
  for (let i = 0; i <= samples; i++) {
    const t = i / samples; // 0 = outer edge, 1 = inner flat plateau
    if (t >= 1) {
      shiftLut[i] = 0;
      continue;
    }
    const eps = 0.005;
    const h0 = convexSquircleHeight(Math.max(0, t - eps));
    const h1 = convexSquircleHeight(Math.min(1, t + eps));
    const slope = (h1 - h0) / (2 * eps); // dh/dt (>= 0)
    const thetaI = Math.atan(slope * (thickness / safeBezel));
    const sinThetaR = Math.sin(thetaI) / Math.max(ior, 1.01);
    const thetaR = Math.asin(clamp(sinThetaR, -1, 1));
    // Positive shift samples slightly inward toward center (convex magnification)
    const disp = thickness * (Math.tan(thetaI) - Math.tan(thetaR));
    shiftLut[i] = disp;
    if (Math.abs(disp) > maxMag) maxMag = Math.abs(disp);
  }

  // Clamp scale so subtle optical refraction never scrambles text behind the bar
  const effectiveMax = maxMag > 0.001 ? maxMag : 1;

  for (let y = 0; y < h; y++) {
    const py = y + 0.5 - halfH;
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - halfW;
      const d = roundedRectSdf(px, py, halfW, halfH, safeRadius);
      const idx = y * w + x;
      const distInside = -d;

      if (distInside <= 0 || distInside >= safeBezel) {
        rawX[idx] = 0;
        rawY[idx] = 0;
        continue;
      }

      // Compute outward SDF gradient (surface normal) via tiny finite difference
      const e = 0.5;
      const gx =
        roundedRectSdf(px + e, py, halfW, halfH, safeRadius) -
        roundedRectSdf(px - e, py, halfW, halfH, safeRadius);
      const gy =
        roundedRectSdf(px, py + e, halfW, halfH, safeRadius) -
        roundedRectSdf(px, py - e, halfW, halfH, safeRadius);
      const glen = Math.hypot(gx, gy) || 1;
      const nx = gx / glen;
      const ny = gy / glen;

      const t = distInside / safeBezel;
      const lutIdx = clamp(Math.round(t * samples), 0, samples);
      const shift = shiftLut[lutIdx];

      // Pull samples slightly inward (-normal direction = toward center)
      rawX[idx] = (-nx * shift) / effectiveMax;
      rawY[idx] = (-ny * shift) / effectiveMax;
    }
  }

  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    data[o] = clamp(Math.round(128 + rawX[i] * 127), 0, 255);
    data[o + 1] = clamp(Math.round(128 + rawY[i] * 127), 0, 255);
    data[o + 2] = 128;
    data[o + 3] = 255;
  }

  // Keep subtle displacement scale capped at a tasteful Apple-like bend
  const scale = Number(Math.min(Math.max(effectiveMax * 1.15, 0), 22).toFixed(2));
  return { width: w, height: h, data, scale };
}

/**
 * Detects whether SVG url(#...) inside CSS backdrop-filter renders reliably.
 * Firefox accepts url(#...) in CSS.supports() but drops the entire backdrop-filter pass.
 */
export function detectRefractionEngine(
  nav = typeof navigator !== 'undefined' ? navigator : null
) {
  const ua = (nav?.userAgent || '').toLowerCase();
  if (!ua) return 'optical';
  if (ua.includes('firefox') || ua.includes('gecko/')) {
    return 'gecko-optical';
  }
  if (
    ua.includes('chrome/') ||
    ua.includes('chromium/') ||
    ua.includes('edg/') ||
    ua.includes('brave')
  ) {
    return 'blink';
  }
  if (ua.includes('safari/')) {
    return 'webkit-optical';
  }
  return 'optical';
}
