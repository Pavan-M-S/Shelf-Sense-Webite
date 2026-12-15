import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import Navbar from './components/Navbar.jsx';
import PasscodeModal from './components/PasscodeModal.jsx';
import ScrollBookBackdrop from './components/ScrollBookBackdrop.jsx';
import ThemeSettingsModal from './components/ThemeSettingsModal.jsx';
import {
  DEFAULT_THEME_BY_MODE,
  THEME_MODES,
  getThemeById,
} from './core/themes.js';
import { useScrollAtmosphere } from './hooks/useScrollAtmosphere.js';
import { useShelfAdmin } from './hooks/useShelfAdmin.js';
import CustomerShowcase from './pages/CustomerShowcase.jsx';

const DeveloperAdminPanel = lazy(() => import('./pages/DeveloperAdminPanel.jsx'));

const THEME_STORAGE_KEY = 'shelfsense.theme.v1';

function readStoredTheme() {
  if (typeof window === 'undefined') {
    return { mode: THEME_MODES.DARK, themeId: DEFAULT_THEME_BY_MODE[THEME_MODES.DARK] };
  }
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) {
      return { mode: THEME_MODES.DARK, themeId: DEFAULT_THEME_BY_MODE[THEME_MODES.DARK] };
    }
    const parsed = JSON.parse(raw);
    const mode = parsed?.mode === THEME_MODES.LIGHT ? THEME_MODES.LIGHT : THEME_MODES.DARK;
    const validTheme = getThemeById(mode, parsed?.themeId);
    return { mode, themeId: validTheme.id };
  } catch {
    return { mode: THEME_MODES.DARK, themeId: DEFAULT_THEME_BY_MODE[THEME_MODES.DARK] };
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

  const [mode, setMode] = useState(() =>
    adminAuth.isUnlocked ? 'admin' : 'customer'
  );
  const [passcodeModalOpen, setPasscodeModalOpen] = useState(false);
  const [themeModalOpen, setThemeModalOpen] = useState(false);

  const [themePref, setThemePref] = useState(() => readStoredTheme());

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.themeMode = themePref.mode;
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(themePref));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [themePref]);

  const { scrollProgress, cssVariables, registerSection } = useScrollAtmosphere({
    activeRatio: telemetry.activeRatio,
    enabled: mode === 'customer',
    themeMode: themePref.mode,
    themeId: themePref.themeId,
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
    setThemePref({
      mode: safeMode,
      themeId: DEFAULT_THEME_BY_MODE[safeMode],
    });
  };

  const handleSelectThemeId = (nextId) => {
    setThemePref((prev) => ({
      ...prev,
      themeId: getThemeById(prev.mode, nextId).id,
    }));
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
        themeMode={themePref.mode}
      />

      <Navbar
        mode={mode}
        onNavigateMode={handleNavigateMode}
        onOpenPasscodeModal={() => setPasscodeModalOpen(true)}
        onOpenThemeSettings={() => setThemeModalOpen(true)}
        onLockAdmin={handleLockAdmin}
        isAdminUnlocked={adminAuth.isUnlocked}
        telemetry={telemetry}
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
          />
        </Suspense>
      ) : (
        <CustomerShowcase
          collections={collections}
          telemetry={telemetry}
          registerSection={registerSection}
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
        themeMode={themePref.mode}
        themeId={themePref.themeId}
        onChangeMode={handleChangeThemeMode}
        onSelectTheme={handleSelectThemeId}
      />
    </div>
  );
}
