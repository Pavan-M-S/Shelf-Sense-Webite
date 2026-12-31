import React, { useEffect } from 'react';
import { Check, Gauge, Moon, Palette, Sun, X } from 'lucide-react';
import { PERF_MODES } from '../core/devicePerformance.js';
import {
  DARK_THEMES,
  LIGHT_THEMES,
  THEME_MODES,
  getThemesForMode,
} from '../core/themes.js';

const PERF_OPTIONS = [
  { id: PERF_MODES.AUTO, label: 'Auto', desc: 'Smart fit' },
  { id: PERF_MODES.FULL, label: 'Full', desc: 'All glass' },
  { id: PERF_MODES.BALANCED, label: 'Balanced', desc: 'Light blur' },
  { id: PERF_MODES.LITE, label: 'Lite', desc: 'Max speed' },
];

export default function ThemeSettingsModal({
  isOpen,
  onClose,
  themeMode,
  themeId,
  onChangeMode,
  onSelectTheme,
  hasPersonalOverride = false,
  onResetToSiteDefault,
  perfMode = PERF_MODES.AUTO,
  onChangePerfMode,
  perfSettings = null,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isLight = themeMode === THEME_MODES.LIGHT;
  const themes = getThemesForMode(themeMode);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="theme-settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="liquid-glass-strong liquid-glass-dialog w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl p-5 sm:p-7 relative">
        {/* Specular top hairline */}
        <div
          aria-hidden="true"
          className="absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent"
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400/20 to-emerald-400/15 border border-cyan-300/35 text-cyan-300">
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-cyan-300">
                More Settings • Appearance
              </p>
              <h2 id="theme-settings-title" className="text-lg font-bold text-white">
                Theme &amp; Atmosphere Studio
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close appearance settings"
            className={`rounded-xl p-1.5 ${
              isLight
                ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-900/10'
                : 'text-slate-400 hover:text-white hover:bg-white/10'
            }`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Selector: Dark vs Light */}
        <div className="mt-5 space-y-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
            Base Mode (2 Modes)
          </span>
          <div
            className={`grid grid-cols-2 gap-2 p-1 rounded-2xl border ${
              isLight
                ? 'bg-slate-900/[0.06] border-slate-900/[0.08]'
                : 'bg-black/35 border-white/10'
            }`}
          >
            <button
              type="button"
              onClick={() => onChangeMode(THEME_MODES.DARK)}
              className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs sm:text-sm font-semibold ${
                !isLight
                  ? 'bg-gradient-to-r from-[#00f0ff]/25 to-[#34d399]/20 border border-cyan-300/50 text-white shadow-cyan-pulse'
                  : 'text-slate-600 hover:text-slate-950 hover:bg-white/45'
              }`}
            >
              <Moon className="h-4 w-4 text-cyan-300" />
              <span>Dark ({DARK_THEMES.length})</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeMode(THEME_MODES.LIGHT)}
              className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs sm:text-sm font-semibold ${
                isLight
                  ? 'bg-white/90 border border-white text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Sun className={`h-4 w-4 ${isLight ? 'text-amber-500' : 'text-amber-300'}`} />
              <span>Light ({LIGHT_THEMES.length})</span>
            </button>
          </div>
        </div>

        {/* 12 Color Themes Grid */}
        <div className="mt-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              {themeMode === THEME_MODES.LIGHT ? 'Light' : 'Dark'} Color Themes ({themes.length})
            </span>
            <span className="font-mono text-[10px] text-cyan-300">
              Adaptive Liquid Glass
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[190px] sm:max-h-[280px] overflow-y-auto pr-1">
            {themes.map((t) => {
              const selected = t.id === themeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTheme(t.id)}
                  className={`group text-left rounded-2xl border p-3 transition-all ${
                    selected
                      ? isLight
                        ? 'border-cyan-400/70 bg-white/85 shadow-sm ring-1 ring-cyan-400/30'
                        : 'border-cyan-300 bg-cyan-400/15 shadow-cyan-pulse'
                      : isLight
                      ? 'border-slate-900/[0.08] bg-white/55 hover:bg-white/85 hover:border-slate-900/15 shadow-sm'
                      : 'border-white/12 bg-white/[0.04] hover:bg-white/[0.08] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-4 w-4 rounded-full border border-white/25"
                        style={{ backgroundColor: t.bg }}
                      />
                      <span
                        className="h-4 w-4 rounded-full"
                        style={{ backgroundColor: t.accent }}
                      />
                      <span
                        className="h-4 w-4 rounded-full"
                        style={{ backgroundColor: t.accent2 }}
                      />
                    </div>
                    {selected && (
                      <Check className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                    )}
                  </div>
                  <p className="mt-2 text-xs font-semibold text-white truncate">
                    {t.name}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Performance & Graphics Selector: Auto / Full / Balanced / Lite */}
        {onChangePerfMode && (
          <div className="mt-5 pt-4 border-t border-white/10 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                <Gauge className="h-3.5 w-3.5 text-cyan-300" />
                Performance &amp; Graphics
              </span>
              {perfSettings && (
                <span className="font-mono text-[10px] text-emerald-300">
                  Active: {perfSettings.tier.toUpperCase()} • Blur {perfSettings.effectiveBlurPercent}% • Motion {perfSettings.effectiveAnimPercent}%
                </span>
              )}
            </div>

            <div
              className={`grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-2xl border ${
                isLight
                  ? 'bg-slate-900/[0.06] border-slate-900/[0.08]'
                  : 'bg-black/35 border-white/10'
              }`}
            >
              {PERF_OPTIONS.map((opt) => {
                const selected = perfMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangePerfMode(opt.id)}
                    className={`rounded-xl px-2.5 py-2 text-center transition-all ${
                      selected
                        ? isLight
                          ? 'bg-white/95 border border-cyan-400/60 text-slate-950 shadow-sm'
                          : 'bg-cyan-400/20 border border-cyan-300/50 text-white shadow-cyan-pulse'
                        : isLight
                        ? 'border border-transparent text-slate-600 hover:bg-white/50 hover:text-slate-950'
                        : 'border border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className="block text-xs font-semibold">{opt.label}</span>
                    <span className="block text-[10px] text-slate-400">{opt.desc}</span>
                  </button>
                );
              })}
            </div>

            {perfSettings?.deviceInfo && (
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Detected:{' '}
                <span className="text-slate-200 font-medium">
                  {perfSettings.deviceInfo.osLabel} • {perfSettings.deviceInfo.browserLabel}
                </span>
                {perfSettings.deviceInfo.deviceMemory
                  ? ` • ${perfSettings.deviceInfo.deviceMemory} GB RAM`
                  : ''}
                {' → '}
                <span className="text-cyan-300 font-medium capitalize">
                  {perfSettings.recommendedTier}
                </span>
                {perfSettings.source === 'admin' ? ' (site default override active)' : ''}
              </p>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <div className="flex items-center gap-2">
            <span>Saved locally in your browser</span>
            {hasPersonalOverride && onResetToSiteDefault && (
              <button
                type="button"
                onClick={onResetToSiteDefault}
                className="rounded-full bg-white/[0.07] border border-white/15 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-white/15 transition-colors"
              >
                Use Site Default
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-1.5 text-xs font-semibold text-slate-950 bg-gradient-to-r from-[#00f0ff] to-[#34d399] hover:brightness-110 transition-all"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
