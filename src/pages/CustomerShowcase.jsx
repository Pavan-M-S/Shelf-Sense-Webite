import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Database,
  GraduationCap,
  HardDrive,
  Layers,
  Lock,
  Radio,
  ShieldAlert,
  Sparkles,
  Users,
  WifiOff,
  Zap,
} from 'lucide-react';
import DataTable from '../components/DataTable.jsx';
import HeroBookGraphic from '../components/HeroBookGraphic.jsx';
import RawDocDrawer from '../components/RawDocDrawer.jsx';
import SmartRackVisualizer from '../components/SmartRackVisualizer.jsx';
import { COLLECTION_COLUMNS, COLLECTION_NAMES } from '../core/schemas.js';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Student ID Tap',
    badge: 'S0 → S1',
    detail:
      'Patron taps a passive MIFARE Classic 1K student card against the 13.56 MHz MFRC522 SPI reader (3.3V rail). Core 1 authenticates the UID in under 50 ms against NVS Flash.',
    hardware: 'MFRC522 • 3.3V SPI • Green Status LED',
  },
  {
    step: '02',
    title: 'Book RFID Scan',
    badge: 'f(uid) → (S, R)',
    detail:
      'Patron scans the book tag. The Spatial Coordinate Hash maps the book UID directly to its exact (Shelf, Rack) destination while the 20×4 I2C LCD guides the patron.',
    hardware: 'MIFARE 1K Book Tag • PCF8574 I2C LCD',
  },
  {
    step: '03',
    title: 'Selective 90° Servo Unlock',
    badge: 'TARGET 90° • OTHERS 0°',
    detail:
      'Only the target shelf servo barrier arm rotates from 0° to 90° under a non-blocking 15s–18s countdown timer. Every wrong shelf remains physically locked at 0°.',
    hardware: 'SG90 / MG90S Servo Array • Non-Blocking Timer',
  },
  {
    step: '04',
    title: 'Rear Roller-Lever Switch Verification',
    badge: 'SW CLOSED → SYNC',
    detail:
      'Sliding the book all the way to the back wall depresses the mechanical roller-lever verification switch, proving physical placement before re-locking at 0° and queuing Firestore sync.',
    hardware: 'Roller-Lever Microswitch • FreeRTOS FIFO (N=10)',
  },
];

const CAPABILITIES = [
  {
    icon: HardDrive,
    title: 'Sub-50ms Offline NVS Cache',
    tag: '20-Record Buffer',
    description:
      'Stores book/student UID tables and a 20-record circular off_logs buffer in ESP32 NVS Flash so circulation never stalls during Wi-Fi outages.',
    accent: 'cyan',
  },
  {
    icon: Lock,
    title: 'Selective Mechanical Servo Locking',
    tag: '0° / 90° Barrier',
    description:
      'Misplacement becomes physically impossible: non-target shelves stay locked at 0° while only the destination shelf opens to 90° for 15s–18s.',
    accent: 'emerald',
  },
  {
    icon: CheckCircle2,
    title: 'Roller-Lever Physical Verification',
    tag: 'Zero Ghost Check-Ins',
    description:
      'Back-wall mechanical roller-lever microswitches verify true physical insertion before updating availability and closing the barrier.',
    accent: 'cyan',
  },
  {
    icon: Cpu,
    title: 'Dual-Core FreeRTOS Multiprocessing',
    tag: 'AMP Core 1 + Core 0',
    description:
      'Core 1 runs deterministic RFID/switch/LCD polling while Core 0 handles asynchronous HTTPS/TLS Firestore sync via a bounded FIFO queue (N = 10).',
    accent: 'indigo',
  },
  {
    icon: ShieldAlert,
    title: 'Security & Walk-Away Alerts',
    tag: 'SECURITY_ALERT',
    description:
      'Triggers active piezo buzzer alarms, red status LEDs, and real-time SECURITY_ALERT / SESSION_TIMEOUT cloud logs if a session expires or misfires.',
    accent: 'amber',
  },
  {
    icon: Zap,
    title: 'Set-Difference Flash Wear Levelling',
    tag: 'Δ Delta Sync',
    description:
      'Computes the symmetric set difference Δ between cloud and NVS cache so only changed records trigger Flash writes, extending ESP32 memory lifespan.',
    accent: 'emerald',
  },
];

const HARDWARE_SPECS = [
  {
    name: 'ESP32 DevKit V1',
    role: 'Dual-Core Microcontroller',
    spec: 'Xtensa LX6 @ 240 MHz • Wi-Fi • FreeRTOS AMP (Core 1 Poll / Core 0 TLS Sync)',
    rail: '5V VIN / 3.3V Logic',
  },
  {
    name: 'MFRC522 13.56 MHz Reader',
    role: 'RFID SPI Transceiver',
    spec: 'ISO/IEC 14443-A • Passive MIFARE Classic 1K Student Cards & Book Tags',
    rail: 'Strictly 3.3V Rail',
  },
  {
    name: '20×4 / 16×2 I2C LCD',
    role: 'Patron Guidance Display',
    spec: 'PCF8574 I2C Backpack (SDA/SCL) • Live Shelf Prompt & Countdown Readout',
    rail: '5V / Level-Matched I2C',
  },
  {
    name: 'SG90 / MG90S Servos',
    role: 'Selective Shelf Barriers',
    spec: '50 Hz PWM • 0° Locked Barrier / 90° Target Shelf Access (15s–18s Timer)',
    rail: 'Dedicated 5V Servo Rail',
  },
  {
    name: 'Roller-Lever Switches',
    role: 'Back-Wall Placement Sensor',
    spec: 'SPDT Mechanical Microswitch • Debounced Physical Insertion Verification',
    rail: '3.3V Input Pullup',
  },
  {
    name: 'Status LEDs & Active Buzzer',
    role: 'Audio-Visual Feedback',
    spec: 'Addressable LED Strip / 5mm Green & Red LEDs + 5V Active Piezo Buzzer',
    rail: '3.3V GPIO / 5V Buzzer',
  },
];

const FAQ_ITEMS = [
  {
    q: 'How does ShelfSense prevent misplaced books instead of merely detecting them?',
    a: 'Traditional smart shelves only report an error after a book has already been placed in the wrong slot. ShelfSense enforces spatial discipline physically: after scanning a book tag, only the destination shelf’s SG90/MG90S servo arm unlocks to 90° while every other shelf stays physically blocked at 0°, and a rear roller-lever switch verifies the book actually landed at the back wall.',
  },
  {
    q: 'What happens if the school library loses Wi-Fi connectivity?',
    a: 'Core 1 never waits on network I/O. It verifies student cards and book coordinates in under 50 ms using ESP32 Non-Volatile Storage (NVS Flash) and appends transactions into a 20-record circular off_logs buffer. Once Wi-Fi reconnects, Core 0 drains the bounded FIFO queue (N = 10) and syncs with Cloud Firestore automatically.',
  },
  {
    q: 'Why is the MFRC522 strictly powered on the 3.3V rail?',
    a: 'The MFRC522 RFID transceiver IC has a strict 3.3V maximum supply rating. Driving it from a clean 3.3V rail directly matches the ESP32 DevKit V1 GPIO voltage levels and prevents hardware damage or SPI brownout resets.',
  },
  {
    q: 'How does Symmetric Set-Difference Sync protect the ESP32 Flash memory?',
    a: 'Instead of rewriting the entire catalog on every sync cycle, the firmware computes Δ = (C \\ R) ∪ (R \\ C) ∪ {x ∈ C ∩ R | state_C(x) ≠ state_R(x)} and applies only incremental deltas, dramatically reducing NVS Flash erase/write wear.',
  },
  {
    q: 'Can public visitors modify books, students, or logs from this portal?',
    a: 'No. The public Customer Showcase is strictly read-only with zero write, edit, or delete controls rendered in the interface, and patron card UIDs are masked for privacy. Full CRUD management is gated behind the local passcode-protected Developer Admin Panel.',
  },
];

export default function CustomerShowcase({
  collections,
  telemetry,
  registerSection,
}) {
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [manualStepSelected, setManualStepSelected] = useState(false);
  const [activeTab, setActiveTab] = useState(COLLECTION_NAMES.BOOKS);
  const [inspectedRow, setInspectedRow] = useState(null);
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  const revealContainerRef = useRef(null);
  const workflowCardRef = useRef(null);

  // Scroll-sync the 4 operational steps as the user scrolls through #overview (until clicked)
  useEffect(() => {
    if (manualStepSelected || typeof window === 'undefined') return undefined;
    let frame = null;

    const syncStepOnScroll = () => {
      frame = null;
      const el = workflowCardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      if (rect.top < vh * 0.85 && rect.bottom > vh * 0.15) {
        const progress = Math.min(
          Math.max((vh * 0.75 - rect.top) / Math.max(rect.height * 0.85, 1), 0),
          0.999
        );
        const idx = Math.min(Math.floor(progress * WORKFLOW_STEPS.length), WORKFLOW_STEPS.length - 1);
        setActiveStepIdx(idx);
      }
    };

    const onScroll = () => {
      if (frame !== null) return;
      frame = window.requestAnimationFrame(syncStepOnScroll);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [manualStepSelected]);

  // 60fps IntersectionObserver for scroll-reveal cards
  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      return undefined;
    }

    const targets = document.querySelectorAll('.reveal-on-scroll');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const books = collections[COLLECTION_NAMES.BOOKS]?.data || [];
  const students = collections[COLLECTION_NAMES.STUDENTS]?.data || [];
  const libraryLogs = collections[COLLECTION_NAMES.LIBRARY_LOGS]?.data || [];

  const activeStep = WORKFLOW_STEPS[activeStepIdx];

  const tabOptions = [
    {
      id: COLLECTION_NAMES.BOOKS,
      label: 'Books Catalogue',
      count: books.length,
    },
    {
      id: COLLECTION_NAMES.LIBRARY_LOGS,
      label: 'Recent Library Activity',
      count: libraryLogs.length,
    },
    {
      id: COLLECTION_NAMES.STUDENTS,
      label: 'Authorized Patrons',
      count: students.length,
    },
  ];

  const publicTabConfig = useMemo(() => {
    if (activeTab === COLLECTION_NAMES.BOOKS) {
      return {
        rows: books,
        columns: COLLECTION_COLUMNS[COLLECTION_NAMES.BOOKS],
        loading: collections[COLLECTION_NAMES.BOOKS]?.loading,
        maskUidKeys: [],
        defaultSort: [{ key: 'rack', direction: 'asc' }],
      };
    }
    if (activeTab === COLLECTION_NAMES.LIBRARY_LOGS) {
      return {
        rows: libraryLogs,
        columns: COLLECTION_COLUMNS[COLLECTION_NAMES.LIBRARY_LOGS],
        loading: collections[COLLECTION_NAMES.LIBRARY_LOGS]?.loading,
        maskUidKeys: ['studentUID'],
        defaultSort: [{ key: 'timestamp', direction: 'desc' }],
      };
    }
    return {
      rows: students,
      columns: COLLECTION_COLUMNS[COLLECTION_NAMES.STUDENTS],
      loading: collections[COLLECTION_NAMES.STUDENTS]?.loading,
      maskUidKeys: ['id'],
      defaultSort: [{ key: 'name', direction: 'asc' }],
    };
  }, [activeTab, books, collections, libraryLogs, students]);

  return (
    <main ref={revealContainerRef} id="top" className="relative z-10 pb-20">
      {/* =====================================================================
          ZONE A — CYBER-LIBRARY VOID HERO + 5-KPI TELEMETRY STRIP
         ===================================================================== */}
      <section
        ref={registerSection('zone-a')}
        className="relative pt-10 sm:pt-14 pb-16 sm:pb-24 px-4 sm:px-6 overflow-hidden"
      >
        {/* Subtle Animated Floating Book Outlines & RFID Rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <svg
            viewBox="0 0 120 120"
            className="hidden md:block absolute top-14 left-[6%] w-24 h-24 text-cyan-400/15 animate-float-slow"
            fill="none"
          >
            <rect x="20" y="18" width="80" height="84" rx="10" stroke="currentColor" strokeWidth="1.5" />
            <line x1="36" y1="18" x2="36" y2="102" stroke="currentColor" strokeWidth="1.2" />
            <circle cx="70" cy="60" r="14" stroke="#34d399" strokeOpacity="0.25" strokeWidth="1.2" />
          </svg>
          <svg
            viewBox="0 0 120 120"
            className="hidden lg:block absolute bottom-16 right-[5%] w-28 h-28 text-emerald-400/15 animate-float-slow"
            style={{ animationDelay: '1.8s' }}
            fill="none"
          >
            <circle cx="60" cy="60" r="46" stroke="currentColor" strokeWidth="1" strokeDasharray="5 5" />
            <circle cx="60" cy="60" r="28" stroke="#00f0ff" strokeOpacity="0.22" strokeWidth="1.2" />
          </svg>
        </div>

        <div className="mx-auto max-w-7xl space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Hero Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-cyan-400/10 border border-cyan-300/30 px-3.5 py-1.5">
                <span className="h-2 w-2 rounded-full bg-[#00f0ff] animate-pulse" />
                <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-cyan-300">
                  REAL-TIME SMART LIBRARY AUTOMATION
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight leading-[1.06] text-white">
                Eliminate Misplaced{' '}
                <span className="bg-gradient-to-r from-[#00f0ff] via-cyan-200 to-[#34d399] bg-clip-text text-transparent">
                  Books Forever.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                <strong className="text-white font-semibold">ShelfSense</strong> combines 13.56 MHz
                RFID tagging, selective SG90/MG90S servo barrier locks, and rear roller-lever
                placement verification switches on an ESP32 FreeRTOS dual-core architecture—streaming
                every circulation event live to Cloud Firestore.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#live-catalogue"
                  className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-slate-950 bg-gradient-to-r from-[#00f0ff] to-[#34d399] hover:brightness-110 active:scale-[0.98] transition-all shadow-cyan-pulse"
                >
                  <span>Explore Live Catalogue</span>
                  <ArrowRight className="h-4 w-4" />
                </a>

                <a
                  href="#overview"
                  className="liquid-glass-pill inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white hover:bg-white/15 transition-all"
                >
                  <span>How It Works</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                  CBSE Science Exhibition • Team ID:{' '}
                  <code className="font-mono text-cyan-200">T26839871</code>
                </span>
                <span className="hidden sm:inline text-slate-600">|</span>
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="h-3.5 w-3.5 text-emerald-300" />
                  Team Epic Crafterz • UN SDG 4 (Target 4.A)
                </span>
              </div>
            </div>

            {/* Hero Right Animated RFID & Smart Rack Visual */}
            <div className="lg:col-span-6">
              <HeroBookGraphic telemetry={telemetry} />
            </div>
          </div>

          {/* 5-KPI Telemetry Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            <div className="liquid-glass liquid-glass-interactive rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Registered Books</span>
                <BookOpen className="h-4 w-4 text-cyan-300" />
              </div>
              <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-white">
                {telemetry.isLoading ? '—' : telemetry.totalBooks}
              </div>
              <p className="mt-1 font-mono text-[10px] text-cyan-300/80">
                LIVE • book_names
              </p>
            </div>

            <div className="liquid-glass liquid-glass-interactive rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Active Available</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              </div>
              <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-emerald-300">
                {telemetry.isLoading ? '—' : telemetry.activeBooks}
              </div>
              <p className="mt-1 font-mono text-[10px] text-slate-400">
                {telemetry.unavailableBooks} currently unavailable
              </p>
            </div>

            <div className="liquid-glass liquid-glass-interactive rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Verified Patrons</span>
                <Users className="h-4 w-4 text-cyan-300" />
              </div>
              <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-white">
                {telemetry.isLoading ? '—' : telemetry.totalStudents}
              </div>
              <p className="mt-1 font-mono text-[10px] text-emerald-300/85">
                {telemetry.activeStudents} active cards
              </p>
            </div>

            <div className="liquid-glass liquid-glass-interactive rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Offline NVS Lookup</span>
                <WifiOff className="h-4 w-4 text-sky-300" />
              </div>
              <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-cyan-200">
                &lt; 50 ms
              </div>
              <p className="mt-1 font-mono text-[10px] text-slate-400">
                20-record off_logs cache
              </p>
            </div>

            <div className="col-span-2 sm:col-span-1 liquid-glass liquid-glass-interactive rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>UN Mission Align</span>
                <GraduationCap className="h-4 w-4 text-emerald-300" />
              </div>
              <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-emerald-300">
                SDG 4
              </div>
              <p className="mt-1 font-mono text-[10px] text-slate-400">
                Quality Education • 4.A
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          ZONE B — DEEP MIDNIGHT SLATE: PROBLEM RATIONALE, 4-STEP FLOW & SMART RACK
         ===================================================================== */}
      <section
        id="overview"
        ref={registerSection('zone-b')}
        className="relative py-20 sm:py-24 px-4 sm:px-6 overflow-hidden border-t border-white/[0.06]"
      >
        {/* Blueprint Grid + Parallax Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 atmosphere-blueprint-grid"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-10 left-0 whitespace-nowrap font-mono font-black text-[4.5rem] sm:text-[7rem] tracking-tighter text-white/[0.025] select-none parallax-watermark"
        >
          SHELFSENSE // 13.56 MHz // SELECTIVE SERVO BARRIER // ROLLER-LEVER VERIFICATION
        </div>

        <div className="relative mx-auto max-w-7xl space-y-16">
          {/* Asymmetric Overview & Problem Statement */}
          <div className="reveal-on-scroll grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-cyan-300">
                • THE PROBLEM &amp; SOLUTION
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Physical Prevention Over Post-Hoc Detection
              </h2>
              <p className="text-slate-300 leading-relaxed text-sm sm:text-base">
                In school and campus libraries, a single book placed on the wrong shelf becomes
                effectively invisible to students searching the catalog. Passive RFID gates only
                discover mistakes hours or days later during manual inventory sweeps.
              </p>
              <p className="text-slate-400 leading-relaxed text-sm sm:text-base">
                <span className="text-white font-medium">ShelfSense</span> intervenes at the exact
                moment of return: by locking every wrong shelf behind a <code className="font-mono text-cyan-300">0°</code> servo
                barrier arm and confirming final insertion with a back-wall roller-lever switch,
                misplacement is prevented mechanically before the transaction completes.
              </p>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="liquid-glass rounded-2xl p-4">
                  <div className="font-mono text-lg font-bold text-cyan-300">0° vs 90°</div>
                  <p className="mt-1 text-xs text-slate-400">
                    Selective servo angle isolation with 15s–18s non-blocking countdown
                  </p>
                </div>
                <div className="liquid-glass rounded-2xl p-4">
                  <div className="font-mono text-lg font-bold text-emerald-300">100%</div>
                  <p className="mt-1 text-xs text-slate-400">
                    Physical back-wall roller-lever verification before re-lock
                  </p>
                </div>
              </div>
            </div>

            {/* Interactive 4-Step Operational Flow + Morphing Illustration */}
            <div ref={workflowCardRef} className="lg:col-span-7 liquid-glass rounded-3xl p-5 sm:p-7 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-widest text-emerald-300">
                    4-Step Deterministic Operational Flow
                  </span>
                  <h3 className="text-lg sm:text-xl font-bold text-white">
                    {activeStep.step}. {activeStep.title}
                  </h3>
                </div>
                <span className="self-start rounded-full bg-cyan-400/15 border border-cyan-300/35 px-3 py-1 font-mono text-[11px] font-semibold text-cyan-200">
                  {activeStep.badge}
                </span>
              </div>

              {/* Scroll/Click-Morphing Mechanism Illustration */}
              <div className="rounded-2xl bg-black/45 border border-white/10 p-4 sm:p-5">
                <svg
                  viewBox="0 0 560 170"
                  className="w-full h-auto"
                  role="img"
                  aria-label={`Operational step ${activeStep.step}: ${activeStep.title}`}
                >
                  {/* Step 1: Student Card & MFRC522 */}
                  <g opacity={activeStepIdx === 0 ? 1 : 0.42} className="transition-opacity duration-500">
                    <rect x="18" y="34" width="84" height="54" rx="8" fill="#091a26" stroke="#00f0ff" strokeWidth="1.5" />
                    <text x="60" y="57" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontFamily="JetBrains Mono">STUDENT ID</text>
                    <text x="60" y="72" textAnchor="middle" fill="#34d399" fontSize="8.5" fontFamily="JetBrains Mono">MIFARE 1K</text>
                    <circle cx="60" cy="118" r="18" fill="rgba(0,240,255,0.1)" stroke="#00f0ff" strokeWidth="1.2" strokeDasharray="3 2" />
                    <text x="60" y="121" textAnchor="middle" fill="#7dd3fc" fontSize="8" fontFamily="JetBrains Mono">13.56MHz</text>
                  </g>

                  {/* Connector 1 -> 2 */}
                  <path d="M112 62 H148" stroke={activeStepIdx >= 1 ? '#00f0ff' : '#334155'} strokeWidth="2" strokeDasharray="4 3" />

                  {/* Step 2: Book Tag & Spatial Hash */}
                  <g opacity={activeStepIdx === 1 ? 1 : 0.42} className="transition-opacity duration-500">
                    <rect x="156" y="28" width="92" height="68" rx="8" fill="#091f2a" stroke="#34d399" strokeWidth="1.5" />
                    <rect x="156" y="28" width="12" height="68" rx="3" fill="rgba(52,211,153,0.22)" />
                    <text x="208" y="54" textAnchor="middle" fill="#ffffff" fontSize="10" fontFamily="JetBrains Mono">BOOK TAG</text>
                    <text x="208" y="72" textAnchor="middle" fill="#67f7ff" fontSize="8.5" fontFamily="JetBrains Mono">f(uid)→(S,R)</text>
                    <text x="202" y="121" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="JetBrains Mono">NVS &lt;50ms</text>
                  </g>

                  {/* Connector 2 -> 3 */}
                  <path d="M258 62 H294" stroke={activeStepIdx >= 2 ? '#00f0ff' : '#334155'} strokeWidth="2" strokeDasharray="4 3" />

                  {/* Step 3: Selective Servo Arm (0 deg vs 90 deg rotation) */}
                  <g opacity={activeStepIdx === 2 ? 1 : 0.5} className="transition-opacity duration-500">
                    <rect x="302" y="28" width="104" height="106" rx="10" fill="#07141f" stroke="rgba(255,255,255,0.2)" strokeWidth="1.2" />
                    <text x="354" y="46" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontFamily="JetBrains Mono">SERVO BARRIER</text>
                    {/* Servo Pivot */}
                    <circle cx="332" cy="96" r="8" fill="#0f293a" stroke="#00f0ff" strokeWidth="1.5" />
                    {/* Rotating Barrier Arm */}
                    <g
                      style={{
                        transformOrigin: '332px 96px',
                        transform: activeStepIdx === 2 ? 'rotate(-85deg)' : 'rotate(0deg)',
                        transition: 'transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    >
                      <rect x="332" y="93" width="56" height="6" rx="3" fill={activeStepIdx === 2 ? '#00f0ff' : '#f59e0b'} />
                    </g>
                    <text
                      x="354"
                      y="122"
                      textAnchor="middle"
                      fill={activeStepIdx === 2 ? '#00f0ff' : '#fbbf24'}
                      fontSize="9"
                      fontFamily="JetBrains Mono"
                    >
                      {activeStepIdx === 2 ? '90° OPEN (18s)' : '0° LOCKED'}
                    </text>
                  </g>

                  {/* Connector 3 -> 4 */}
                  <path d="M416 62 H446" stroke={activeStepIdx === 3 ? '#34d399' : '#334155'} strokeWidth="2" strokeDasharray="4 3" />

                  {/* Step 4: Back-Wall Roller-Lever Switch */}
                  <g opacity={activeStepIdx === 3 ? 1 : 0.45} className="transition-opacity duration-500">
                    <rect x="454" y="28" width="90" height="106" rx="10" fill="#061b18" stroke={activeStepIdx === 3 ? '#34d399' : 'rgba(255,255,255,0.2)'} strokeWidth="1.5" />
                    <text x="499" y="46" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="JetBrains Mono">BACK-WALL SW</text>
                    {/* Switch Body */}
                    <rect x="506" y="72" width="18" height="32" rx="3" fill="#0f293a" stroke="#34d399" strokeWidth="1.2" />
                    {/* Roller Lever Arm */}
                    <line
                      x1="506"
                      y1="96"
                      x2={activeStepIdx === 3 ? '500' : '486'}
                      y2="68"
                      stroke="#34d399"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    <circle
                      cx={activeStepIdx === 3 ? '500' : '486'}
                      cy="66"
                      r="4"
                      fill={activeStepIdx === 3 ? '#34d399' : '#94a3b8'}
                    />
                    <text
                      x="499"
                      y="122"
                      textAnchor="middle"
                      fill={activeStepIdx === 3 ? '#34d399' : '#94a3b8'}
                      fontSize="8.5"
                      fontFamily="JetBrains Mono"
                    >
                      {activeStepIdx === 3 ? 'VERIFIED!' : 'STANDBY'}
                    </text>
                  </g>
                </svg>

                <p className="mt-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {activeStep.detail}
                </p>
                <p className="mt-2 font-mono text-[11px] text-cyan-300/90">
                  Subsystems: {activeStep.hardware}
                </p>
              </div>

              {/* Step Switcher Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {WORKFLOW_STEPS.map((item, idx) => {
                  const selected = idx === activeStepIdx;
                  return (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => {
                        setManualStepSelected(true);
                        setActiveStepIdx(idx);
                      }}
                      className={`text-left rounded-2xl border p-3.5 transition-all ${
                        selected
                          ? 'bg-cyan-400/15 border-cyan-300/50 shadow-cyan-pulse'
                          : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[10px]">
                        <span className={selected ? 'text-cyan-300 font-bold' : 'text-slate-400'}>
                          STEP {item.step}
                        </span>
                        <span className="text-slate-400">{item.badge}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-white">{item.title}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Interactive Visual Smart Rack Map */}
          <div id="smart-rack" className="reveal-on-scroll scroll-mt-24">
            <SmartRackVisualizer
              rackGroups={telemetry.rackGroups}
              loading={telemetry.isLoading}
              error={collections[COLLECTION_NAMES.BOOKS]?.error}
            />
          </div>
        </div>
      </section>

      {/* =====================================================================
          ZONE C — BIOLUMINESCENT TEAL-INDIGO: READ-ONLY LIVE DATA EXPLORER
         ===================================================================== */}
      <section
        id="live-catalogue"
        ref={registerSection('zone-c')}
        className="relative py-20 sm:py-24 px-4 sm:px-6 overflow-hidden border-t border-white/[0.06] scroll-mt-20"
      >
        {/* Ambient Floating Book-Spine Light Bars (hue reactive to activeRatio) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {[12, 27, 46, 68, 84].map((leftPct, i) => (
            <div
              key={leftPct}
              style={{
                left: `${leftPct}%`,
                animationDelay: `${i * 0.9}s`,
                background:
                  telemetry.activeRatio >= 0.6
                    ? 'linear-gradient(to bottom, transparent, rgba(52, 211, 153, 0.22), transparent)'
                    : 'linear-gradient(to bottom, transparent, rgba(251, 191, 36, 0.2), transparent)',
              }}
              className="spine-light-bar absolute top-12 h-64 w-px"
            />
          ))}
        </div>

        <div className="relative mx-auto max-w-7xl space-y-6">
          <div className="reveal-on-scroll flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-emerald-300">
                <Database className="h-4 w-4" />
                <span>Real-Time Cloud Firestore Explorer (Strictly Read-Only)</span>
              </div>
              <h2 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Live Library Catalogue &amp; Activity Stream
              </h2>
              <p className="mt-1 text-sm text-slate-300 max-w-2xl">
                Subscribed directly via <code className="font-mono text-cyan-300">onSnapshot</code>{' '}
                to <code className="font-mono text-cyan-300">{telemetry.projectId || 'shelf-sense-f86ba'}</code>.
                Every RFID scan updates live without refreshing. Patron UIDs are masked on the public portal.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 self-start rounded-full bg-white/[0.05] border border-white/15 px-3.5 py-1.5 font-mono text-[11px] text-slate-300">
              <Lock className="h-3.5 w-3.5 text-emerald-300" />
              <span>PUBLIC READ-ONLY MODE</span>
            </div>
          </div>

          {/* Firestore Error Banner (shown clearly if Security Rules block access) */}
          {telemetry.hasError && (
            <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-rose-200">
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-300" />
                <span>Cloud Firestore Sync Blocked ({telemetry.errorMessage})</span>
              </div>
              <p className="text-xs sm:text-sm text-rose-100/85 leading-relaxed">
                Your Firebase project (<code className="font-mono text-white">{telemetry.projectId || 'shelf-sense-f86ba'}</code>) rejected the read request—most commonly because 30-day Test Mode rules expired. Update <strong className="text-white">Firebase Console → Firestore Database → Rules</strong> to allow reads/writes for ShelfSense.
              </p>
            </div>
          )}

          {/* Read-Only Tab Switcher */}
          <div className="reveal-on-scroll liquid-glass rounded-3xl p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-4">
              {tabOptions.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-all ${
                      active
                        ? 'bg-gradient-to-r from-[#00f0ff]/25 to-[#34d399]/20 border border-cyan-300/50 text-white shadow-cyan-pulse'
                        : 'bg-white/[0.04] border border-white/10 text-slate-300 hover:bg-white/[0.08]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="rounded-full bg-black/45 px-2 py-0.5 font-mono text-[11px] text-cyan-200">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <DataTable
              collectionName={activeTab}
              storageKey={`public.${activeTab}`}
              columns={publicTabConfig.columns}
              rows={publicTabConfig.rows}
              loading={publicTabConfig.loading}
              readOnly
              maskUidKeys={publicTabConfig.maskUidKeys}
              defaultSort={publicTabConfig.defaultSort}
              onInspectRow={(row) => setInspectedRow(row)}
              emptyMessage={
                !telemetry.isConfigured
                  ? 'Local secrets file not configured. Copy src/config/secrets.example.js to src/config/secrets.local.js to stream live Firestore records.'
                  : collections[activeTab]?.error
                  ? `Cloud Firestore error: ${collections[activeTab].error}`
                  : 'No records match your current search or filter criteria.'
              }
            />
          </div>
        </div>
      </section>

      {/* =====================================================================
          ZONE D — WARM OBSIDIAN-GRAPHITE: BENTO GRID, HARDWARE, MATH & FAQ
         ===================================================================== */}
      <section
        id="hardware"
        ref={registerSection('zone-d')}
        className="relative py-20 sm:py-24 px-4 sm:px-6 overflow-hidden border-t border-white/[0.06] scroll-mt-20"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 atmosphere-pcb-pattern"
        />

        <div className="relative mx-auto max-w-7xl space-y-20">
          {/* 6-Card Core Capabilities Bento Grid */}
          <div className="reveal-on-scroll space-y-8">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-cyan-300">
                • CORE CAPABILITIES
              </p>
              <h2 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Engineered for Deterministic Library Reliability
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div
                    key={cap.title}
                    className="liquid-glass liquid-glass-interactive rounded-3xl p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-400/15 border border-cyan-300/30 text-cyan-300">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="font-mono text-[10px] rounded-full bg-white/[0.06] border border-white/10 px-2.5 py-1 text-emerald-300">
                          {cap.tag}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-white">{cap.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        {cap.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Hardware Architecture Cards */}
          <div className="reveal-on-scroll space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-300">
                  • HARDWARE STACK &amp; POWER RAILS
                </p>
                <h2 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  Embedded Architecture
                </h2>
              </div>
              <span className="font-mono text-xs text-slate-400">
                ESP32 DevKit V1 • FreeRTOS AMP • Strictly 3.3V MFRC522 Rail
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {HARDWARE_SPECS.map((hw) => (
                <div
                  key={hw.name}
                  className="liquid-glass rounded-2xl p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                        {hw.role}
                      </p>
                      <h3 className="text-base font-bold text-white mt-0.5">{hw.name}</h3>
                    </div>
                    <span className="shrink-0 rounded-md bg-emerald-400/10 border border-emerald-400/25 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                      {hw.rail}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{hw.spec}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Mathematical Foundations */}
          <div id="math-models" className="reveal-on-scroll space-y-8 scroll-mt-24">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-cyan-300">
                • MATHEMATICAL MODELLING &amp; COMPUTATIONAL THINKING
              </p>
              <h2 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Formal Mathematical Foundations
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Model 1: 5-Tuple DFA */}
              <div className="liquid-glass rounded-3xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-cyan-300">01 // DFA</span>
                  <Activity className="h-4 w-4 text-cyan-300" />
                </div>
                <h3 className="text-lg font-bold text-white">
                  5-Tuple Deterministic Finite Automaton
                </h3>
                <div className="rounded-xl bg-black/50 border border-white/10 p-3 font-mono text-xs text-cyan-200 overflow-x-auto">
                  M = (Q, Σ, δ, q₀, F)
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Firmware transitions deterministically between{' '}
                  <code className="font-mono text-emerald-300">S0 (WAITING_FOR_STUDENT)</code> and{' '}
                  <code className="font-mono text-cyan-300">S1 (WAITING_FOR_BOOK)</code>, rejecting
                  unauthorized sequences and guarding walk-away timeouts.
                </p>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="rounded-lg bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-1 text-emerald-200">
                    S₀
                  </span>
                  <span className="text-slate-500">── card_ok ──▶</span>
                  <span className="rounded-lg bg-cyan-400/15 border border-cyan-400/30 px-2.5 py-1 text-cyan-200">
                    S₁
                  </span>
                </div>
              </div>

              {/* Model 2: Spatial Coordinate Hash */}
              <div className="liquid-glass rounded-3xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-emerald-300">
                    02 // SPATIAL HASH
                  </span>
                  <Layers className="h-4 w-4 text-emerald-300" />
                </div>
                <h3 className="text-lg font-bold text-white">
                  Spatial Coordinate Hash Mapping
                </h3>
                <div className="rounded-xl bg-black/50 border border-white/10 p-3 font-mono text-xs text-emerald-200 overflow-x-auto">
                  f(uid) → (Shelf, Rack)
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Maps each hexadecimal 13.56 MHz MIFARE UID in NVS Flash directly to a unique
                  2-dimensional physical shelf and rack coordinate in{' '}
                  <code className="font-mono text-cyan-300">O(1)</code> amortized lookup time (&lt; 50 ms).
                </p>
              </div>

              {/* Model 3: Symmetric Set-Difference Sync */}
              <div className="liquid-glass rounded-3xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-sky-300">
                    03 // FLASH WEAR SYNC
                  </span>
                  <Radio className="h-4 w-4 text-sky-300" />
                </div>
                <h3 className="text-lg font-bold text-white">
                  Symmetric Set-Difference Sync
                </h3>
                <div className="rounded-xl bg-black/50 border border-white/10 p-3 font-mono text-[11px] text-sky-200 overflow-x-auto">
                  Δ = (C \ R) ∪ (R \ C) ∪ &#123;x ∈ C ∩ R | state_C(x) ≠ state_R(x)&#125;
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Synchronizes only changed keys between Cloud state <code className="font-mono">C</code> and
                  local Rack NVS state <code className="font-mono">R</code>, preventing redundant Flash
                  erase cycles on the ESP32.
                </p>
              </div>
            </div>
          </div>

          {/* Expandable Liquid Glass FAQ Accordion */}
          <div id="faq" className="reveal-on-scroll space-y-6 scroll-mt-24">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-300">
                • TECHNICAL &amp; EXHIBITION FAQ
              </p>
              <h2 className="mt-1.5 text-3xl font-bold tracking-tight text-white">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="space-y-3">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="liquid-glass rounded-2xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors"
                    >
                      <span className="text-sm sm:text-base font-semibold text-white">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-cyan-300 transition-transform duration-300 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-white/[0.07] pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          AUTHENTIC EXHIBITION FOOTER
         ===================================================================== */}
      <footer className="relative z-10 border-t border-white/10 bg-black/50 backdrop-blur-xl px-4 sm:px-6 py-10">
        <div className="mx-auto max-w-7xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="font-bold text-white text-base">
                Shelf<span className="text-[#00f0ff]">Sense</span>
              </span>
              <span className="font-mono text-[11px] rounded-full bg-cyan-400/10 border border-cyan-300/30 px-2.5 py-0.5 text-cyan-200">
                Team ID: T26839871
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-300">
              Smart RFID &amp; Switch-Based Library Rack for Misplaced Books
            </p>
            <p className="text-xs text-slate-400">
              <strong className="text-slate-200">Team Epic Crafterz:</strong> M.A. Pavan &amp; S.
              Abdul Rehan — Grade 9, The Aditya Birla Public School, Nandyal, Andhra Pradesh
            </p>
          </div>

          <div className="text-left md:text-right space-y-1 text-xs text-slate-400">
            <p className="text-slate-200 font-medium">
              CBSE Science Exhibition • Mathematical Modelling &amp; Computational Thinking
            </p>
            <p className="font-mono text-[11px] text-emerald-300">
              Aligned with UN SDG 4 (Quality Education — Target 4.A)
            </p>
          </div>
        </div>
      </footer>

      {/* Read-Only JSON / Telemetry Inspector Drawer */}
      <RawDocDrawer
        doc={inspectedRow}
        collectionName={activeTab}
        maskUidKeys={publicTabConfig.maskUidKeys}
        onClose={() => setInspectedRow(null)}
      />
    </main>
  );
}
