import React, { useEffect, useState } from 'react';
import {
  computeSnellDisplacementField,
  detectRefractionEngine,
} from '../core/liquidGlass.js';

/**
 * Element-matched single-pass Snell's Law refraction SVG filter for Blink/Chromium browsers.
 * Renders a rounded-rect SDF displacement map PNG sized to the exact target element dimensions
 * so edge refraction stays crisp without stretching or RGB-blend corruption.
 * Renders nothing on Gecko/Firefox where SVG url(#...) inside backdrop-filter is unsupported.
 */
export default function LiquidGlassSvgDefs({
  id = 'lg-snell-nav',
  targetRef,
  radius = 16,
  bezel = 14,
  thickness = 16,
  ior = 1.5,
  enabled = true,
}) {
  const [filterSpec, setFilterSpec] = useState(null);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || !targetRef?.current) {
      setFilterSpec(null);
      return undefined;
    }
    if (detectRefractionEngine() !== 'blink') {
      setFilterSpec(null);
      return undefined;
    }

    const el = targetRef.current;
    let rafId = null;

    const rebuild = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(Math.round(rect.width), 0);
      const h = Math.max(Math.round(rect.height), 0);
      if (w < 16 || h < 16) return;

      // Render at half resolution if very wide to keep memory tiny & smooth
      const ratio = w > 720 ? 0.5 : 1;
      const cw = Math.max(Math.round(w * ratio), 16);
      const ch = Math.max(Math.round(h * ratio), 16);

      const field = computeSnellDisplacementField({
        width: cw,
        height: ch,
        radius: radius * ratio,
        bezel: bezel * ratio,
        thickness: thickness * ratio,
        ior,
      });

      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.putImageData(new ImageData(field.data, cw, ch), 0, 0);

      setFilterSpec({
        width: w,
        height: h,
        scale: field.scale / ratio,
        href: canvas.toDataURL('image/png'),
      });
    };

    const scheduleRebuild = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        rebuild();
      });
    };

    scheduleRebuild();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleRebuild) : null;
    if (ro) ro.observe(el);

    return () => {
      if (ro) ro.disconnect();
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [bezel, enabled, ior, radius, targetRef, thickness]);

  if (!enabled || !filterSpec) return null;

  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      className="fixed top-0 left-0 pointer-events-none opacity-0"
      style={{ position: 'fixed', width: 0, height: 0, overflow: 'hidden' }}
    >
      <defs>
        <filter
          id={id}
          filterUnits="userSpaceOnUse"
          primitiveUnits="userSpaceOnUse"
          x="0"
          y="0"
          width={filterSpec.width}
          height={filterSpec.height}
          colorInterpolationFilters="sRGB"
        >
          <feImage
            href={filterSpec.href}
            x="0"
            y="0"
            width={filterSpec.width}
            height={filterSpec.height}
            preserveAspectRatio="none"
            result="snellMap"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="snellMap"
            scale={filterSpec.scale}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}
