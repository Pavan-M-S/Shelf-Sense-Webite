import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Clock,
  Cpu,
  Lightbulb,
  Lock,
  LockOpen,
  Menu,
  Palette,
  Radio,
  ShieldCheck,
  Terminal,
  Eye,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';

const PUBLIC_SECTIONS = [
  {
    id: 'about',
    label: 'About Project',
    icon: Lightbulb,
    items: [
      { anchor: 'top', title: 'Overview & Live KPIs', desc: 'Project summary & exhibition metrics' },
      { anchor: 'problem-solution', title: 'Problem & Solution', desc: 'Why school libraries need ShelfSense' },
      { anchor: 'where-used', title: 'Where It Can Be Used', desc: 'Schools, colleges, public & labs' },
      { anchor: 'who-helps', title: 'Who It Helps', desc: 'Students, librarians & UN SDG 4.A' },
      { anchor: 'how-it-works', title: 'How It Works (4 Steps)', desc: 'Tap-to-shelf patron journey' },
      { anchor: 'pros-cons', title: 'Advantages & Limitations', desc: 'Judge evaluation & mitigations' },
      { anchor: 'faq', title: 'Exhibition FAQ', desc: 'Common questions & answers' },
    ],
  },
  {
    id: 'tech',
    label: 'Tech & Live Data',
    icon: Cpu,
    items: [
      { anchor: 'smart-rack', title: 'Interactive Smart Rack', desc: 'Bottom-up shelves & WS2812B LED zones' },
      { anchor: 'live-insights', title: 'Live Firestore Insights', desc: 'Availability %, rack breakdown & scans' },
      { anchor: 'live-catalogue', title: 'Live Data Explorer', desc: 'Books, activity logs & masked patrons' },
      { anchor: 'capabilities', title: 'Core Capabilities', desc: 'Offline NVS, FreeRTOS AMP & wear sync' },
      { anchor: 'hardware', title: 'Hardware & GPIO Pins', desc: 'ESP32, RC522, limit switches & strip' },
      { anchor: 'math-models', title: 'Mathematical Models', desc: '5-Tuple DFA, Spatial Hash & Delta Sync' },
    ],
  },
];

export default function Navbar({
  mode,
  customerSection = 'about',
  onSelectCustomerSection,
  onNavigateMode,
  onOpenPasscodeModal,
  onOpenThemeSettings,
  onLockAdmin,
  isAdminUnlocked,
  telemetry,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState(null);
  const closeMenuTimerRef = useRef(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? navigator.onLine
      : true
  );
  const [liveTime, setLiveTime] = useState(() =>
    new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const timer = setInterval(() => {
      setLiveTime(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(timer);
      if (closeMenuTimerRef.current) clearTimeout(closeMenuTimerRef.current);
    };
  }, []);

  const openHoverMenu = (id) => {
    if (closeMenuTimerRef.current) {
      clearTimeout(closeMenuTimerRef.current);
      closeMenuTimerRef.current = null;
    }
    setOpenMenuId(id);
  };

  const scheduleCloseMenu = () => {
    if (closeMenuTimerRef.current) clearTimeout(closeMenuTimerRef.current);
    closeMenuTimerRef.current = setTimeout(() => {
      setOpenMenuId(null);
    }, 150);
  };

  const handleJump = (sectionId, anchorId = null) => {
    setOpenMenuId(null);
    setMobileMenuOpen(false);
    if (onSelectCustomerSection) {
      onSelectCustomerSection(sectionId, anchorId);
    }
  };

  const getConnectionBadge = () => {
    if (!telemetry?.isConfigured) {
      return {
        label: 'LOCAL SETUP',
        dotClass: 'bg-amber-400',
        textClass: 'text-amber-200',
        pulse: false,
      };
    }
    const badgeHasError =
      mode === 'admin'
        ? telemetry?.hasError
        : telemetry?.publicHasError ?? telemetry?.hasError;
    if (badgeHasError) {
      return {
        label: 'SYNC ERR',
        dotClass: 'bg-rose-400',
        textClass: 'text-rose-200',
        pulse: false,
      };
    }
    if (telemetry?.isLoading) {
      return {
        label: `SYNC • ${telemetry.region || 'eur3'}`,
        dotClass: 'bg-cyan-400',
        textClass: 'text-cyan-200',
        pulse: true,
      };
    }
    if (telemetry?.isConnected && telemetry?.fromCache) {
      return {
        label: `CACHED • ${telemetry.region || 'eur3'}`,
        dotClass: 'bg-amber-400',
        textClass: 'text-amber-200',
        pulse: false,
      };
    }
    return {
      label: `LIVE • ${telemetry?.region || 'eur3'}`,
      dotClass: 'bg-emerald-400',
      textClass: 'text-emerald-200',
      pulse: true,
    };
  };

  const badge = getConnectionBadge();

  return (
    <header className="fixed top-0 inset-x-0 z-40 px-3 sm:px-5 pt-3 pointer-events-none">
      <nav
        aria-label="Primary Navigation"
        className="pointer-events-auto liquid-glass-strong mx-auto max-w-7xl w-full rounded-2xl px-3 sm:px-4 py-2 flex items-center justify-between gap-2"
      >
        {/* Left: Glowing Book-RFID Brand Emblem */}
        <a
          href={mode === 'customer' ? '#top' : undefined}
          onClick={(e) => {
            if (mode === 'admin') {
              e.preventDefault();
              onNavigateMode('customer');
            }
          }}
          className="flex items-center gap-2.5 shrink-0 group focus:outline-none"
        >
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400/20 via-emerald-400/10 to-transparent border border-cyan-300/30 shadow-cyan-pulse">
            <svg
              viewBox="0 0 32 32"
              className="h-5 w-5 text-cyan-300 transition-transform duration-300 group-hover:scale-105"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M6.5 7.5C6.5 6.4 7.4 5.5 8.5 5.5H15C16.2 5.5 17 6.3 17 7.5V25C17 24.1 16.1 23.5 15 23.5H8.5C7.4 23.5 6.5 24.4 6.5 25.5V7.5Z"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <path
                d="M25.5 7.5C25.5 6.4 24.6 5.5 23.5 5.5H17C15.8 5.5 15 6.3 15 7.5V25C15 24.1 15.9 23.5 17 23.5H23.5C24.6 23.5 25.5 24.4 25.5 25.5V7.5Z"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <path
                d="M19.5 12.2C20.9 13.1 21.8 14.4 21.8 16C21.8 17.6 20.9 18.9 19.5 19.8"
                stroke="var(--theme-accent-2, #34d399)"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <circle cx="19" cy="16" r="1.2" fill="var(--theme-accent, #00f0ff)" />
            </svg>
          </div>
          <div className="leading-tight whitespace-nowrap">
            <div className="flex items-center gap-1.5">
              <span className="font-bold tracking-tight text-white text-base">
                Shelf<span className="text-[#00f0ff]">Sense</span>
              </span>
              {!isAdminUnlocked && (
                <span className="hidden 2xl:inline-flex items-center rounded-md bg-white/5 border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200">
                  13.56 MHz
                </span>
              )}
            </div>
            {!isAdminUnlocked && (
              <p className="hidden 2xl:block text-[10px] text-slate-400 tracking-wide">
                Epic Crafterz • Smart Library
              </p>
            )}
          </div>
        </a>

        {/* Center: 2-Part Public Switcher with Hover Sub-Heading Menus */}
        {mode === 'customer' ? (
          <div className="hidden md:flex items-center gap-1 rounded-full bg-white/[0.05] border border-white/15 p-1">
            {PUBLIC_SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const active = customerSection === sec.id;
              const menuOpen = openMenuId === sec.id;
              return (
                <div
                  key={sec.id}
                  className="relative"
                  onMouseEnter={() => openHoverMenu(sec.id)}
                  onMouseLeave={scheduleCloseMenu}
                >
                  <button
                    type="button"
                    aria-haspopup="true"
                    aria-expanded={menuOpen}
                    onClick={() => handleJump(sec.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                      active
                        ? 'bg-gradient-to-r from-[#00f0ff] to-[#34d399] text-slate-950 shadow-cyan-pulse'
                        : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{sec.label}</span>
                    <ChevronDown
                      className={`h-3 w-3 transition-transform duration-200 ${
                        menuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {/* Hover Sub-Headings Liquid Glass Dropdown Menu (pt-2.5 bridge prevents hover gap) */}
                  {menuOpen && (
                    <div className="absolute left-1/2 -translate-x-1/2 top-full pt-2.5 w-72 z-50">
                      <div className="liquid-glass-strong rounded-2xl p-2 space-y-1">
                        <div className="px-3 py-1.5 border-b border-white/10 flex items-center justify-between">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                            {sec.label}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {sec.items.length} sections
                          </span>
                        </div>
                        {sec.items.map((item) => (
                          <button
                            key={item.anchor}
                            type="button"
                            onClick={() => handleJump(sec.id, item.anchor)}
                            className="w-full text-left rounded-xl px-3 py-2 hover:bg-white/[0.08] transition-colors group"
                          >
                            <div className="text-xs font-semibold text-white group-hover:text-cyan-300 transition-colors">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-slate-400 leading-snug">
                              {item.desc}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="hidden lg:flex items-center gap-2 rounded-full bg-emerald-500/10 border border-emerald-400/25 px-3 py-1 whitespace-nowrap">
            <ShieldCheck className="h-4 w-4 text-emerald-300" />
            <span className="font-mono text-xs font-semibold tracking-wider text-emerald-200">
              ADMIN WRITE MODE UNLOCKED
            </span>
          </div>
        )}

        {/* Right: Online/Offline + Live Clock + Firestore Status Pill + Themes + Admin Access */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Online / Offline & Live Time Pill */}
          <div
            title={isOnline ? 'Network Online • Live Local Time' : 'Network Offline • Local Time'}
            className="hidden lg:inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] border border-white/15 px-2.5 py-1 whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-1">
              {isOnline ? (
                <Wifi className="h-3 w-3 text-emerald-300" />
              ) : (
                <WifiOff className="h-3 w-3 text-rose-400" />
              )}
              <span
                className={`font-mono text-[10px] font-bold tracking-wider ${
                  isOnline ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {isOnline ? 'ONLINE' : 'OFFLINE'}
              </span>
            </span>
            <span className="h-3 w-px bg-white/15" aria-hidden="true" />
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-slate-200 tabular-nums">
              <Clock className="h-3 w-3 text-cyan-300" />
              {liveTime}
            </span>
          </div>

          <div
            title={
              telemetry?.lastSyncedAt
                ? `Firestore ${telemetry.projectId || ''} (${telemetry.region}) — Last sync ${new Date(
                    telemetry.lastSyncedAt
                  ).toLocaleTimeString()}`
                : 'Cloud Firestore Real-Time Stream'
            }
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] border border-white/15 px-2.5 py-1 whitespace-nowrap"
          >
            <span className="relative flex h-2 w-2">
              {badge.pulse && (
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${badge.dotClass}`}
                />
              )}
              <span className={`relative inline-flex rounded-full h-2 w-2 ${badge.dotClass}`} />
            </span>
            <Radio className="h-3 w-3 text-slate-400" />
            <span className={`font-mono text-[10px] font-semibold tracking-wider ${badge.textClass}`}>
              {badge.label}
            </span>
          </div>

          {/* More Settings / Theme Studio Button */}
          {onOpenThemeSettings && (
            <button
              type="button"
              onClick={onOpenThemeSettings}
              title="Appearance & Themes (Dark/Light • 12 Color Palettes)"
              aria-label="Open theme settings"
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white/[0.06] border border-white/15 p-2 xl:px-2.5 xl:py-1 text-xs font-medium text-slate-200 hover:bg-white/15 transition-colors whitespace-nowrap"
            >
              <Palette className="h-3.5 w-3.5 text-cyan-300" />
              <span className="hidden 2xl:inline">Themes</span>
            </button>
          )}

          {!isAdminUnlocked ? (
            <button
              type="button"
              onClick={onOpenPasscodeModal}
              className="inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-gradient-to-r from-[#00f0ff] to-[#34d399] hover:brightness-110 active:scale-[0.98] transition-all shadow-cyan-pulse whitespace-nowrap"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Admin Access</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              {mode === 'customer' ? (
                <button
                  type="button"
                  onClick={() => onNavigateMode('admin')}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-gradient-to-r from-[#34d399] to-[#00f0ff] hover:brightness-110 transition-all shadow-mint-pulse"
                >
                  <Terminal className="h-3.5 w-3.5" />
                  <span>Admin Panel</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigateMode('customer')}
                  className="liquid-glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-slate-100 hover:bg-white/15 transition-all"
                >
                  <Eye className="h-3.5 w-3.5 text-cyan-300" />
                  <span className="hidden sm:inline">Customer View</span>
                  <span className="sm:hidden">Public</span>
                </button>
              )}

              <button
                type="button"
                onClick={onLockAdmin}
                title="Lock Admin Session (Return to Read-Only)"
                className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 border border-rose-400/30 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25 transition-colors"
              >
                <LockOpen className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Lock</span>
              </button>
            </div>
          )}

          {mode === 'customer' && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden inline-flex items-center justify-center rounded-xl p-2 text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          )}
        </div>
      </nav>

      {/* Mobile Nav Drawer */}
      {mode === 'customer' && mobileMenuOpen && (
        <div className="pointer-events-auto md:hidden mx-auto max-w-7xl mt-2 liquid-glass-strong rounded-2xl p-3 flex flex-col gap-1">
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/10 mb-1">
            <span className={`font-mono text-[11px] font-semibold ${isOnline ? 'text-emerald-300' : 'text-rose-300'}`}>
              {isOnline ? 'ONLINE' : 'OFFLINE'} • {liveTime}
            </span>
            <span className={`font-mono text-[11px] font-semibold ${badge.textClass}`}>
              {badge.label}
            </span>
          </div>
          {onOpenThemeSettings && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenThemeSettings();
              }}
              className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-cyan-300 hover:bg-white/10 transition-colors text-left"
            >
              <Palette className="h-4 w-4" />
              <span>Theme &amp; Mode Settings</span>
            </button>
          )}
          {PUBLIC_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const active = customerSection === sec.id;
            return (
              <div key={sec.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => handleJump(sec.id)}
                  className={`w-full flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-left transition-colors ${
                    active
                      ? 'bg-gradient-to-r from-[#00f0ff]/25 to-[#34d399]/20 text-white border border-cyan-300/40'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-4 w-4 text-cyan-300" />
                  <span>{sec.label}</span>
                </button>
                <div className="pl-5 grid grid-cols-1 gap-0.5 border-l border-white/10 ml-3">
                  {sec.items.map((item) => (
                    <button
                      key={item.anchor}
                      type="button"
                      onClick={() => handleJump(sec.id, item.anchor)}
                      className="text-left rounded-lg px-2.5 py-1 text-xs text-slate-300 hover:text-white hover:bg-white/[0.06]"
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </header>
  );
}
