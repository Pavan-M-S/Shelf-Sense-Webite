/**
 * Adaptive device, OS/browser version, and feature-detection performance engine.
 * Combines CSS/feature support + hardware hints + OS/browser version safety net
 * to assign a smooth tier (`full` | `balanced` | `lite`) and compute scaled
 * blur/animation settings for Web React and future React Native clients.
 * Pure, DOM-free module (safe in Vitest/Node via optional `env` injection).
 */

export const PERF_TIERS = Object.freeze({
  FULL: 'full',
  BALANCED: 'balanced',
  LITE: 'lite',
});

export const PERF_MODES = Object.freeze({
  AUTO: 'auto',
  FULL: 'full',
  BALANCED: 'balanced',
  LITE: 'lite',
});

export const PERF_MODE_LIST = Object.freeze([
  PERF_MODES.AUTO,
  PERF_MODES.FULL,
  PERF_MODES.BALANCED,
  PERF_MODES.LITE,
]);

export const DEFAULT_ADMIN_PERF_CONFIG = Object.freeze({
  defaultMode: PERF_MODES.AUTO,
  blurIntensity: 100, // 0..100 %
  animationIntensity: 100, // 0..100 %
  enableBackdropBlur: true,
  enableSnellRefraction: true,
  enableScrollParallax: true,
  enablePointerHighlights: true,
  enableScrollReveal: true,
  updatedAt: null,
});

const TIER_SCALES = {
  [PERF_TIERS.FULL]: {
    blurScale: 1,
    animScale: 1,
    allowSnell: true,
    allowParallax: true,
    allowPointer: true,
  },
  [PERF_TIERS.BALANCED]: {
    blurScale: 0.45,
    animScale: 0.65,
    allowSnell: false,
    allowParallax: true,
    allowPointer: false,
  },
  [PERF_TIERS.LITE]: {
    blurScale: 0,
    animScale: 0,
    allowSnell: false,
    allowParallax: false,
    allowPointer: false,
  },
};

function clampNumber(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(Math.round(n), min), max);
}

function parseVersionNumber(raw) {
  if (!raw) return null;
  const cleaned = String(raw).replace(/_/g, '.');
  const m = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return Number.isFinite(n) ? n : null;
}

/**
 * Validates and normalizes an Admin performance configuration (from Firestore or UI).
 */
export function sanitizeAdminPerfConfig(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const modeRaw = String(src.defaultMode ?? DEFAULT_ADMIN_PERF_CONFIG.defaultMode).toLowerCase();
  const defaultMode = PERF_MODE_LIST.includes(modeRaw)
    ? modeRaw
    : DEFAULT_ADMIN_PERF_CONFIG.defaultMode;

  return {
    defaultMode,
    blurIntensity: clampNumber(
      src.blurIntensity,
      0,
      100,
      DEFAULT_ADMIN_PERF_CONFIG.blurIntensity
    ),
    animationIntensity: clampNumber(
      src.animationIntensity,
      0,
      100,
      DEFAULT_ADMIN_PERF_CONFIG.animationIntensity
    ),
    enableBackdropBlur:
      src.enableBackdropBlur === undefined
        ? DEFAULT_ADMIN_PERF_CONFIG.enableBackdropBlur
        : Boolean(src.enableBackdropBlur),
    enableSnellRefraction:
      src.enableSnellRefraction === undefined
        ? DEFAULT_ADMIN_PERF_CONFIG.enableSnellRefraction
        : Boolean(src.enableSnellRefraction),
    enableScrollParallax:
      src.enableScrollParallax === undefined
        ? DEFAULT_ADMIN_PERF_CONFIG.enableScrollParallax
        : Boolean(src.enableScrollParallax),
    enablePointerHighlights:
      src.enablePointerHighlights === undefined
        ? DEFAULT_ADMIN_PERF_CONFIG.enablePointerHighlights
        : Boolean(src.enablePointerHighlights),
    enableScrollReveal:
      src.enableScrollReveal === undefined
        ? DEFAULT_ADMIN_PERF_CONFIG.enableScrollReveal
        : Boolean(src.enableScrollReveal),
    updatedAt: src.updatedAt || null,
  };
}

/**
 * Safely normalizes a user-selected performance mode override (`auto|full|balanced|lite`).
 */
export function sanitizePerfMode(mode) {
  const clean = String(mode ?? '').trim().toLowerCase();
  return PERF_MODE_LIST.includes(clean) ? clean : PERF_MODES.AUTO;
}

/**
 * Parses OS name/version, browser name/version, rendering engine, hardware signals,
 * and CSS capability flags. Accepts an injected `env` for deterministic unit testing.
 */
export function parseDeviceInfo(env = null) {
  const nav =
    env?.navigator ?? (typeof navigator !== 'undefined' ? navigator : null);
  const win =
    env?.window ?? (typeof window !== 'undefined' ? window : null);
  const css =
    env?.CSS ?? (typeof CSS !== 'undefined' ? CSS : null);

  const ua = String(nav?.userAgent ?? '');
  const uaLower = ua.toLowerCase();
  const maxTouchPoints = Number(nav?.maxTouchPoints ?? 0);

  // ---- OS name & version ----
  let osName = 'Unknown';
  let osVersion = null;
  let osVersionLabel = '';

  const iosMatch = ua.match(/OS (\d+[._]\d+(?:[._]\d+)?)\s+like Mac OS X/i);
  const androidMatch = ua.match(/Android\s+(\d+(?:\.\d+)?)/i);
  const winMatch = ua.match(/Windows NT\s+(\d+(?:\.\d+)?)/i);
  const macMatch = ua.match(/Mac OS X\s+(\d+[._]\d+(?:[._]\d+)?)/i);
  const crosMatch = ua.match(/CrOS\s+\S+\s+(\d+(?:\.\d+)?)/i);

  if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1)) {
    osName = 'iPadOS';
    if (iosMatch) {
      osVersionLabel = iosMatch[1].replace(/_/g, '.');
      osVersion = parseVersionNumber(osVersionLabel);
    } else {
      const verMatch = ua.match(/Version\/(\d+(?:\.\d+)?)/i);
      if (verMatch) {
        osVersionLabel = verMatch[1];
        osVersion = parseVersionNumber(osVersionLabel);
      }
    }
  } else if (/iPhone|iPod/i.test(ua)) {
    osName = 'iOS';
    if (iosMatch) {
      osVersionLabel = iosMatch[1].replace(/_/g, '.');
      osVersion = parseVersionNumber(osVersionLabel);
    }
  } else if (androidMatch) {
    osName = 'Android';
    osVersionLabel = androidMatch[1];
    osVersion = parseVersionNumber(osVersionLabel);
  } else if (winMatch) {
    osName = 'Windows';
    const nt = winMatch[1];
    if (nt === '10.0') {
      osVersionLabel = '10/11';
      osVersion = 10;
    } else if (nt === '6.3') {
      osVersionLabel = '8.1';
      osVersion = 8.1;
    } else if (nt === '6.2') {
      osVersionLabel = '8';
      osVersion = 8;
    } else if (nt === '6.1') {
      osVersionLabel = '7';
      osVersion = 7;
    } else {
      osVersionLabel = nt;
      osVersion = parseVersionNumber(nt);
    }
  } else if (crosMatch) {
    osName = 'ChromeOS';
    osVersionLabel = crosMatch[1];
    osVersion = parseVersionNumber(osVersionLabel);
  } else if (macMatch) {
    osName = 'macOS';
    osVersionLabel = macMatch[1].replace(/_/g, '.');
    osVersion = parseVersionNumber(osVersionLabel);
  } else if (/Linux/i.test(ua)) {
    osName = 'Linux';
  }

  // ---- Browser name, version & engine ----
  let browserName = 'Unknown';
  let browserVersion = null;
  let browserVersionLabel = '';
  let engine = 'unknown';

  const edgeMatch = ua.match(/Edg(?:A|iOS)?\/(\d+(?:\.\d+)?)/i);
  const operaMatch = ua.match(/(?:OPR|Opera)\/(\d+(?:\.\d+)?)/i);
  const samsungMatch = ua.match(/SamsungBrowser\/(\d+(?:\.\d+)?)/i);
  const firefoxMatch = ua.match(/(?:Firefox|FxiOS)\/(\d+(?:\.\d+)?)/i);
  const chromeMatch = ua.match(/(?:Chrome|CriOS)\/(\d+(?:\.\d+)?)/i);
  const safariVerMatch = ua.match(/Version\/(\d+(?:\.\d+)?)/i);
  const isAndroidWebView = /; wv\)/i.test(ua) || (osName === 'Android' && /Version\/\d+/i.test(ua) && chromeMatch);

  if (samsungMatch) {
    browserName = 'Samsung Internet';
    browserVersionLabel = samsungMatch[1];
    browserVersion = parseVersionNumber(browserVersionLabel);
    engine = 'blink';
  } else if (edgeMatch) {
    browserName = 'Edge';
    browserVersionLabel = edgeMatch[1];
    browserVersion = parseVersionNumber(browserVersionLabel);
    engine = osName === 'iOS' || osName === 'iPadOS' ? 'webkit' : 'blink';
  } else if (operaMatch) {
    browserName = 'Opera';
    browserVersionLabel = operaMatch[1];
    browserVersion = parseVersionNumber(browserVersionLabel);
    engine = 'blink';
  } else if (firefoxMatch) {
    browserName = 'Firefox';
    browserVersionLabel = firefoxMatch[1];
    browserVersion = parseVersionNumber(browserVersionLabel);
    engine = osName === 'iOS' || osName === 'iPadOS' ? 'webkit' : 'gecko';
  } else if (isAndroidWebView) {
    browserName = 'Android WebView';
    browserVersionLabel = chromeMatch ? chromeMatch[1] : '';
    browserVersion = chromeMatch ? parseVersionNumber(chromeMatch[1]) : null;
    engine = 'blink';
  } else if (chromeMatch) {
    browserName = uaLower.includes('brave') ? 'Brave' : 'Chrome';
    browserVersionLabel = chromeMatch[1];
    browserVersion = parseVersionNumber(browserVersionLabel);
    engine = osName === 'iOS' || osName === 'iPadOS' ? 'webkit' : 'blink';
  } else if (safariVerMatch && /Safari/i.test(ua)) {
    browserName = 'Safari';
    browserVersionLabel = safariVerMatch[1];
    browserVersion = parseVersionNumber(browserVersionLabel);
    engine = 'webkit';
  } else if (uaLower.includes('gecko/')) {
    engine = 'gecko';
  }

  // ---- Hardware & capability signals ----
  const rawMemory = nav?.deviceMemory;
  const deviceMemory =
    rawMemory !== undefined && rawMemory !== null && Number.isFinite(Number(rawMemory))
      ? Number(rawMemory)
      : null;

  const rawCores = nav?.hardwareConcurrency;
  const hardwareConcurrency =
    rawCores !== undefined && rawCores !== null && Number.isFinite(Number(rawCores))
      ? Number(rawCores)
      : null;

  const saveData = Boolean(nav?.connection?.saveData);
  const reducedMotion = Boolean(
    typeof env?.reducedMotion === 'boolean'
      ? env.reducedMotion
      : win && typeof win.matchMedia === 'function'
      ? win.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  const coarsePointer = Boolean(
    typeof env?.coarsePointer === 'boolean'
      ? env.coarsePointer
      : win && typeof win.matchMedia === 'function'
      ? win.matchMedia('(pointer: coarse)').matches
      : false
  );
  const viewportWidth =
    env?.viewportWidth !== undefined
      ? Number(env.viewportWidth)
      : win && Number.isFinite(win.innerWidth)
      ? win.innerWidth
      : null;

  const supportsColorMix =
    typeof env?.supportsColorMix === 'boolean'
      ? env.supportsColorMix
      : css && typeof css.supports === 'function'
      ? css.supports('color', 'color-mix(in srgb, red 50%, blue)')
      : true;

  const supportsBackdropFilter =
    typeof env?.supportsBackdropFilter === 'boolean'
      ? env.supportsBackdropFilter
      : css && typeof css.supports === 'function'
      ? css.supports('backdrop-filter', 'blur(8px)') ||
        css.supports('-webkit-backdrop-filter', 'blur(8px)')
      : true;

  const isMobileLike =
    osName === 'iOS' ||
    osName === 'iPadOS' ||
    osName === 'Android' ||
    coarsePointer ||
    (viewportWidth !== null && viewportWidth < 1024);

  const osLabel = osVersionLabel ? `${osName} ${osVersionLabel}` : osName;
  const browserLabel = browserVersionLabel
    ? `${browserName} ${Math.floor(browserVersion ?? 0) || browserVersionLabel}`
    : browserName;

  return {
    osName,
    osVersion,
    osVersionLabel,
    osLabel,
    browserName,
    browserVersion,
    browserVersionLabel,
    browserLabel,
    engine,
    deviceMemory,
    hardwareConcurrency,
    saveData,
    reducedMotion,
    coarsePointer,
    viewportWidth,
    isMobileLike,
    supportsColorMix,
    supportsBackdropFilter,
  };
}

/**
 * Recommends a performance tier (`full` | `balanced` | `lite`) using feature detection,
 * hardware hints, and OS/browser version safety nets.
 */
export function detectRecommendedPerfTier(deviceInfo = null) {
  const info = deviceInfo || parseDeviceInfo();
  const liteReasons = [];
  const balancedReasons = [];

  if (info.reducedMotion) liteReasons.push('Reduced motion preference is on');
  if (info.saveData) liteReasons.push('Data Saver mode is enabled');
  if (!info.supportsColorMix) liteReasons.push('Browser lacks color-mix() support');
  if (!info.supportsBackdropFilter) liteReasons.push('Browser lacks backdrop-filter blur');
  if (info.deviceMemory !== null && info.deviceMemory <= 2) {
    liteReasons.push(`Low RAM (${info.deviceMemory} GB)`);
  }
  if (info.hardwareConcurrency !== null && info.hardwareConcurrency <= 2) {
    liteReasons.push(`Low CPU cores (${info.hardwareConcurrency})`);
  }

  // OS / Browser version safety net for known old or lagging engines
  if ((info.osName === 'iOS' || info.osName === 'iPadOS') && info.osVersion !== null) {
    if (info.osVersion < 16.2) {
      liteReasons.push(`${info.osLabel} (< 16.2)`);
    } else if (info.osVersion < 17) {
      balancedReasons.push(`${info.osLabel} (older iOS)`);
    }
  }
  if (info.osName === 'Android' && info.osVersion !== null) {
    if (info.osVersion < 10) {
      liteReasons.push(`${info.osLabel} (< 10)`);
    } else if (info.osVersion < 12) {
      balancedReasons.push(`${info.osLabel} (older Android)`);
    }
  }
  if (info.osName === 'Windows' && info.osVersion !== null && info.osVersion < 10) {
    liteReasons.push(`${info.osLabel} (legacy Windows)`);
  }

  if (
    (info.browserName === 'Chrome' ||
      info.browserName === 'Edge' ||
      info.browserName === 'Brave' ||
      info.browserName === 'Opera' ||
      info.browserName === 'Android WebView') &&
    info.browserVersion !== null &&
    info.browserVersion < 111
  ) {
    liteReasons.push(`${info.browserLabel} (< 111)`);
  }
  if (info.browserName === 'Firefox' && info.browserVersion !== null && info.browserVersion < 113) {
    liteReasons.push(`${info.browserLabel} (< 113)`);
  }
  if (info.browserName === 'Safari' && info.browserVersion !== null && info.browserVersion < 16.2) {
    liteReasons.push(`${info.browserLabel} (< 16.2)`);
  }
  if (
    info.browserName === 'Samsung Internet' &&
    info.browserVersion !== null &&
    info.browserVersion < 21
  ) {
    liteReasons.push(`${info.browserLabel} (< 21)`);
  }

  if (liteReasons.length > 0) {
    return { tier: PERF_TIERS.LITE, reasons: liteReasons };
  }

  if (info.deviceMemory !== null && info.deviceMemory <= 4) {
    balancedReasons.push(`${info.deviceMemory} GB RAM`);
  }
  if (info.hardwareConcurrency !== null && info.hardwareConcurrency <= 4) {
    balancedReasons.push(`${info.hardwareConcurrency} CPU cores`);
  }
  if (info.coarsePointer) {
    balancedReasons.push('Touch screen device');
  } else if (info.viewportWidth !== null && info.viewportWidth < 1024) {
    balancedReasons.push('Compact viewport (< 1024px)');
  }

  if (balancedReasons.length > 0) {
    return { tier: PERF_TIERS.BALANCED, reasons: balancedReasons };
  }

  return {
    tier: PERF_TIERS.FULL,
    reasons: ['Modern desktop / high-capability browser'],
  };
}

/**
 * Resolves final runtime visual settings from user override, Admin Firestore config, and device info.
 */
export function resolvePerformanceSettings({
  userMode = PERF_MODES.AUTO,
  adminConfig = DEFAULT_ADMIN_PERF_CONFIG,
  deviceInfo = null,
} = {}) {
  const safeUserMode = sanitizePerfMode(userMode);
  const safeAdmin = sanitizeAdminPerfConfig(adminConfig);
  const info = deviceInfo || parseDeviceInfo();
  const autoDetection = detectRecommendedPerfTier(info);

  let tier;
  let source;
  if (safeUserMode !== PERF_MODES.AUTO) {
    tier = safeUserMode;
    source = 'user';
  } else if (safeAdmin.defaultMode !== PERF_MODES.AUTO) {
    tier = safeAdmin.defaultMode;
    source = 'admin';
  } else {
    tier = autoDetection.tier;
    source = 'auto';
  }

  const base = TIER_SCALES[tier] || TIER_SCALES[PERF_TIERS.BALANCED];

  const enableBackdropBlur = Boolean(
    safeAdmin.enableBackdropBlur &&
      info.supportsBackdropFilter &&
      base.blurScale > 0 &&
      safeAdmin.blurIntensity > 0
  );
  const effectiveBlurPercent = enableBackdropBlur
    ? Math.round(base.blurScale * safeAdmin.blurIntensity)
    : 0;
  const effectiveBlurScale = effectiveBlurPercent / 100;

  const effectiveAnimPercent =
    tier === PERF_TIERS.LITE || info.reducedMotion
      ? 0
      : Math.round(base.animScale * safeAdmin.animationIntensity);
  const effectiveAnimScale = effectiveAnimPercent / 100;

  const enableSnellRefraction = Boolean(
    safeAdmin.enableSnellRefraction &&
      base.allowSnell &&
      enableBackdropBlur &&
      info.engine === 'blink' &&
      effectiveBlurPercent >= 35
  );
  const enableScrollParallax = Boolean(
    safeAdmin.enableScrollParallax &&
      base.allowParallax &&
      effectiveAnimPercent > 0
  );
  const enablePointerHighlights = Boolean(
    safeAdmin.enablePointerHighlights &&
      base.allowPointer &&
      effectiveAnimPercent > 0
  );
  const enableScrollReveal = Boolean(
    safeAdmin.enableScrollReveal &&
      tier !== PERF_TIERS.LITE &&
      effectiveAnimPercent > 0
  );

  const blurPx = (desktopPx) => `${Math.round(desktopPx * effectiveBlurScale)}px`;
  const durS = (baseSec) => `${Math.max(0, baseSec * effectiveAnimScale).toFixed(2)}s`;

  const cssVars = {
    '--perf-blur-card': blurPx(20),
    '--perf-blur-strong': blurPx(22),
    '--perf-blur-dialog': blurPx(28),
    '--perf-blur-pill': blurPx(16),
    '--perf-blur-nav-blink': blurPx(14),
    '--perf-anim-scale': effectiveAnimScale.toFixed(2),
    '--perf-reveal-duration': durS(0.65),
    '--perf-theme-transition': durS(0.8),
  };

  return {
    tier,
    source,
    userMode: safeUserMode,
    adminConfig: safeAdmin,
    deviceInfo: info,
    recommendedTier: autoDetection.tier,
    reasons: autoDetection.reasons,
    effectiveBlurPercent,
    effectiveAnimPercent,
    enableBackdropBlur,
    enableSnellRefraction,
    enableScrollParallax,
    enablePointerHighlights,
    enableScrollReveal,
    cssVars,
  };
}

/**
 * Pure JS hex-to-hex linear interpolation (replaces `color-mix()` for universal
 * compatibility with older Android/iOS/Chrome/Firefox/Safari browsers).
 */
function parseHexRgb(hex) {
  const clean = String(hex ?? '').trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if ([r, g, b].every(Number.isFinite)) return [r, g, b];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if ([r, g, b].every(Number.isFinite)) return [r, g, b];
  }
  return null;
}

export function mixHexColors(hexA, hexB, weightA = 0.5) {
  const rgbA = parseHexRgb(hexA);
  const rgbB = parseHexRgb(hexB);
  if (!rgbA) return String(hexB || '#04080a');
  if (!rgbB) return String(hexA || '#04080a');
  const w = Math.min(Math.max(Number(weightA) || 0, 0), 1);
  const inv = 1 - w;
  const toHex = (v) =>
    Math.min(Math.max(Math.round(v), 0), 255)
      .toString(16)
      .padStart(2, '0');
  const r = toHex(rgbA[0] * w + rgbB[0] * inv);
  const g = toHex(rgbA[1] * w + rgbB[1] * inv);
  const b = toHex(rgbA[2] * w + rgbB[2] * inv);
  return `#${r}${g}${b}`;
}
