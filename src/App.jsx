import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import Navbar from './components/Navbar.jsx';
import PasscodeModal from './components/PasscodeModal.jsx';
import ScrollBookBackdrop from './components/ScrollBookBackdrop.jsx';
import ThemeSettingsModal from './components/ThemeSettingsModal.jsx';
import {
  DEFAULT_ADMIN_PERF_CONFIG,
  PERF_MODES,
  parseDeviceInfo,
  resolvePerformanceSettings,
  sanitizeAdminPerfConfig,
  sanitizePerfMode,
} from './core/devicePerformance.js';
import {
  DEFAULT_THEME_BY_MODE,
  THEME_MODES,
  getThemeById,
} from './core/themes.js';
import { useScrollAtmosphere } from './hooks/useScrollAtmosphere.js';
import { useShelfAdmin } from './hooks/useShelfAdmin.js';
import { useSitePerfDefault } from './hooks/useSitePerfDefault.js';
import { useSiteThemeDefault } from './hooks/useSiteThemeDefault.js';
import CustomerShowcase from './pages/CustomerShowcase.jsx';

const DeveloperAdminPanel = lazy(() => import('./pages/DeveloperAdminPanel.jsx'));

const THEME_OVERRIDE_KEY = 'shelfsense.theme.override.v1';
const PERF_OVERRIDE_KEY = 'shelfsense.perf.mode.v1';

function readStoredPerfMode() {
  if (typeof window === 'undefined') return PERF_MODES.AUTO;
  try {
    return sanitizePerfMode(window.localStorage.getItem(PERF_OVERRIDE_KEY));
  } catch {
    return PERF_MODES.AUTO;
  }
}

function readStoredOverride() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(THEME_OVERRIDE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const mode = parsed?.mode === THEME_MODES.LIGHT ? THEME_MODES.LIGHT : THEME_MODES.DARK;
    const validTheme = getThemeById(mode, parsed?.themeId);
    return {
      mode,
      themeId: validTheme.id,
      createdAt: parsed?.createdAt || null,
      globalUpdatedAtSeen: parsed?.globalUpdatedAtSeen || null,
    };
  } catch {
    return null;
  }
}

export default function App() {
  const sessionStorageAdapter = useMemo(() => {
    if (typeof window === 'undefined' || !window.sessionStorage) return undefined;
    return window.sessionStorage;
  }, []);

  const { collections, telemetry, adminAuth, actions } = useShelfAdmin({
    storage: sessionStorageAdapter,
  });

  const { globalDefault, publishGlobalThemeDefault } = useSiteThemeDefault();
  const { globalPerfConfig, publishGlobalPerfConfig } = useSitePerfDefault();

  const [mode, setMode] = useState(() =>
    adminAuth.isUnlocked ? 'admin' : 'customer'
  );
  const [customerSection, setCustomerSection] = useState('about');
  const [passcodeModalOpen, setPasscodeModalOpen] = useState(false);
  const [themeModalOpen, setThemeModalOpen] = useState(false);

  const [personalOverride, setPersonalOverride] = useState(() => readStoredOverride());
  const [userPerfMode, setUserPerfMode] = useState(() => readStoredPerfMode());
  const [adminPerfPreview, setAdminPerfPreview] = useState(null);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const deviceInfo = useMemo(
    () => parseDeviceInfo({ viewportWidth }),
    [viewportWidth]
  );

  const effectiveAdminPerfConfig = useMemo(
    () => sanitizeAdminPerfConfig(adminPerfPreview || globalPerfConfig || DEFAULT_ADMIN_PERF_CONFIG),
    [adminPerfPreview, globalPerfConfig]
  );

  const perfSettings = useMemo(
    () =>
      resolvePerformanceSettings({
        userMode: userPerfMode,
        adminConfig: effectiveAdminPerfConfig,
        deviceInfo,
      }),
    [deviceInfo, effectiveAdminPerfConfig, userPerfMode]
  );

  // Persist user's personal performance override
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (userPerfMode === PERF_MODES.AUTO) {
        window.localStorage.removeItem(PERF_OVERRIDE_KEY);
      } else {
        window.localStorage.setItem(PERF_OVERRIDE_KEY, userPerfMode);
      }
    } catch {
      // Ignore storage errors
    }
  }, [userPerfMode]);

  // Apply performance tier flags and scaled blur/animation CSS custom properties on :root
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.dataset.perfTier = perfSettings.tier;
    root.dataset.enableBlur = String(perfSettings.enableBackdropBlur);
    root.dataset.enableSnell = String(perfSettings.enableSnellRefraction);
    root.dataset.enableReveal = String(perfSettings.enableScrollReveal);
    root.dataset.enableParallax = String(perfSettings.enableScrollParallax);
    for (const [k, v] of Object.entries(perfSettings.cssVars)) {
      root.style.setProperty(k, v);
    }
  }, [perfSettings]);

  // Resolve active theme: personal override unless superseded by a newer Admin global broadcast
  const activeThemePref = useMemo(() => {
    const adminUpdatedMs = globalDefault.updatedAt
      ? Date.parse(globalDefault.updatedAt)
      : NaN;
    const overrideCreatedMs = personalOverride?.createdAt
      ? Date.parse(personalOverride.createdAt)
      : NaN;

    const supersededByNewerGlobal = Boolean(
      personalOverride &&
        Number.isFinite(adminUpdatedMs) &&
        ((Number.isFinite(overrideCreatedMs) && adminUpdatedMs > overrideCreatedMs) ||
          (!Number.isFinite(overrideCreatedMs) &&
            personalOverride.globalUpdatedAtSeen !== globalDefault.updatedAt))
    );

    if (personalOverride && !supersededByNewerGlobal) {
      return {
        mode: personalOverride.mode,
        themeId: personalOverride.themeId,
        isOverridden: true,
      };
    }
    return {
      mode: globalDefault.mode,
      themeId: globalDefault.themeId,
      isOverridden: false,
    };
  }, [globalDefault.mode, globalDefault.themeId, globalDefault.updatedAt, personalOverride]);

  // Persist personal override (or clear when superseded by a newer Admin broadcast)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (activeThemePref.isOverridden && personalOverride) {
        window.localStorage.setItem(THEME_OVERRIDE_KEY, JSON.stringify(personalOverride));
      } else if (!activeThemePref.isOverridden && personalOverride) {
        window.localStorage.removeItem(THEME_OVERRIDE_KEY);
        setPersonalOverride(null);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [activeThemePref.isOverridden, personalOverride]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.themeMode = activeThemePref.mode;
      document.documentElement.dataset.themeId = activeThemePref.themeId;
    }
  }, [activeThemePref.mode, activeThemePref.themeId]);

  const { scrollProgress, cssVariables, registerSection } = useScrollAtmosphere({
    activeRatio: telemetry.activeRatio,
    enabled: mode === 'customer',
    themeMode: activeThemePref.mode,
    themeId: activeThemePref.themeId,
    enablePointerHighlights: perfSettings.enablePointerHighlights,
    enableScrollParallax: perfSettings.enableScrollParallax,
  });

  // Sync theme variables onto :root so portals/modals/scrollbars always reflect active theme
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const rootStyle = document.documentElement.style;
    for (const [key, value] of Object.entries(cssVariables)) {
      rootStyle.setProperty(key, value);
    }
  }, [cssVariables]);

  // Automatically drop back to read-only Customer mode if session expires or locks
  useEffect(() => {
    if (!adminAuth.isUnlocked && mode === 'admin') {
      setMode('customer');
    }
  }, [adminAuth.isUnlocked, mode]);

  // Global shortcut: Ctrl+Shift+A / Cmd+Shift+A opens Admin Access gate (or switches to Admin)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        if (adminAuth.isUnlocked) {
          setMode((prev) => (prev === 'admin' ? 'customer' : 'admin'));
        } else {
          setPasscodeModalOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [adminAuth.isUnlocked]);

  const handleUnlockAttempt = (passcode) => {
    const result = adminAuth.unlockAdmin(passcode);
    if (result.valid) {
      setMode('admin');
    }
    return result;
  };

  const handleLockAdmin = () => {
    adminAuth.lockAdmin();
    setMode('customer');
  };

  const handleNavigateMode = (targetMode) => {
    if (targetMode === 'admin') {
      if (adminAuth.isUnlocked) {
        setMode('admin');
      } else {
        setPasscodeModalOpen(true);
      }
    } else {
      setMode('customer');
    }
  };

  const handleChangeThemeMode = (nextMode) => {
    const safeMode = nextMode === THEME_MODES.LIGHT ? THEME_MODES.LIGHT : THEME_MODES.DARK;
    setPersonalOverride({
      mode: safeMode,
      themeId: DEFAULT_THEME_BY_MODE[safeMode],
      createdAt: new Date().toISOString(),
      globalUpdatedAtSeen: globalDefault.updatedAt || null,
    });
  };

  const handleSelectThemeId = (nextId) => {
    setPersonalOverride((prev) => {
      const currentMode = prev?.mode || activeThemePref.mode;
      return {
        mode: currentMode,
        themeId: getThemeById(currentMode, nextId).id,
        createdAt: new Date().toISOString(),
        globalUpdatedAtSeen: globalDefault.updatedAt || null,
      };
    });
  };

  const handleResetToSiteDefault = () => {
    setPersonalOverride(null);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(THEME_OVERRIDE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  };

  const handlePublishGlobalTheme = async (targetMode, targetThemeId) => {
    const saved = await publishGlobalThemeDefault(targetMode, targetThemeId);
    handleResetToSiteDefault();
    return saved;
  };

  const handlePublishGlobalPerf = async (nextConfig) => {
    const saved = await publishGlobalPerfConfig(nextConfig);
    setAdminPerfPreview(null);
    return saved;
  };

  const handleResetAllAppearance = () => {
    handleResetToSiteDefault();
    setUserPerfMode(PERF_MODES.AUTO);
  };

  const handleSelectCustomerSection = (sectionId, anchorId = null) => {
    const nextSection = sectionId === 'tech' ? 'tech' : 'about';
    setCustomerSection(nextSection);
    setMode('customer');
    if (typeof window === 'undefined') return;
    if (anchorId) {
      window.setTimeout(() => {
        const el = document.getElementById(anchorId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 65);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div
      style={cssVariables}
      className="atmosphere-root min-h-screen relative text-slate-100 overflow-x-clip"
    >
      {/* Fixed Adaptive Multi-Zone Aurora Backdrop */}
      <div
        aria-hidden="true"
        className="atmosphere-aurora-layer pointer-events-none fixed inset-0 z-0"
      />

      {/* Scroll-Driven Books, RFID Wave & WS2812B Strip Background Illustrations */}
      <ScrollBookBackdrop
        scrollProgress={scrollProgress}
        themeMode={activeThemePref.mode}
        enabled={perfSettings.enableScrollParallax}
        tier={perfSettings.tier}
      />

      <Navbar
        mode={mode}
        customerSection={customerSection}
        onSelectCustomerSection={handleSelectCustomerSection}
        onNavigateMode={handleNavigateMode}
        onOpenPasscodeModal={() => setPasscodeModalOpen(true)}
        onOpenThemeSettings={() => setThemeModalOpen(true)}
        onLockAdmin={handleLockAdmin}
        isAdminUnlocked={adminAuth.isUnlocked}
        telemetry={telemetry}
        enableSnellRefraction={perfSettings.enableSnellRefraction}
      />

      {mode === 'admin' && adminAuth.isUnlocked ? (
        <Suspense
          fallback={
            <div className="mx-auto max-w-7xl px-6 py-20 text-center font-mono text-sm text-cyan-300">
              Loading ShelfSense Developer Admin Panel...
            </div>
          }
        >
          <DeveloperAdminPanel
            collections={collections}
            telemetry={telemetry}
            adminAuth={adminAuth}
            actions={actions}
            onSwitchToCustomer={() => setMode('customer')}
            activeThemePref={activeThemePref}
            onPreviewTheme={(nextMode, nextThemeId) => {
              const safeMode =
                nextMode === THEME_MODES.LIGHT ? THEME_MODES.LIGHT : THEME_MODES.DARK;
              setPersonalOverride({
                mode: safeMode,
                themeId: getThemeById(safeMode, nextThemeId).id,
                createdAt: new Date().toISOString(),
                globalUpdatedAtSeen: globalDefault.updatedAt || null,
              });
            }}
            globalThemeDefault={globalDefault}
            onPublishGlobalTheme={handlePublishGlobalTheme}
            perfSettings={perfSettings}
            globalPerfConfig={globalPerfConfig}
            onPreviewPerfConfig={(cfg) => setAdminPerfPreview(sanitizeAdminPerfConfig(cfg))}
            onClearPerfPreview={() => setAdminPerfPreview(null)}
            onPublishGlobalPerfConfig={handlePublishGlobalPerf}
          />
        </Suspense>
      ) : (
        <CustomerShowcase
          collections={collections}
          telemetry={telemetry}
          registerSection={registerSection}
          customerSection={customerSection}
          onSelectCustomerSection={handleSelectCustomerSection}
        />
      )}

      <PasscodeModal
        isOpen={passcodeModalOpen}
        onClose={() => setPasscodeModalOpen(false)}
        onUnlock={handleUnlockAttempt}
        adminConfigured={adminAuth.configured}
        sessionTimeoutMinutes={adminAuth.sessionTimeoutMinutes}
      />

      <ThemeSettingsModal
        isOpen={themeModalOpen}
        onClose={() => setThemeModalOpen(false)}
        themeMode={activeThemePref.mode}
        themeId={activeThemePref.themeId}
        onChangeMode={handleChangeThemeMode}
        onSelectTheme={handleSelectThemeId}
        hasPersonalOverride={activeThemePref.isOverridden || userPerfMode !== PERF_MODES.AUTO}
        onResetToSiteDefault={handleResetAllAppearance}
        perfMode={userPerfMode}
        onChangePerfMode={(next) => setUserPerfMode(sanitizePerfMode(next))}
        perfSettings={perfSettings}
      />
    </div>
  );
}
