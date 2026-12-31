import React, { useEffect, useState } from 'react';
import { Radio, Sparkles, Volume2, WifiOff } from 'lucide-react';
import { getFriendlyEventInfo } from '../core/friendlyLabels.js';
import { getLcdScreenForEvent, getLcdScreenForStage } from '../core/lcdMessages.js';

const SIMULATION_STAGES = [
  {
    id: '1',
    shortLabel: 'Card',
    title: 'Step 1: Ready for Student Card',
    subtitle: 'Tap your library ID card to start',
    litZone: -1,
    indicator: 'STANDBY',
  },
  {
    id: '2',
    shortLabel: 'Book',
    title: 'Step 2: Scan Your Book',
    subtitle: 'Hold the book sticker over the reader',
    litZone: -1,
    indicator: 'CARD OK',
  },
  {
    id: '3',
    shortLabel: 'Light',
    title: 'Step 3: Follow the Green Light',
    subtitle: 'Exact spot lights up with soft white guides',
    litZone: 0,
    indicator: 'SPOT LIT',
  },
  {
    id: '4',
    shortLabel: 'Done',
    title: 'Step 4: Confirmed & Saved',
    subtitle: 'Friendly chime confirms the return live',
    litZone: 0,
    indicator: 'RETURNED',
  },
];

const SHELF_ZONES = [
  { rack: 2, label: 'Rack 2 (Top)', coords: 'Shelf 1 • Spots 4–6', leds: 'Light Guide' },
  { rack: 1, label: 'Rack 1 (Bottom)', coords: 'Shelf 1 • Spots 1–3', leds: 'Light Guide' },
];

export default function HeroBookGraphic({ telemetry }) {
  const [stageIndex, setStageIndex] = useState(2);
  const [autoCycle, setAutoCycle] = useState(true);
  const [lcdTick, setLcdTick] = useState(0);

  useEffect(() => {
    if (!autoCycle) return undefined;
    const timer = setInterval(() => {
      setStageIndex((prev) => (prev + 1) % SIMULATION_STAGES.length);
    }, 3400);
    return () => clearInterval(timer);
  }, [autoCycle]);

  // Alternate 16×2 LCD pages every 2s for wrong-spot alerts & Step 3 guidance (mirrors main.cpp)
  useEffect(() => {
    const timer = setInterval(() => {
      setLcdTick((prev) => (prev + 1) % 1000);
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  const stage = SIMULATION_STAGES[stageIndex];
  const latestLog = telemetry?.latestLog;
  const wrongShelfAlert = telemetry?.latestWrongShelfAlert || null;
  const hasLiveLog = Boolean(latestLog);
  const targetRack = latestLog?.rack > 0 ? latestLog.rack : '—';
  const targetShelf = latestLog?.shelf > 0 ? latestLog.shelf : '—';
  const lcdScreen = wrongShelfAlert
    ? getLcdScreenForEvent(wrongShelfAlert, { page: lcdTick % 2 })
    : getLcdScreenForStage(stage.id, {
        studentName: latestLog?.studentName || '',
        bookTitle: latestLog?.bookTitle || '',
        shelf: latestLog?.shelf > 0 ? latestLog.shelf : 1,
        rack: latestLog?.rack > 0 ? latestLog.rack : 1,
        remSec: 18 - (lcdTick % 6) * 2,
        phase: lcdTick % 2 === 0 ? 'prompt' : 'rack',
      });
  const lcdModeLabel = wrongShelfAlert ? 'Alert' : '16×2 LCD';
  const lcdBoxClasses =
    lcdScreen.tone === 'alert'
      ? 'bg-[#2a090d] border-rose-400/60 text-rose-200'
      : 'bg-[#041d15] border-emerald-400/35 text-emerald-300';
  const lcdHeaderClasses =
    lcdScreen.tone === 'alert' ? 'text-rose-300/80' : 'text-emerald-400/70';
  const lcdLine2Classes =
    lcdScreen.tone === 'alert' ? 'text-rose-100' : 'text-emerald-200';
  const sampleTitle = hasLiveLog
    ? latestLog.eventType === 'STUDENT_SCAN_SUCCESS'
      ? `${latestLog.studentName || 'Student'} • Waiting for Book Scan`
      : latestLog.eventType === 'BOOK_WRONG_SHELF'
      ? `${latestLog.bookTitle || 'Book'} • Placed in Wrong Spot`
      : latestLog.bookTitle || getFriendlyEventInfo(latestLog.eventType).label
    : telemetry?.publicHasError || telemetry?.hasError
    ? 'Live updates temporarily unavailable'
    : telemetry?.isLoading
    ? 'Loading latest activity...'
    : 'Ready for the next scan';
  const sampleStatusLabel = hasLiveLog
    ? getFriendlyEventInfo(latestLog.eventType).label
    : telemetry?.publicHasError || telemetry?.hasError
    ? 'Offline'
    : 'Standby';

  // Highlight matching live rack zone during GUIDE/SYNC stages (Rack 2 Top or Rack 1 Bottom)
  const resolvedRackNum =
    stage.litZone >= 0
      ? hasLiveLog && (Number(latestLog.rack) === 1 || Number(latestLog.rack) === 2)
        ? Number(latestLog.rack)
        : 1
      : -1;

  return (
    <div className="relative w-full max-w-xl mx-auto">
      {/* Ambient Radial Aura Behind Card */}
      <div
        aria-hidden="true"
        className="absolute -inset-6 rounded-[36px] bg-gradient-to-tr from-[#00f0ff]/20 via-emerald-400/10 to-transparent blur-3xl pointer-events-none"
      />

      <div className="liquid-glass rounded-3xl p-5 sm:p-6 overflow-hidden">
        {/* Top Telemetry Header */}
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-400/15 border border-cyan-300/30 text-cyan-300">
              <Radio className="h-4 w-4" />
            </span>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-cyan-300">
                Live Shelf Preview
              </p>
              <p className="text-xs text-slate-300 font-medium">{stage.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAutoCycle((prev) => !prev)}
            className="rounded-full bg-white/[0.06] border border-white/15 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            {autoCycle ? 'Auto Play: On' : 'Paused'}
          </button>
        </div>

        {/* Central Animated SVG Book + Shelf Light Guide Preview */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 py-5 items-center">
          {/* Left SVG: Smart Tag Waves + Book */}
          <div className="sm:col-span-6 relative flex items-center justify-center">
            <svg
              viewBox="0 0 240 220"
              className="w-full max-w-[230px] h-auto overflow-visible"
              role="img"
              aria-label="Illustration showing a tagged library book being scanned on the smart reader"
            >
              <defs>
                <radialGradient id="rfidFieldGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--theme-accent, #00f0ff)" stopOpacity="0.32" />
                  <stop offset="65%" stopColor="var(--theme-accent-2, #34d399)" stopOpacity="0.1" />
                  <stop offset="100%" stopColor="#04080a" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="bookCoverGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--theme-svg-surface-alt, #0f293a)" />
                  <stop offset="100%" stopColor="var(--theme-svg-surface, #07131c)" />
                </linearGradient>
              </defs>

              {/* Soft Field Aura */}
              <circle cx="120" cy="110" r="95" fill="url(#rfidFieldGlow)" />

              {/* Concentric 13.56 MHz Wave Rings */}
              <circle
                cx="120"
                cy="110"
                r="46"
                fill="none"
                stroke="var(--theme-accent, #00f0ff)"
                strokeOpacity="0.55"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <circle
                cx="120"
                cy="110"
                r="68"
                fill="none"
                stroke="var(--theme-accent-2, #34d399)"
                strokeOpacity="0.4"
                strokeWidth="1"
              />
              <circle
                cx="120"
                cy="110"
                r="88"
                fill="none"
                stroke="var(--theme-accent, #00f0ff)"
                strokeOpacity="0.25"
                strokeWidth="1"
                className="animate-pulse-ring origin-center"
                style={{ transformOrigin: '120px 110px' }}
              />

              {/* RC522 Reader PCB Antenna Pad */}
              <rect
                x="58"
                y="144"
                width="124"
                height="48"
                rx="10"
                fill="var(--theme-svg-surface, #07141f)"
                stroke="var(--theme-accent, #00f0ff)"
                strokeOpacity="0.45"
                strokeWidth="1.4"
              />
              <rect
                x="68"
                y="153"
                width="104"
                height="30"
                rx="6"
                fill="none"
                stroke="var(--theme-accent-2, #34d399)"
                strokeOpacity="0.5"
                strokeWidth="1"
                strokeDasharray="3 2"
              />
              <text
                x="120"
                y="172"
                textAnchor="middle"
                fill="var(--theme-accent-ink, #7dd3fc)"
                fontSize="8.5"
                fontFamily="Inter, system-ui, sans-serif"
                fontWeight="600"
                letterSpacing="0.8"
              >
                SMART READER
              </text>

              {/* Floating Tagged Book */}
              <g
                className="transition-transform duration-700"
                style={{
                  transform:
                    stage.id === '2' || stage.id === '3'
                      ? 'translate3d(0, 6px, 0)'
                      : 'translate3d(0, -6px, 0)',
                }}
              >
                <rect
                  x="76"
                  y="40"
                  width="88"
                  height="88"
                  rx="10"
                  fill="url(#bookCoverGrad)"
                  stroke={stage.id === '4' ? 'var(--theme-accent-2, #34d399)' : 'var(--theme-accent, #00f0ff)'}
                  strokeWidth="1.6"
                />
                <rect x="76" y="40" width="14" height="88" rx="4" fill="var(--theme-accent, #00f0ff)" fillOpacity="0.22" />
                <line x1="100" y1="58" x2="148" y2="58" stroke="var(--theme-svg-ink, #e2e8f0)" strokeOpacity="0.65" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="100" y1="68" x2="136" y2="68" stroke="var(--theme-svg-muted, #94a3b8)" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />

                {/* Embedded Passive MIFARE 1K RFID Chip & Coil */}
                <rect
                  x="104"
                  y="84"
                  width="42"
                  height="28"
                  rx="5"
                  fill="var(--theme-accent, #00f0ff)"
                  fillOpacity="0.1"
                  stroke="var(--theme-accent-2, #34d399)"
                  strokeWidth="1.2"
                />
                <circle cx="115" cy="98" r="3" fill="var(--theme-accent, #00f0ff)" />
                <path
                  d="M123 93C126 95.5 126 100.5 123 103M129 90C134 94 134 102 129 106"
                  fill="none"
                  stroke="var(--theme-accent-2, #34d399)"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </g>

              {/* Scan Beam Line */}
              <line
                x1="64"
                y1="134"
                x2="176"
                y2="134"
                stroke="var(--theme-accent, #00f0ff)"
                strokeWidth="1.5"
                strokeOpacity="0.7"
                className="animate-scan-sweep"
              />
            </svg>
          </div>

          {/* Right Mini Shelf Lights + Screen Preview */}
          <div className="sm:col-span-6 space-y-3">
            {/* Latest Scan Card */}
            <div className="rounded-2xl bg-black/40 border border-white/10 p-3">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                <span>Latest Scan</span>
                <span className="text-cyan-300 font-medium">Instant Match</span>
              </div>
              <p className="text-xs font-semibold text-white truncate" title={sampleTitle}>
                {sampleTitle}
              </p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-emerald-300 bg-emerald-400/10 border border-emerald-400/25 rounded-full px-2 py-0.5">
                  {sampleStatusLabel}
                </span>
                <span className="text-[11px] font-semibold text-cyan-300">
                  Shelf {targetShelf} • Rack {targetRack}
                </span>
              </div>
            </div>

            {/* Shelf Guide Light Matrix */}
            <div className="rounded-2xl bg-black/40 border border-white/10 p-3">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400 mb-2">
                <span>Shelf Guide Lights</span>
                <span className={resolvedRackNum > 0 ? 'text-emerald-300 font-medium' : 'text-slate-400'}>
                  {resolvedRackNum > 0 ? `Rack ${resolvedRackNum} Lit` : 'Standing By'}
                </span>
              </div>
              <div className="space-y-2">
                {SHELF_ZONES.map((zone) => {
                  const isLit = zone.rack === resolvedRackNum;
                  return (
                    <div
                      key={zone.label}
                      className={`rounded-xl px-2.5 py-2 border transition-all duration-300 ${
                        isLit
                          ? 'bg-emerald-400/15 border-emerald-300/55 shadow-mint-pulse'
                          : 'bg-white/[0.03] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-slate-200">
                          {zone.label}
                        </span>
                        {isLit ? (
                          <Sparkles className="h-3 w-3 text-emerald-300" />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-slate-700" />
                        )}
                      </div>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {isLit ? 'Spot Lit Green' : zone.coords}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Simulated 16×2 Shelf LCD (exact character-for-character match to src/main.cpp) */}
            <div
              className={`rounded-xl border px-3 py-2 font-mono text-[11px] leading-snug shadow-inner transition-colors duration-300 ${lcdBoxClasses}`}
            >
              <div
                className={`flex items-center justify-between text-[9px] mb-0.5 font-sans uppercase tracking-wider ${lcdHeaderClasses}`}
              >
                <span>Shelf Display Screen</span>
                <span>{lcdModeLabel}</span>
              </div>
              <div className="tracking-wider whitespace-pre" data-lcd-line="1">
                {lcdScreen.line1}
              </div>
              <div
                className={`tracking-wider whitespace-pre ${lcdLine2Classes}`}
                data-lcd-line="2"
              >
                {lcdScreen.line2}
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Stage Selector Strip */}
        <div className="grid grid-cols-4 gap-1.5 pt-3 border-t border-white/10">
          {SIMULATION_STAGES.map((item, idx) => {
            const active = idx === stageIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setAutoCycle(false);
                  setStageIndex(idx);
                }}
                className={`rounded-xl px-2 py-1.5 text-center text-[11px] font-semibold transition-all ${
                  active
                    ? 'bg-cyan-400/20 border border-cyan-300/45 text-cyan-200'
                    : 'bg-white/[0.03] border border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.06]'
                }`}
              >
                {item.id}. {item.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Footer Highlights */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5 text-cyan-300" />
            Works even without Wi-Fi
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Volume2 className="h-3.5 w-3.5 text-emerald-300" />
            1 shelf • 2 racks • {telemetry?.totalBooks ?? 0} books tracked
          </span>
        </div>
      </div>
    </div>
  );
}
