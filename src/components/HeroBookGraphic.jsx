import React, { useEffect, useState } from 'react';
import { BookOpen, Cpu, Radio, CheckCircle2, Sparkles, Volume2 } from 'lucide-react';

const SIMULATION_STAGES = [
  {
    id: 'S0',
    title: 'S0: WAITING_FOR_STUDENT',
    subtitle: 'MFRC522 Polling @ 13.56 MHz (SPI)',
    litZone: -1,
    indicator: 'STANDBY',
    lcdLine1: 'Please Tap Your ',
    lcdLine2: 'Student ID Card ',
  },
  {
    id: 'S1',
    title: 'S1: WAITING_FOR_BOOK',
    subtitle: 'Patron Authenticated • 18s Non-Blocking Window',
    litZone: -1,
    indicator: 'GREEN LED',
    lcdLine1: 'ID OK: PATRON   ',
    lcdLine2: 'Tap Your Book...',
  },
  {
    id: 'GUIDE',
    title: 'WS2812B SHELF ZONE LIT (GPIO 13)',
    subtitle: '15-LED Segment Illuminated • 16×2 LCD Scrolling Title',
    litZone: 0,
    indicator: 'ZONE 1 LIT',
    lcdLine1: 'ShelfSense Book ',
    lcdLine2: 'Shelf:1  Rack:1 ',
  },
  {
    id: 'SYNC',
    title: 'CONFIRMED & CORE 0 CLOUD SYNC',
    subtitle: 'Green LED + Buzzer (GPIO 25/27) • Firestore Queued',
    litZone: 0,
    indicator: 'BUZZER + SYNC',
    lcdLine1: 'ShelfSense Ready',
    lcdLine2: ' Smart Library  ',
  },
];

const SHELF_ZONES = [
  { label: 'Zone 1', coords: 'S1 • R1', leds: '0–14' },
  { label: 'Zone 2', coords: 'S2 • R1', leds: '15–29' },
  { label: 'Zone 3', coords: 'S3 • R1', leds: '30–44' },
  { label: 'Zone 4', coords: 'S4 • R3', leds: '45–59' },
];

export default function HeroBookGraphic({ telemetry }) {
  const [stageIndex, setStageIndex] = useState(2);
  const [autoCycle, setAutoCycle] = useState(true);

  useEffect(() => {
    if (!autoCycle) return undefined;
    const timer = setInterval(() => {
      setStageIndex((prev) => (prev + 1) % SIMULATION_STAGES.length);
    }, 3400);
    return () => clearInterval(timer);
  }, [autoCycle]);

  const stage = SIMULATION_STAGES[stageIndex];
  const latestLog = telemetry?.latestLog;
  const hasLiveLog = Boolean(latestLog);
  const targetRack = latestLog?.rack ?? '—';
  const targetShelf = latestLog?.shelf ?? '—';
  const sampleTitle = hasLiveLog
    ? latestLog.eventType === 'STUDENT_SCAN_SUCCESS'
      ? `${latestLog.studentName || 'Student'} • Waiting for Book Scan`
      : latestLog.bookTitle || latestLog.action || latestLog.eventType || 'Scanned Book'
    : telemetry?.publicHasError || telemetry?.hasError
    ? 'Firestore Read Blocked (Check Rules)'
    : telemetry?.isLoading
    ? 'Syncing live Firestore stream...'
    : 'No live scan logs recorded yet';
  const sampleUid = hasLiveLog
    ? latestLog.bookUID || latestLog.studentUID || latestLog.id
    : telemetry?.publicHasError || telemetry?.hasError
    ? 'CHECK RULES'
    : 'AWAITING SCAN';

  // Highlight matching live shelf zone if live log exists during GUIDE/SYNC stages
  const resolvedZoneIdx =
    stage.litZone >= 0
      ? hasLiveLog && Number(latestLog.shelf) >= 1 && Number(latestLog.shelf) <= 4
        ? Number(latestLog.shelf) - 1
        : stage.litZone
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
                13.56 MHz RC522 Core
              </p>
              <p className="text-xs text-slate-300 font-medium">{stage.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAutoCycle((prev) => !prev)}
            className="rounded-full bg-white/[0.06] border border-white/15 px-2.5 py-1 font-mono text-[10px] text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            {autoCycle ? 'AUTO CYCLE: ON' : 'PAUSED'}
          </button>
        </div>

        {/* Central Animated SVG Core + WS2812B Zone Matrix */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 py-5 items-center">
          {/* Left SVG: Concentric RFID Waves + Tagged Book */}
          <div className="sm:col-span-6 relative flex items-center justify-center">
            <svg
              viewBox="0 0 240 220"
              className="w-full max-w-[230px] h-auto overflow-visible"
              role="img"
              aria-label="Animated 13.56 MHz RFID book scanning and wave field"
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
                fontFamily="JetBrains Mono, monospace"
                letterSpacing="1.2"
              >
                RC522 • 3.3V SPI
              </text>

              {/* Floating RFID Tagged Book */}
              <g
                className="transition-transform duration-700"
                style={{
                  transform:
                    stage.id === 'S1' || stage.id === 'GUIDE'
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
                  stroke={stage.id === 'SYNC' ? 'var(--theme-accent-2, #34d399)' : 'var(--theme-accent, #00f0ff)'}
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

          {/* Right Mini WS2812B 4-Zone Shelf Strip + 16x2 I2C LCD Preview */}
          <div className="sm:col-span-6 space-y-3">
            {/* Coordinate Hash Badge */}
            <div className="rounded-2xl bg-black/40 border border-white/10 p-3">
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                <span>SPATIAL HASH MAPPING</span>
                <span className="text-cyan-300">f(uid) → (S, R)</span>
              </div>
              <p className="text-xs font-semibold text-white truncate" title={sampleTitle}>
                {sampleTitle}
              </p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] text-emerald-300 bg-emerald-400/10 border border-emerald-400/25 rounded px-1.5 py-0.5">
                  {sampleUid}
                </span>
                <span className="font-mono text-[11px] font-semibold text-cyan-300">
                  Shelf {targetShelf} • Rack {targetRack}
                </span>
              </div>
            </div>

            {/* 60-LED WS2812B Strip Zone Matrix */}
            <div className="rounded-2xl bg-black/40 border border-white/10 p-3">
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-2">
                <span>WS2812B 60-LED STRIP</span>
                <span className={resolvedZoneIdx >= 0 ? 'text-emerald-300' : 'text-slate-400'}>
                  {resolvedZoneIdx >= 0 ? `ZONE ${resolvedZoneIdx + 1} LIT` : '60 LEDs IDLE'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {SHELF_ZONES.map((zone, idx) => {
                  const isLit = idx === resolvedZoneIdx;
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
                        <span className="font-mono text-[10px] text-slate-300">
                          {zone.coords}
                        </span>
                        {isLit ? (
                          <Sparkles className="h-3 w-3 text-emerald-300" />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-slate-700" />
                        )}
                      </div>
                      <p className="mt-1 font-mono text-[10px] font-semibold text-white">
                        {isLit ? `LEDs ${zone.leds} ON` : `LEDs ${zone.leds}`}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Simulated 16x2 I2C LCD Screen */}
            <div className="rounded-xl bg-[#041d15] border border-emerald-400/35 px-3 py-2 font-mono text-[11px] leading-snug text-emerald-300 shadow-inner">
              <div className="flex items-center justify-between text-[9px] text-emerald-400/70 mb-0.5">
                <span>16×2 PCF8574 I2C LCD</span>
                <span>0x27 • G21/22</span>
              </div>
              <div className="tracking-wider">{stage.lcdLine1}</div>
              <div className="tracking-wider text-emerald-200">{stage.lcdLine2}</div>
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
                className={`rounded-xl px-2 py-1.5 text-center font-mono text-[10px] font-semibold transition-all ${
                  active
                    ? 'bg-cyan-400/20 border border-cyan-300/45 text-cyan-200'
                    : 'bg-white/[0.03] border border-transparent text-slate-400 hover:text-slate-200 hover:bg-white/[0.06]'
                }`}
              >
                {item.id}
              </button>
            );
          })}
        </div>

        {/* Footer Micro-Specs */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Cpu className="h-3.5 w-3.5 text-cyan-300" />
            FreeRTOS AMP (Core 1 UI • Core 0 Sync)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Volume2 className="h-3.5 w-3.5 text-emerald-300" />
            G25/G26 LEDs • G27 Buzzer • {telemetry?.totalBooks ?? 0} Tags
          </span>
        </div>
      </div>
    </div>
  );
}
