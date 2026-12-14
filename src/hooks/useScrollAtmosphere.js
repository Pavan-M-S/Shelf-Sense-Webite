import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export const ATMOSPHERE_ZONES = {
  'zone-a': {
    id: 'zone-a',
    label: 'Cyber-Library Void',
    bgColor: '#04080a',
    auroraA: 'rgba(0, 240, 255, 0.14)',
    auroraB: 'rgba(52, 211, 153, 0.11)',
    glassBgTint: 'rgba(0, 240, 255, 0.085)',
    glassBorder: 'rgba(130, 248, 255, 0.22)',
    glassGlow: 'rgba(0, 240, 255, 0.24)',
    gridOpacity: 0.03,
    pcbOpacity: 0.02,
  },
  'zone-b': {
    id: 'zone-b',
    label: 'Deep Midnight Slate',
    bgColor: '#07111a',
    auroraA: 'rgba(56, 189, 248, 0.14)',
    auroraB: 'rgba(14, 165, 233, 0.10)',
    glassBgTint: 'rgba(56, 189, 248, 0.085)',
    glassBorder: 'rgba(147, 217, 255, 0.21)',
    glassGlow: 'rgba(56, 189, 248, 0.22)',
    gridOpacity: 0.08,
    pcbOpacity: 0.01,
  },
  'zone-c': {
    id: 'zone-c',
    label: 'Bioluminescent Teal-Indigo',
    bgColor: '#06161e',
    auroraA: 'rgba(52, 211, 153, 0.15)',
    auroraB: 'rgba(16, 185, 129, 0.12)',
    glassBgTint: 'rgba(52, 211, 153, 0.09)',
    glassBorder: 'rgba(110, 231, 183, 0.22)',
    glassGlow: 'rgba(52, 211, 153, 0.24)',
    gridOpacity: 0.04,
    pcbOpacity: 0.03,
  },
  'zone-d': {
    id: 'zone-d',
    label: 'Warm Obsidian-Graphite',
    bgColor: '#080c12',
    auroraA: 'rgba(99, 102, 241, 0.11)',
    auroraB: 'rgba(52, 211, 153, 0.09)',
    glassBgTint: 'rgba(165, 180, 252, 0.075)',
    glassBorder: 'rgba(199, 210, 254, 0.18)',
    glassGlow: 'rgba(99, 102, 241, 0.20)',
    gridOpacity: 0.02,
    pcbOpacity: 0.08,
  },
};

/**
 * Scroll-zone background & adaptive Liquid Glass tint controller.
 * Shifts backdrop hues, blueprint/PCB overlays, and CSS glass variables smoothly
 * at 60fps via IntersectionObserver + requestAnimationFrame scroll progress.
 *
 * @param {{ activeRatio?: number, enabled?: boolean }} [options]
 */
export function useScrollAtmosphere(options = {}) {
  const { activeRatio = 1, enabled = true } = options;

  const [activeZone, setActiveZone] = useState('zone-a');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [parallaxOffset, setParallaxOffset] = useState(0);

  const sectionRefs = useRef(new Map());
  const rafRef = useRef(null);

  const registerSection = useCallback((zoneId) => (el) => {
    if (el) {
      sectionRefs.current.set(zoneId, el);
    } else {
      sectionRefs.current.delete(zoneId);
    }
  }, []);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      setActiveZone('zone-a');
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

      // Determine active zone by proximity to viewport center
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
  }, [enabled]);

  const zoneStyles = useMemo(() => {
    const base = ATMOSPHERE_ZONES[activeZone] || ATMOSPHERE_ZONES['zone-a'];

    // Zone C dynamically shifts hue slightly based on live available vs unavailable books ratio
    if (activeZone === 'zone-c') {
      const clamped = Math.min(Math.max(activeRatio, 0), 1);
      const lowAvailability = clamped < 0.6;
      return {
        ...base,
        bgColor: lowAvailability ? '#091620' : '#06161e',
        auroraA: lowAvailability
          ? 'rgba(245, 158, 11, 0.14)'
          : 'rgba(52, 211, 153, 0.16)',
        auroraB: lowAvailability
          ? 'rgba(0, 240, 255, 0.12)'
          : 'rgba(10, 147, 150, 0.14)',
        glassBgTint: lowAvailability
          ? 'rgba(251, 191, 36, 0.08)'
          : 'rgba(52, 211, 153, 0.09)',
        glassBorder: lowAvailability
          ? 'rgba(252, 211, 77, 0.22)'
          : 'rgba(110, 231, 183, 0.22)',
        glassGlow: lowAvailability
          ? 'rgba(245, 158, 11, 0.24)'
          : 'rgba(52, 211, 153, 0.24)',
      };
    }

    return base;
  }, [activeRatio, activeZone]);

  const cssVariables = useMemo(
    () => ({
      '--zone-bg': zoneStyles.bgColor,
      '--zone-aurora-a': zoneStyles.auroraA,
      '--zone-aurora-b': zoneStyles.auroraB,
      '--glass-bg-tint': zoneStyles.glassBgTint,
      '--glass-accent-border': zoneStyles.glassBorder,
      '--glass-glow': zoneStyles.glassGlow,
      '--zone-grid-opacity': String(zoneStyles.gridOpacity),
      '--zone-pcb-opacity': String(zoneStyles.pcbOpacity),
      '--parallax-x': `${-Math.min(parallaxOffset, 420)}px`,
    }),
    [parallaxOffset, zoneStyles]
  );

  return {
    activeZone,
    scrollProgress,
    parallaxOffset,
    zoneStyles,
    cssVariables,
    registerSection,
  };
}
