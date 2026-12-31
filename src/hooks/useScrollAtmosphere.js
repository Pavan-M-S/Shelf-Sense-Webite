import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { mixHexColors } from '../core/devicePerformance.js';
import {
  GLASS_OPTICS_DEFAULTS,
  computeLightOptics,
  detectRefractionEngine,
} from '../core/liquidGlass.js';
import { getThemeById, THEME_MODES } from '../core/themes.js';

export const ATMOSPHERE_ZONES = {
  'zone-a': {
    id: 'zone-a',
    label: 'Cyber-Library Void',
    bgColor: '#04080a',
    lightBgColor: '#eef6ff',
    gridOpacity: 0.03,
    pcbOpacity: 0.02,
  },
  'zone-b': {
    id: 'zone-b',
    label: 'Deep Midnight Slate',
    bgColor: '#07111a',
    lightBgColor: '#e8f2fc',
    gridOpacity: 0.08,
    pcbOpacity: 0.01,
  },
  'zone-c': {
    id: 'zone-c',
    label: 'Bioluminescent Teal-Indigo',
    bgColor: '#06161e',
    lightBgColor: '#eaf8f4',
    gridOpacity: 0.04,
    pcbOpacity: 0.03,
  },
  'zone-d': {
    id: 'zone-d',
    label: 'Warm Obsidian-Graphite',
    bgColor: '#080c12',
    lightBgColor: '#f2f5fb',
    gridOpacity: 0.02,
    pcbOpacity: 0.08,
  },
};

/**
 * Scroll-zone background & adaptive Liquid Glass tint controller.
 * Combines the user's selected Dark/Light color theme with scroll-zone shifts
 * at 60fps via IntersectionObserver + requestAnimationFrame scroll progress.
 */
export function useScrollAtmosphere(options = {}) {
  const {
    activeRatio = 1,
    enabled = true,
    themeMode = THEME_MODES.DARK,
    themeId = 'cyber-cyan',
    enablePointerHighlights = true,
    enableScrollParallax = true,
  } = options;

  const [activeZone, setActiveZone] = useState('zone-a');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [parallaxOffset, setParallaxOffset] = useState(0);

  const sectionRefs = useRef(new Map());
  const rafRef = useRef(null);
  const pointerRef = useRef({ x: 0.25, y: 0.18 });
  const pointerRafRef = useRef(null);

  const registerSection = useCallback((zoneId) => (el) => {
    if (el) {
      sectionRefs.current.set(zoneId, el);
    } else {
      sectionRefs.current.delete(zoneId);
    }
  }, []);

  // Detect browser refraction engine once and stream live light-bending angles on pointer/scroll
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return undefined;

    document.documentElement.dataset.refractEngine = detectRefractionEngine();

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const applyOpticsVars = (sp = 0) => {
      const optics = computeLightOptics({
        pointerX: pointerRef.current.x,
        pointerY: pointerRef.current.y,
        scrollProgress: sp,
      });
      const rootStyle = document.documentElement.style;
      rootStyle.setProperty('--lg-angle', `${optics.lightAngleDeg}deg`);
      rootStyle.setProperty('--lg-spot-x', `${optics.spotXPercent}%`);
      rootStyle.setProperty('--lg-spot-y', `${optics.spotYPercent}%`);
      rootStyle.setProperty('--lg-caustic-shift', `${optics.causticShiftPx}px`);
    };

    applyOpticsVars(0);
    if (prefersReducedMotion || !enablePointerHighlights) return undefined;

    const handlePointerMove = (e) => {
      const vw = Math.max(window.innerWidth, 1);
      const vh = Math.max(window.innerHeight, 1);
      pointerRef.current = {
        x: Math.min(Math.max(e.clientX / vw, 0), 1),
        y: Math.min(Math.max(e.clientY / vh, 0), 1),
      };
      if (pointerRafRef.current !== null) return;
      pointerRafRef.current = window.requestAnimationFrame(() => {
        pointerRafRef.current = null;
        const docH = Math.max(
          document.documentElement.scrollHeight - window.innerHeight,
          1
        );
        const curScroll = Math.min(Math.max((window.scrollY || 0) / docH, 0), 1);
        applyOpticsVars(curScroll);
      });
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (pointerRafRef.current !== null) {
        window.cancelAnimationFrame(pointerRafRef.current);
        pointerRafRef.current = null;
      }
    };
  }, [enablePointerHighlights]);

  useEffect(() => {
    if (!enabled || !enableScrollParallax || typeof window === 'undefined') {
      setActiveZone('zone-a');
      setScrollProgress(0);
      setParallaxOffset(0);
      return undefined;
    }

    const updateFromScroll = () => {
      rafRef.current = null;
      const docHeight = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1
      );
      const y = window.scrollY || window.pageYOffset || 0;
      const progress = Math.min(Math.max(y / docHeight, 0), 1);
      setScrollProgress(progress);
      setParallaxOffset(Math.round(y * 0.18));

      if (enablePointerHighlights) {
        const optics = computeLightOptics({
          pointerX: pointerRef.current.x,
          pointerY: pointerRef.current.y,
          scrollProgress: progress,
        });
        document.documentElement.style.setProperty('--lg-angle', `${optics.lightAngleDeg}deg`);
        document.documentElement.style.setProperty('--lg-caustic-shift', `${optics.causticShiftPx}px`);
      }

      const viewportMid = window.innerHeight * 0.42;
      let chosenZone = 'zone-a';
      let bestDistance = Infinity;

      for (const [zoneId, el] of sectionRefs.current.entries()) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= viewportMid && rect.bottom >= viewportMid) {
          chosenZone = zoneId;
          bestDistance = 0;
          break;
        }
        const dist = Math.min(
          Math.abs(rect.top - viewportMid),
          Math.abs(rect.bottom - viewportMid)
        );
        if (dist < bestDistance) {
          bestDistance = dist;
          chosenZone = zoneId;
        }
      }
      setActiveZone(chosenZone);
    };

    const handleScroll = () => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(updateFromScroll);
    };

    updateFromScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, [enabled, enablePointerHighlights, enableScrollParallax]);

  const activeTheme = useMemo(
    () => getThemeById(themeMode, themeId),
    [themeMode, themeId]
  );

  const zoneStyles = useMemo(() => {
    const base = ATMOSPHERE_ZONES[activeZone] || ATMOSPHERE_ZONES['zone-a'];
    const isLight = themeMode === THEME_MODES.LIGHT;

    // Derive Zone B / C / D backgrounds using pure-JS hex mixing so older browsers without
    // color-mix() support (Chrome < 111, iOS < 16.2, Firefox < 113) render every theme accurately.
    const bgColor =
      !enabled || activeZone === 'zone-a'
        ? activeTheme.bg
        : activeZone === 'zone-b'
        ? mixHexColors(activeTheme.bg, activeTheme.accent, isLight ? 0.94 : 0.93)
        : activeZone === 'zone-c'
        ? activeRatio < 0.6
          ? mixHexColors(activeTheme.bg, activeTheme.accent2, isLight ? 0.9 : 0.89)
          : mixHexColors(activeTheme.bg, activeTheme.accent2, isLight ? 0.92 : 0.91)
        : mixHexColors(activeTheme.bg, activeTheme.accent, isLight ? 0.95 : 0.95);

    const svgSurface = isLight
      ? mixHexColors(activeTheme.bg, '#ffffff', 0.78)
      : mixHexColors(activeTheme.bg, activeTheme.accent, 0.82);
    const svgSurfaceAlt = isLight
      ? mixHexColors(activeTheme.bg, activeTheme.accent2, 0.86)
      : mixHexColors(activeTheme.bg, activeTheme.accent2, 0.82);

    return {
      ...base,
      bgColor,
      colorScheme: isLight ? 'light' : 'dark',
      auroraA: activeTheme.auroraA,
      auroraB: activeTheme.auroraB,
      glassBgTint: activeTheme.glassTint,
      glassBorder: activeTheme.glassBorder,
      glassGlow: activeTheme.glassGlow,
      accent: activeTheme.accent,
      accent2: activeTheme.accent2,
      accentInk: activeTheme.accentInk,
      onAccent: activeTheme.onAccent || (isLight ? '#ffffff' : '#031015'),
      svgSurface,
      svgSurfaceAlt,
      svgInk: isLight ? '#0f172a' : '#f1f5f9',
      svgMuted: isLight ? '#475569' : '#94a3b8',
      svgIdle: isLight ? 'rgba(15, 23, 42, 0.22)' : '#334155',
    };
  }, [activeRatio, activeTheme, activeZone, enabled, themeMode]);

  const cssVariables = useMemo(
    () => ({
      '--theme-color-scheme': zoneStyles.colorScheme,
      '--zone-bg': zoneStyles.bgColor,
      '--zone-aurora-a': zoneStyles.auroraA,
      '--zone-aurora-b': zoneStyles.auroraB,
      '--glass-bg-tint': zoneStyles.glassBgTint,
      '--glass-accent-border': zoneStyles.glassBorder,
      '--glass-glow': zoneStyles.glassGlow,
      '--theme-accent': zoneStyles.accent,
      '--theme-accent-2': zoneStyles.accent2,
      '--theme-accent-ink': zoneStyles.accentInk,
      '--theme-on-accent': zoneStyles.onAccent,
      '--theme-svg-surface': zoneStyles.svgSurface,
      '--theme-svg-surface-alt': zoneStyles.svgSurfaceAlt,
      '--theme-svg-ink': zoneStyles.svgInk,
      '--theme-svg-muted': zoneStyles.svgMuted,
      '--theme-svg-idle': zoneStyles.svgIdle,
      '--zone-grid-opacity': String(zoneStyles.gridOpacity),
      '--zone-pcb-opacity': String(zoneStyles.pcbOpacity),
      '--parallax-x': `${-Math.min(parallaxOffset, 420)}px`,
      '--lg-angle': `${GLASS_OPTICS_DEFAULTS.lightAngleDeg}deg`,
      '--lg-spot-x': `${GLASS_OPTICS_DEFAULTS.spotXPercent}%`,
      '--lg-spot-y': `${GLASS_OPTICS_DEFAULTS.spotYPercent}%`,
    }),
    [parallaxOffset, zoneStyles]
  );

  return {
    activeZone,
    activeTheme,
    scrollProgress,
    parallaxOffset,
    zoneStyles,
    cssVariables,
    registerSection,
  };
}
