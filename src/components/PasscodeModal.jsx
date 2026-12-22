import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';

export default function PasscodeModal({
  isOpen,
  onClose,
  onUnlock,
  adminConfigured,
  sessionTimeoutMinutes,
}) {
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      setPasscode('');
      setErrorMsg('');
      setShowPasscode(false);
      return undefined;
    }

    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 40);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = onUnlock(passcode);
    if (res?.valid) {
      setPasscode('');
      setErrorMsg('');
      onClose();
    } else {
      setErrorMsg(res?.message || 'Invalid passcode.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="passcode-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="liquid-glass-strong liquid-glass-dialog w-full max-w-md rounded-3xl p-6 sm:p-7 relative overflow-hidden">
        {/* Specular top glow */}
        <div
          aria-hidden="true"
          className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent"
        />

        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400/20 to-emerald-400/15 border border-cyan-300/35 text-cyan-300 shadow-cyan-pulse">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-cyan-300">
                Protected Gate • Ctrl+Shift+A
              </p>
              <h2 id="passcode-modal-title" className="text-lg font-bold text-white">
                Developer Admin Access
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close passcode dialog"
            className="rounded-xl p-1.5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!adminConfigured ? (
          <div className="mt-5 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-amber-200 font-semibold text-sm">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Local Secrets File Not Configured</span>
            </div>
            <p className="text-xs leading-relaxed text-amber-100/85">
              Passcode authentication reads from the gitignored local secrets file locally, or{' '}
              <code className="font-mono text-cyan-200">VITE_ADMIN_PASSCODE</code> on deployed
              hosts (Vercel / Netlify).
            </p>
            <div className="rounded-xl bg-black/55 border border-white/10 p-3 font-mono text-[11px] text-cyan-200 overflow-x-auto space-y-1">
              <div># Local development:</div>
              <div>cp src/config/secrets.example.js src/config/secrets.local.js</div>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              For <strong className="text-white">local</strong> runs, set{' '}
              <code className="font-mono text-cyan-300">ADMIN_CONFIG.passcode</code> inside{' '}
              <code className="font-mono text-cyan-300">src/config/secrets.local.js</code>. For{' '}
              <strong className="text-white">Vercel / Netlify</strong> deployments, add{' '}
              <code className="font-mono text-cyan-300">VITE_ADMIN_PASSCODE</code> and{' '}
              <code className="font-mono text-cyan-300">VITE_FIREBASE_*</code> in Project
              Environment Variables and redeploy.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <p className="text-xs leading-relaxed text-slate-300">
              Enter your local developer passcode to unlock live Cloud Firestore CRUD across{' '}
              <code className="font-mono text-cyan-300">book_names</code>,{' '}
              <code className="font-mono text-cyan-300">student_names</code>,{' '}
              <code className="font-mono text-cyan-300">library_logs</code>, and{' '}
              <code className="font-mono text-cyan-300">commands-log</code>.
            </p>

            <div>
              <label
                htmlFor="admin-passcode-input"
                className="block font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1.5"
              >
                Developer Passcode
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  ref={inputRef}
                  id="admin-passcode-input"
                  type={showPasscode ? 'text' : 'password'}
                  value={passcode}
                  onChange={(e) => {
                    setPasscode(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Enter passcode..."
                  autoComplete="off"
                  className="w-full rounded-xl bg-black/50 border border-white/15 pl-10 pr-11 py-2.5 font-mono text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/70 focus:ring-2 focus:ring-cyan-400/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                >
                  {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-400/35 px-3 py-2 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                Session TTL: {sessionTimeoutMinutes} min
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full px-4 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full px-5 py-2 text-xs font-semibold text-slate-950 bg-gradient-to-r from-[#00f0ff] to-[#34d399] hover:brightness-110 active:scale-[0.98] transition-all shadow-cyan-pulse"
                >
                  Unlock Write Mode
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
