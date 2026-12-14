import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import Navbar from './components/Navbar.jsx';
import PasscodeModal from './components/PasscodeModal.jsx';
import { useScrollAtmosphere } from './hooks/useScrollAtmosphere.js';
import { useShelfAdmin } from './hooks/useShelfAdmin.js';
import CustomerShowcase from './pages/CustomerShowcase.jsx';

const DeveloperAdminPanel = lazy(() => import('./pages/DeveloperAdminPanel.jsx'));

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

  const { cssVariables, registerSection } = useScrollAtmosphere({
    activeRatio: telemetry.activeRatio,
    enabled: mode === 'customer',
  });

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

  return (
    <div
      style={cssVariables}
      className="atmosphere-root min-h-screen relative text-slate-100 overflow-x-hidden"
    >
      {/* Fixed Adaptive Multi-Zone Aurora Backdrop */}
      <div
        aria-hidden="true"
        className="atmosphere-aurora-layer pointer-events-none fixed inset-0 z-0"
      />

      <Navbar
        mode={mode}
        onNavigateMode={handleNavigateMode}
        onOpenPasscodeModal={() => setPasscodeModalOpen(true)}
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
    </div>
  );
}
