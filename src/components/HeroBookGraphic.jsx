import React, { useEffect, useState } from 'react';
import { BookOpen, Cpu, Radio, CheckCircle2, Lock, Unlock } from 'lucide-react';

const SIMULATION_STAGES = [
  {
    id: 'S0',
    title: 'S0: WAITING_FOR_STUDENT',
    subtitle: 'MFRC522 Polling @ 13.56 MHz',
    servoAngle: 0,
    switchClosed: false,
    accent: 'cyan',
    lcdLine1: 'SHELFSENSE READY',
    lcdLine2: 'TAP STUDENT ID  ',
  },
  {
    id: 'S1',
    title: 'S1: WAITING_FOR_BOOK',
    subtitle: 'Student Authenticated • Scan Book Tag',
    servoAngle: 0,
    switchClosed: false,
    accent: 'sky',
    lcdLine1: 'ID OK: PATRON   ',
    lcdLine2: 'SCAN BOOK RFID  ',
  },
  {
    id: 'UNLOCK',
    title: 'TARGET SHELF UNLOCKED (90°)',
    subtitle: 'Wrong Shelves Locked 0° • 18s Timer',
    servoAngle: 90,
    switchClosed: false,
    accent: 'emerald',
    lcdLine1: 'RACK 1 • SHELF 1',
    lcdLine2: 'SERVO 90 DEG [18]',
  },
  {
    id: 'VERIFIED',
    title: 'ROLLER-LEVER SWITCH CLOSED',
    subtitle: 'Physical Placement Confirmed • NVS + Cloud Sync',
    servoAngle: 0,
    switchClosed: true,
    accent: 'mint',
    lcdLine1: 'PLACED VERIFIED ',
    lcdLine2: 'LOCKED 0° • SYNC',
  },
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
    ? latestLog.bookTitle || 'Untitled Book'
    : telemetry?.hasError
    ? 'Firestore Read Blocked (Permission Denied)'
    : telemetry?.isLoading
    ? 'Syncing live Firestore stream...'
    : 'No live scan logs recorded yet';
  const sampleUid = hasLiveLog
    ? latestLog.bookUID || latestLog.id
    : telemetry?.hasError
    ? 'CHECK RULES'
    : 'AWAITING SCAN';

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
                13.56 MHz MFRC522 Core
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

        {/* Central Animated SVG Core + Rack Matrix */}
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
                  <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.32" />
                  <stop offset="65%" stopColor="#34d399" stopOpacity="0.1" />
                  <stop offset="100%" stopColor="#04080a" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="bookCoverGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#0f293a" />
                  <stop offset="100%" stopColor="#07131c" />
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
                stroke="#00f0ff"
                strokeOpacity="0.45"
                strokeWidth="1.2"
                strokeDasharray="4 4"
              />
              <circle
                cx="120"
                cy="110"
                r="68"
                fill="none"
                stroke="#34d399"
                strokeOpacity="0.32"
                strokeWidth="1"
              />
              <circle
                cx="120"
                cy="110"
                r="88"
                fill="none"
                stroke="#00f0ff"
                strokeOpacity="0.2"
                strokeWidth="1"
                className="animate-pulse-ring origin-center"
                style={{ transformOrigin: '120px 110px' }}
              />

              {/* MFRC522 Reader PCB Antenna Pad */}
              <rect
                x="58"
                y="144"
                width="124"
                height="48"
                rx="10"
                fill="#07141f"
                stroke="rgba(0,240,255,0.4)"
                strokeWidth="1.4"
              />
              <rect
                x="68"
                y="153"
                width="104"
                height="30"
                rx="6"
                fill="none"
                stroke="rgba(52,211,153,0.45)"
                strokeWidth="1"
                strokeDasharray="3 2"
              />
              <text
                x="120"
                y="172"
                textAnchor="middle"
                fill="#7dd3fc"
                fontSize="8.5"
                fontFamily="JetBrains Mono, monospace"
                letterSpacing="1.2"
              >
                MFRC522 • 3.3V SPI
              </text>

              {/* Floating RFID Tagged Book */}
              <g
                className="transition-transform duration-700"
                style={{
                  transform:
                    stage.id === 'S1' || stage.id === 'UNLOCK'
                      ? 'translate3d(0, 6px, 0)'
                      : 'translate3d(0, -6px, 0)',
                }}
              >
                {/* Book Body */}
                <rect
                  x="76"
                  y="40"
                  width="88"
                  height="88"
                  rx="10"
                  fill="url(#bookCoverGrad)"
                  stroke={stage.id === 'VERIFIED' ? '#34d399' : '#00f0ff'}
                  strokeWidth="1.6"
                />
                {/* Book Spine Accent */}
                <rect x="76" y="40" width="14" height="88" rx="4" fill="rgba(0,240,255,0.2)" />
                {/* Book Cover Lines */}
                <line x1="100" y1="58" x2="148" y2="58" stroke="#e2e8f0" strokeOpacity="0.65" strokeWidth="2.5" strokeLinecap="round" />
                <line x1="100" y1="68" x2="136" y2="68" stroke="#94a3b8" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />

                {/* Embedded Passive MIFARE 1K RFID Chip & Coil */}
                <rect
                  x="104"
                  y="84"
                  width="42"
                  height="28"
                  rx="5"
                  fill="rgba(0,240,255,0.08)"
                  stroke="#34d399"
                  strokeWidth="1.2"
                />
                <circle cx="115" cy="98" r="3" fill="#00f0ff" />
                <path
                  d="M123 93C126 95.5 126 100.5 123 103M129 90C134 94 134 102 129 106"
                  fill="none"
                  stroke="#34d399"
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
                stroke="#00f0ff"
                strokeWidth="1.5"
                strokeOpacity="0.7"
                className="animate-scan-sweep"
              />
            </svg>
          </div>

          {/* Right Mini Smart Rack Servo Matrix + 20x4 LCD Preview */}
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
                  UID {sampleUid}
                </span>
                <span className="font-mono text-[11px] font-semibold text-cyan-300">
                  Shelf {targetShelf} • Rack {targetRack}
                </span>
              </div>
            </div>

            {/* 2x2 Selective Servo Barrier Matrix */}
            <div className="rounded-2xl bg-black/40 border border-white/10 p-3">
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-2">
                <span>SERVO BARRIERS</span>
                <span className={stage.servoAngle === 90 ? 'text-cyan-300' : 'text-emerald-300'}>
                  {stage.servoAngle === 90 ? 'TARGET 90° OPEN' : 'ALL LOCKED 0°'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[1, 2, 3, 4].map((slot) => {
                  const isTarget = slot === 1;
                  const unlocked = isTarget && stage.servoAngle === 90;
                  const verified = isTarget && stage.switchClosed;
                  return (
                    <div
                      key={slot}
                      className={`rounded-xl px-2.5 py-2 border transition-all duration-300 ${
                        unlocked
                          ? 'bg-cyan-400/15 border-cyan-300/50 shadow-cyan-pulse'
                          : verified
                          ? 'bg-emerald-400/15 border-emerald-300/50'
                          : 'bg-white/[0.03] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] text-slate-300">
                          S{slot}
                        </span>
                        {unlocked ? (
                          <Unlock className="h-3 w-3 text-cyan-300" />
                        ) : verified ? (
                          <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                        ) : (
                          <Lock className="h-3 w-3 text-slate-500" />
                        )}
                      </div>
                      <p className="mt-1 font-mono text-[10px] font-semibold text-white">
                        {unlocked ? '90° OPEN' : verified ? 'SW CLOSED' : '0° LOCKED'}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Simulated 20x4 I2C LCD Screen */}
            <div className="rounded-xl bg-[#041d15] border border-emerald-400/35 px-3 py-2 font-mono text-[11px] leading-snug text-emerald-300 shadow-inner">
              <div className="flex items-center justify-between text-[9px] text-emerald-400/70 mb-0.5">
                <span>PCF8574 I2C LCD</span>
                <span>0x27</span>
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
            FreeRTOS Dual-Core (Core 1 Poll • Core 0 Sync)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 text-emerald-300" />
            {telemetry?.totalBooks ?? 0} Live Tags Indexed
          </span>
        </div>
      </div>
    </div>
  );
}
