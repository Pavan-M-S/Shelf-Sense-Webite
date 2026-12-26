import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cpu,
  Database,
  GraduationCap,
  HardDrive,
  Layers,
  Lightbulb,
  Lock,
  Radio,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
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
      'Patron taps a passive MIFARE Classic 1K student card against the 13.56 MHz RC522 SPI reader (3.3V rail). Core 1 authenticates the UID in under 50 ms against NVS ROM ("students") and queues STUDENT_SCAN_SUCCESS.',
    hardware: 'RC522 (3.3V SPI) • Green LED (GPIO 25)',
  },
  {
    step: '02',
    title: 'Book RFID Scan (18s Window)',
    badge: 'f(uid) → (S, R, Slot)',
    detail:
      'Within the 18-second non-blocking session window, patron scans the book tag. Spatial Coordinate Hash resolves (Shelf, Rack) and optional slot (1–3) in NVS ROM ("books").',
    hardware: 'MIFARE 1K Book Tag • NVS Flash Lookup',
  },
  {
    step: '03',
    title: 'WS2812B Slot & 16×2 LCD Guidance',
    badge: '3-LED + Gradient • 0x27',
    detail:
      'On the 15-LED rack ([1 margin] [3 Slot1] [2 gap] [3 Slot2] [2 gap] [3 Slot3] [1 margin]), the target 3-LED slot glows solid green with a breathing faint-white distance gradient, while the 16×2 I2C LCD scrolls the full title, coordinates & countdown (13, 10, 8, 5, 4, 3, 2, 1s).',
    hardware: 'WS2812B 60-LED Strip (GPIO 13) • 16×2 I2C LCD',
  },
  {
    step: '04',
    title: 'Limit-Switch Confirm & Split Sync',
    badge: 'SW1–16 → FIRESTORE',
    detail:
      'Placing the book on its target wired switch (2-in-series C+NO only, never NC; SW1–SW16 cap, active hardware SW1–SW4) logs BOOK_RETURNED to successful. Wrong slots immediately trigger BOOK_WRONG_SHELF (WRONG_SHELF_PLACED) with buzzer + red LED + blinking red strip & green target until fixed; 18s timeouts log BOOK_NOT_RETURNED to unsuccessful.',
    hardware: 'Limit Switches (C+NO Series) • Buzzer (GPIO 27) • Core 0 Sync',
  },
];

const CAPABILITIES = [
  {
    icon: HardDrive,
    title: 'Sub-50ms Offline NVS Cache',
    tag: '20-Record Buffer',
    description:
      'Stores student rosters ("students"), book catalogs ("books"), switch pin configs ("switches"), and 20 off_logs in ESP32 NVS Flash so circulation never stalls offline.',
    accent: 'cyan',
  },
  {
    icon: Sparkles,
    title: '60-LED WS2812B Slot Gradient',
    tag: '3-LED Target + White',
    description:
      'Four 15-LED racks (GPIO 13 on 38-pin / GPIO 2 on 30-pin) follow [1 margin] [3 Slot1] [2 gap] [3 Slot2] [2 gap] [3 Slot3] [1 margin]: target 3 LEDs solid green + breathing faint-white distance gradient, or full-strip blinking red + green target on wrong-shelf alert.',
    accent: 'emerald',
  },
  {
    icon: CheckCircle2,
    title: '16×2 I2C LCD + 5-Min Auto-Dim',
    tag: 'Strictly Patron UI',
    description:
      'Dedicated 16×2 PCF8574 LCD (SDA 21, SCL 22) scrolls long book titles, coordinates, and countdown (13, 10, 8, 5, 4, 3, 2, 1s), or displays "Book Placed In / Wrong Spot!" during live wrong-shelf alarms.',
    accent: 'cyan',
  },
  {
    icon: Cpu,
    title: 'Dual-Core FreeRTOS Multiprocessing',
    tag: '15s / 30s Auto-Sync',
    description:
      'Core 1 (Priority 3) runs zero-latency RC522 polling, limit-switch debouncing & LCD UI; Core 0 (Priority 1) auto-syncs student_names every 15s, book_names & switches_connection on odd cycles (30s), and flushes offline logs — plus CLI time now (replaces removed automatic 30s clock broadcast) & nvs update.',
    accent: 'indigo',
  },
  {
    icon: ShieldAlert,
    title: 'Wrong-Shelf & Return Alerts',
    tag: '3-Stream Audit',
    description:
      'Routes verified returns (BOOK_RETURNED) to successful, immediate wrong-slot alerts (BOOK_WRONG_SHELF / WRONG_SHELF_PLACED) & 18s timeouts (BOOK_NOT_RETURNED) to unsuccessful, and WRONG_TAG_ORDER, suspended cards, or SECURITY_ALERT alarms to anonymous.',
    accent: 'amber',
  },
  {
    icon: Zap,
    title: 'Set-Difference Flash Wear Levelling',
    tag: 'Δ Diff-Only NVS',
    description:
      'Computes symmetric set difference Δ between Firestore and NVS ROM every 15s (students) / odd 30s cycles (books & switches), post-round, and via CLI nvs update so only changed keys trigger Flash writes.',
    accent: 'emerald',
  },
];

const HARDWARE_SPECS = [
  {
    name: 'ESP32 DevKit V1',
    role: 'Dual-Core Microcontroller',
    spec: 'Xtensa LX6 @ 240 MHz • FreeRTOS AMP (Core 1 UI/RFID • Core 0 Cloud Sync) • LAN Dashboard :8080',
    rail: '5V VIN / 3.3V Logic',
  },
  {
    name: 'RC522 (MFRC522) Reader',
    role: '13.56 MHz RFID SPI',
    spec: 'VSPI (SCK=18, MISO=19, MOSI=23, SS=5, RST=4) • Passive MIFARE Classic 1K Cards & Book Tags',
    rail: 'Strictly 3.3V Rail',
  },
  {
    name: '16×2 I2C LCD Display',
    role: 'Patron Guidance Screen',
    spec: 'PCF8574 I2C Backpack (SDA=GPIO 21, SCL=GPIO 22, 0x27/0x3F) • Adaptive Title Scroll & 5-Min Dim',
    rail: '5V / VIN Rail',
  },
  {
    name: '60-LED WS2812B Strip',
    role: '4×15-LED Slot Gradient',
    spec: 'DIN=GPIO 13 (38-pin active) / GPIO 2 (30-pin) • 15-LED rack layout [1 margin] [3 Slot1] [2 gap] [3 Slot2] [2 gap] [3 Slot3] [1 margin] • Green 3-LED target + breathing faint-white gradient; blinking red + green target on wrong-shelf alert',
    rail: 'External 5V / MB102',
  },
  {
    name: 'Limit Switches (SW1–SW16)',
    role: 'Physical Return Sensors',
    spec: 'MAX_LIMIT_SWITCHES=16 (active hardware SW1–SW4 on GPIO 32, 33, 14, 16; 2-in-series C+NO only, never NC) • 2-pass .h baseline + Firestore override • GPIO 34–39 force ext 10kΩ INPUT',
    rail: '3.3V Pull-Up / Ext 10kΩ',
  },
  {
    name: 'Status LEDs & Active Buzzer',
    role: 'Audio-Visual Feedback',
    spec: 'Green LED (GPIO 25), Red LED (GPIO 26) via 220Ω resistors & Active Piezo Buzzer (GPIO 27) for chirps & 2s alarms',
    rail: '3.3V GPIO (220Ω)',
  },
];

const FAQ_ITEMS = [
  {
    q: 'How does ShelfSense verify whether a scanned book was actually placed on the shelf?',
    a: 'After an authenticated patron scans a book tag, Core 1 lights the target 3-LED slot in solid green with a breathing faint-white distance gradient across the 15-LED rack ([1 margin] [3 Slot1] [2 gap] [3 Slot2] [2 gap] [3 Slot3] [1 margin]), scrolls the countdown (13, 10, 8, 5, 4, 3, 2, 1s) on the 16×2 I2C LCD, and monitors wired C+NO limit switches (SW1–SW16 cap; active hardware SW1–SW4). Correct placement logs BOOK_RETURNED to successful; placing on the wrong slot immediately logs BOOK_WRONG_SHELF (WRONG_SHELF_PLACED) to unsuccessful while sounding the buzzer + red LED + blinking red strip with green target until fixed; missing the 18s window logs BOOK_NOT_RETURNED to unsuccessful.',
  },
  {
    q: 'What happens if the school library loses Wi-Fi connectivity?',
    a: 'Core 1 never waits on network I/O. It verifies student cards and book coordinates in under 50 ms using ESP32 Non-Volatile Storage (NVS Flash) and appends transactions into a 20-record circular off_logs buffer. A Local LAN Web Dashboard on port 8080 also stays reachable on the local network, and Core 0 automatically flushes off_logs to Cloud Firestore when Wi-Fi returns.',
  },
  {
    q: 'Why is the RC522 strictly powered on the 3.3V rail?',
    a: 'The MFRC522 RFID transceiver IC has a strict 3.3V maximum supply rating (5V will damage the chip). Powering it from 3.3V matches the ESP32 VSPI GPIO levels directly.',
  },
  {
    q: 'How does Symmetric Set-Difference Sync protect the ESP32 Flash memory?',
    a: 'Instead of rewriting the entire catalog on every sync cycle, Core 0 computes Δ = (C \\ R) ∪ (R \\ C) ∪ {x ∈ C ∩ R | state_C(x) ≠ state_R(x)} on 15s auto-sync cycles (student_names every 15s; book_names & switches_connection on odd cycles / 30s) or via the manual CLI command nvs update, writing only changed records to NVS Flash. On-demand clock sync is triggered with CLI command time now (replacing the removed automatic 30s clock broadcast).',
  },
  {
    q: 'Can public visitors modify books, students, or logs from this portal?',
    a: 'No. The public Customer Showcase is strictly read-only with zero write, edit, or delete controls rendered in the interface, and patron card UIDs are masked for privacy. Full CRUD management is gated behind the local passcode-protected Developer Admin Panel.',
  },
];

const PROBLEM_POINTS = [
  {
    title: 'Misplaced Books Become "Lost"',
    desc: 'Even one book returned to the wrong rack becomes invisible to students until librarians conduct tedious manual shelf sweeps.',
  },
  {
    title: 'Slow Manual Lookups',
    desc: 'Students waste 10–15 minutes scanning spines row by row, while paper registers offer zero real-time availability.',
  },
  {
    title: 'Wi-Fi Outages Stall Circulation',
    desc: 'Cloud-only library software freezes whenever school Wi-Fi drops, interrupting check-ins and dropping transaction logs.',
  },
  {
    title: 'Prohibitive Commercial Costs',
    desc: 'Enterprise RFID library gates cost ₹50,000+ yet still fail to visually pinpoint the exact shelf for returning a book.',
  },
];

const SOLUTION_POINTS = [
  {
    title: 'Instant LED Shelf Pinpointing',
    desc: 'Scanning a book immediately illuminates its exact 15-LED WS2812B shelf zone (GPIO 13) and displays Shelf & Rack on the 16×2 LCD.',
  },
  {
    title: '2-Second Patron Workflow',
    desc: 'Student ID tap + Book RFID scan resolves coordinates in under 50 ms, making self-service check-ins intuitive for Grade 1–12 students.',
  },
  {
    title: 'Offline-First NVS Memory',
    desc: 'Caches student rosters, book maps, and 20 offline logs directly on ESP32 Flash, automatically syncing to Cloud Firestore once Wi-Fi returns.',
  },
  {
    title: 'School-Friendly Modular Build',
    desc: 'Built with an accessible ESP32, 3.3V RC522 reader, and passive ₹10–15 MIFARE stickers—deployable across school libraries at a fraction of commercial cost.',
  },
];

const IMPACT_AUDIENCES = [
  {
    icon: GraduationCap,
    role: 'For Students',
    title: 'Independent, Stress-Free Discovery',
    points: [
      'Check live shelf availability from any phone or kiosk before walking to the rack',
      'Follow glowing shelf LEDs and clear LCD prompts to find or return books in seconds',
      'Audio chirp + green LED give instant confirmation with zero guesswork',
    ],
  },
  {
    icon: Users,
    role: 'For Librarians & Staff',
    title: 'Zero Manual Shelf-Sweeps',
    points: [
      'Real-time Cloud Firestore dashboard tracks every scan, patron, and shelf coordinate',
      'Instant SECURITY_ALERT & SESSION_TIMEOUT flags catch invalid cards or walk-aways',
      'Manage books, suspend cards, and export CSV/JSON audit reports in one click',
    ],
  },
  {
    icon: Award,
    role: 'For Schools & UN SDG 4',
    title: 'Scalable Learning Infrastructure',
    points: [
      'Directly advances UN SDG Target 4.A: inclusive, modern, effective school facilities',
      'Local LAN Dashboard (:8080) continues monitoring hardware even with zero internet',
      'Minimal Flash wear via Set-Difference Sync ensures years of reliable daily use',
    ],
  },
];

const ADVANTAGES_LIST = [
  'Sub-50 ms offline verification via ESP32 NVS Flash — zero cloud latency during scans',
  'Visual + audio accessibility: 60-LED strip zones, scrolling 16×2 LCD, status LEDs & buzzer',
  'Dual connectivity: real-time Cloud Firestore sync plus Local LAN Dashboard on port 8080',
  '20-record offline circular buffer (off_logs) prevents data loss during Wi-Fi outages',
  'Automated security alerts (2s alarm) for suspended or unrecognized RFID cards',
  'Captive Portal provisioning ("ShelfSense-Setup") lets staff update Wi-Fi without reflashing code',
];

const LIMITATIONS_LIST = [
  {
    issue: 'Short RFID Read Range (2–5 cm)',
    mitigation: 'Mitigated by an angled ergonomic scan pad and an 18-second guided book-scan window.',
  },
  {
    issue: 'Switch Pin Constraints & Series Wiring',
    mitigation: 'Input-only GPIOs 34–39 force external 10kΩ 3.3V pull-ups (INPUT) and GPIO 12 stays INPUT_PULLUP; 2-pass resolution falls back to safe .h pins if Firestore entries are missing, unsafe, or duplicated. Syncs from switches_connection every odd 15s cycle (30s) + boot + CLI uptsw / nvs update.',
  },
  {
    issue: 'Initial Book Tagging Effort',
    mitigation: 'Bulk-registerable via the Developer Admin Panel and instant "uptb" cloud-to-ROM sync.',
  },
  {
    issue: '2.4 GHz Wi-Fi Radio Requirement',
    mitigation: 'Core circulation operates 100% offline in NVS Flash; syncs automatically whenever 2.4 GHz Wi-Fi is available.',
  },
];

const WHERE_USED_PLACES = [
  {
    title: 'K–12 School Libraries',
    tag: 'Primary Use Case',
    desc: 'Helps young students locate and return storybooks & textbooks independently while eliminating manual shelf audits for teachers.',
  },
  {
    title: 'College & University Study Halls',
    tag: 'High Turnover',
    desc: 'Handles high daily borrowing volumes with < 50 ms offline lookup and live online availability before students even enter the aisle.',
  },
  {
    title: 'Public & Community Libraries',
    tag: 'Low-Cost Scale',
    desc: 'Replaces ₹50,000+ commercial RFID gates with an affordable ESP32 + MIFARE build deployable in rural and municipal reading rooms.',
  },
  {
    title: 'Coaching & Lab Reference Archives',
    tag: 'Strict Tracking',
    desc: 'Logs every patron UID, book coordinate, and walk-away timeout in Cloud Firestore so rare reference manuals never go missing.',
  },
];

export default function CustomerShowcase({
  collections,
  telemetry,
  registerSection,
  customerSection = 'about',
  onSelectCustomerSection,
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
  }, [customerSection]);

  const books = collections[COLLECTION_NAMES.BOOKS]?.data || [];
  const students = collections[COLLECTION_NAMES.STUDENTS]?.data || [];
  const successfulLogs =
    collections[COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL]?.data || [];
  const unsuccessfulLogs =
    collections[COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL]?.data || [];
  const anonymousLogs =
    collections[COLLECTION_NAMES.LIBRARY_LOGS_ANONYMOUS]?.data || [];
  const libraryLogs = collections[COLLECTION_NAMES.LIBRARY_LOGS]?.data || [];

  const activeStep = WORKFLOW_STEPS[activeStepIdx];

  const tabOptions = [
    {
      id: COLLECTION_NAMES.BOOKS,
      label: 'Books Catalogue',
      count: books.length,
    },
    {
      id: COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL,
      label: 'Successful Returns',
      count: successfulLogs.length,
    },
    {
      id: COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL,
      label: 'Not Returned / Wrong Slot',
      count: unsuccessfulLogs.length,
    },
    {
      id: COLLECTION_NAMES.LIBRARY_LOGS_ANONYMOUS,
      label: 'Alerts & Errors',
      count: anonymousLogs.length,
    },
    {
      id: COLLECTION_NAMES.LIBRARY_LOGS,
      label: 'All Activity',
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
    const isLogTab =
      activeTab === COLLECTION_NAMES.LIBRARY_LOGS ||
      activeTab === COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL ||
      activeTab === COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL ||
      activeTab === COLLECTION_NAMES.LIBRARY_LOGS_ANONYMOUS;
    if (isLogTab) {
      return {
        rows: collections[activeTab]?.data || [],
        columns: COLLECTION_COLUMNS[activeTab],
        loading: collections[activeTab]?.loading,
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
  }, [activeTab, books, collections, students]);

  const wrongShelfAlert = telemetry?.latestWrongShelfAlert || null;
  const wrongShelfBanner = wrongShelfAlert ? (
    <div
      role="alert"
      aria-live="assertive"
      className="mx-auto max-w-7xl px-4 sm:px-6 pt-24 sm:pt-28 pb-2 -mb-16 sm:-mb-20 relative z-20"
    >
      <div className="rounded-3xl border-2 border-rose-400/75 bg-rose-500/20 backdrop-blur-xl px-5 py-4 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-500/35 border border-rose-300/60 text-white animate-pulse">
            <AlertTriangle className="h-6 w-6" />
          </span>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-rose-500/80 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                WRONG-SHELF ALARM ACTIVE
              </span>
              <span className="font-mono text-[11px] text-rose-200">
                Buzzer + Red LED + Blinking Red Strip
              </span>
            </div>
            <p className="text-sm sm:text-base font-bold text-white">
              &ldquo;{wrongShelfAlert.bookTitle || wrongShelfAlert.bookUID || 'Your scanned book'}&rdquo; was placed on the wrong slot!
            </p>
            <p className="text-xs sm:text-sm text-rose-100">
              Please move it to{' '}
              <strong className="font-mono text-emerald-200">
                Shelf {wrongShelfAlert.shelf ?? '—'} (
                {Number(wrongShelfAlert.shelf) === 1
                  ? 'Left'
                  : Number(wrongShelfAlert.shelf) === 2
                  ? 'Right'
                  : `Bay ${wrongShelfAlert.shelf ?? '—'}`}
                ) • Rack {wrongShelfAlert.rack ?? '—'} (
                {Number(wrongShelfAlert.rack) === 1
                  ? 'Bottom'
                  : Number(wrongShelfAlert.rack) === 2
                  ? 'Top'
                  : `Row ${wrongShelfAlert.rack ?? '—'}`}
                )
              </strong>{' '}
              where the 3 target LEDs are glowing solid green to silence the alarm.
            </p>
            {(wrongShelfAlert.studentName || wrongShelfAlert.switchInfo || wrongShelfAlert.timestamp) && (
              <p className="font-mono text-[11px] text-rose-200/90">
                {wrongShelfAlert.studentName ? `Patron: ${wrongShelfAlert.studentName}` : ''}
                {wrongShelfAlert.switchInfo && wrongShelfAlert.switchInfo !== 'None'
                  ? ` • ${wrongShelfAlert.switchInfo}`
                  : ''}
                {wrongShelfAlert.timestamp ? ` • ${wrongShelfAlert.timestamp}` : ''}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setActiveTab(COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL);
            if (onSelectCustomerSection) onSelectCustomerSection('tech');
          }}
          className="shrink-0 self-start md:self-center rounded-full bg-rose-500/80 hover:bg-rose-500 px-4 py-2 text-xs font-semibold text-white transition-colors"
        >
          View Live Alert Log
        </button>
      </div>
    </div>
  ) : null;

  return (
    <main ref={revealContainerRef} id="top" className="relative z-10 pb-20">
      {wrongShelfBanner}
      {customerSection === 'about' ? (
        <>
          {/* =================================================================
              PART 1: ABOUT THE PROJECT (PROBLEM, SOLUTION, WHERE USED, IMPACT, FAQ)
             ================================================================= */}
          <section
            ref={registerSection('zone-a')}
            className="relative pt-24 sm:pt-28 pb-16 sm:pb-24 px-4 sm:px-6 overflow-hidden"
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
            <rect x="20" y="18" width="80" height="84" rx="10" stroke="var(--theme-accent, currentColor)" strokeOpacity="0.32" strokeWidth="1.5" />
            <line x1="36" y1="18" x2="36" y2="102" stroke="var(--theme-accent, currentColor)" strokeOpacity="0.28" strokeWidth="1.2" />
            <circle cx="70" cy="60" r="14" stroke="var(--theme-accent-2, #34d399)" strokeOpacity="0.3" strokeWidth="1.2" />
          </svg>
          <svg
            viewBox="0 0 120 120"
            className="hidden lg:block absolute bottom-16 right-[5%] w-28 h-28 text-emerald-400/15 animate-float-slow"
            style={{ animationDelay: '1.8s' }}
            fill="none"
          >
            <circle cx="60" cy="60" r="46" stroke="var(--theme-accent-2, currentColor)" strokeOpacity="0.26" strokeWidth="1" strokeDasharray="5 5" />
            <circle cx="60" cy="60" r="28" stroke="var(--theme-accent, #00f0ff)" strokeOpacity="0.28" strokeWidth="1.2" />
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
                <span className="hero-gradient-text bg-gradient-to-r from-[#00f0ff] via-cyan-200 to-[#34d399] bg-clip-text text-transparent">
                  Books Forever.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                Students waste valuable study time hunting for misplaced books while librarians lose
                hours auditing shelves manually. <strong className="text-white font-semibold">ShelfSense</strong>{' '}
                pairs 13.56 MHz RFID cards, glowing WS2812B shelf LEDs, and offline-first ESP32
                memory with live Cloud Firestore streaming—so every book stays found, even when Wi-Fi drops.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onSelectCustomerSection && onSelectCustomerSection('tech')}
                  className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-slate-950 bg-gradient-to-r from-[#00f0ff] to-[#34d399] hover:brightness-110 active:scale-[0.98] transition-all shadow-cyan-pulse"
                >
                  <span>Explore Tech &amp; Live Data</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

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
          SHELFSENSE // 13.56 MHz // WS2812B 4-ZONE GUIDANCE // ESP32 FREERTOS
        </div>

        <div className="relative mx-auto max-w-7xl space-y-16">
          {/* Exhibition Pitch Summary & Real-World Problem vs. Solution */}
          <div id="problem-solution" className="reveal-on-scroll space-y-10 scroll-mt-24">
            <div className="max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-cyan-300">
                <Lightbulb className="h-4 w-4" />
                <span>Exhibition Pitch • Problem &amp; Solution</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Why School Libraries Need ShelfSense
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                A misplaced book is effectively a lost book. Traditional library setups rely on manual
                lookups or expensive commercial gates that detect errors hours too late. ShelfSense
                bridges physical shelves and cloud telemetry at school-friendly cost.
              </p>
            </div>

            {/* Side-by-Side Problem vs Solution Comparison */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="liquid-glass rounded-3xl p-6 space-y-4 border-rose-400/20">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-rose-300">
                    <AlertTriangle className="h-4 w-4" />
                    The Problem Today
                  </span>
                  <span className="font-mono text-[10px] rounded-full bg-rose-500/15 border border-rose-400/30 px-2.5 py-0.5 text-rose-200">
                    Manual Friction
                  </span>
                </div>
                <div className="space-y-3">
                  {PROBLEM_POINTS.map((pt) => (
                    <div key={pt.title} className="rounded-2xl bg-black/35 border border-white/10 p-3.5">
                      <h3 className="text-sm font-bold text-white">{pt.title}</h3>
                      <p className="mt-1 text-xs text-slate-300 leading-relaxed">{pt.desc}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="liquid-glass rounded-3xl p-6 space-y-4 border-emerald-400/25">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    The ShelfSense Solution
                  </span>
                  <span className="font-mono text-[10px] rounded-full bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-0.5 text-emerald-200">
                    Smart Guidance
                  </span>
                </div>
                <div className="space-y-3">
                  {SOLUTION_POINTS.map((pt) => (
                    <div key={pt.title} className="rounded-2xl bg-black/35 border border-white/10 p-3.5">
                      <h3 className="text-sm font-bold text-white">{pt.title}</h3>
                      <p className="mt-1 text-xs text-slate-300 leading-relaxed">{pt.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Where ShelfSense Can Be Used */}
            <div id="where-used" className="space-y-4 scroll-mt-24">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <p className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-300">
                    • REAL-WORLD DEPLOYMENT
                  </p>
                  <h3 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-white">
                    Where ShelfSense Can Be Used
                  </h3>
                </div>
                <span className="font-mono text-xs text-slate-400">
                  Built to scale across educational spaces
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {WHERE_USED_PLACES.map((place) => (
                  <div
                    key={place.title}
                    className="liquid-glass liquid-glass-interactive rounded-2xl p-5 space-y-2.5"
                  >
                    <span className="inline-block rounded-full bg-cyan-400/15 border border-cyan-300/30 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-200">
                      {place.tag}
                    </span>
                    <h4 className="text-sm sm:text-base font-bold text-white">{place.title}</h4>
                    <p className="text-xs text-slate-300 leading-relaxed">{place.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Who It Helps (3 Impact Cards) */}
            <div id="who-helps" className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 scroll-mt-24">
              {IMPACT_AUDIENCES.map((aud) => {
                const Icon = aud.icon;
                return (
                  <div key={aud.role} className="liquid-glass liquid-glass-interactive rounded-3xl p-5 sm:p-6 space-y-3">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-400/15 border border-cyan-300/30 text-cyan-300">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">{aud.role}</p>
                        <h3 className="text-sm sm:text-base font-bold text-white">{aud.title}</h3>
                      </div>
                    </div>
                    <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                      {aud.points.map((line) => (
                        <li key={line} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Asymmetric 4-Step Operational Flow & Key Metrics */}
          <div id="how-it-works" className="reveal-on-scroll grid grid-cols-1 lg:grid-cols-12 gap-8 items-start scroll-mt-24">
            <div className="lg:col-span-5 space-y-4">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-cyan-300">
                • HOW IT HELPS IN PRACTICE
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Instant Visual Guidance &amp; Real-Time Accountability
              </h2>
              <p className="text-slate-300 leading-relaxed text-sm sm:text-base">
                <span className="text-white font-medium">ShelfSense</span> removes guesswork at
                the exact moment a book is checked in or returned: scanning the book immediately lights
                up its exact 15-LED shelf zone (<code className="font-mono text-cyan-300">GPIO 13</code>),
                scrolls the title &amp; coordinates on the <code className="font-mono text-cyan-300">16×2 I2C LCD</code>,
                and logs every scan to Cloud Firestore.
              </p>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="liquid-glass rounded-2xl p-4">
                  <div className="font-mono text-lg font-bold text-cyan-300">4 Zones</div>
                  <p className="mt-1 text-xs text-slate-400">
                    60-LED WS2812B strip mapped across 15-LED shelf/rack segments
                  </p>
                </div>
                <div className="liquid-glass rounded-2xl p-4">
                  <div className="font-mono text-lg font-bold text-emerald-300">18s Window</div>
                  <p className="mt-1 text-xs text-slate-400">
                    Non-blocking book scan timer with SESSION_TIMEOUT alert logging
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
                  <g opacity={activeStepIdx === 0 ? 1 : 0.48} className="transition-opacity duration-500">
                    <rect x="18" y="34" width="84" height="54" rx="8" fill="var(--theme-svg-surface, #091a26)" stroke="var(--theme-accent, #00f0ff)" strokeWidth="1.5" />
                    <text x="60" y="57" textAnchor="middle" fill="var(--theme-svg-ink, #e2e8f0)" fontSize="10" fontFamily="JetBrains Mono">STUDENT ID</text>
                    <text x="60" y="72" textAnchor="middle" fill="var(--theme-accent-2, #34d399)" fontSize="8.5" fontFamily="JetBrains Mono">MIFARE 1K</text>
                    <circle cx="60" cy="118" r="18" fill="color-mix(in srgb, var(--theme-accent, #00f0ff) 12%, transparent)" stroke="var(--theme-accent, #00f0ff)" strokeWidth="1.2" strokeDasharray="3 2" />
                    <text x="60" y="121" textAnchor="middle" fill="var(--theme-accent-ink, #7dd3fc)" fontSize="8" fontFamily="JetBrains Mono">13.56MHz</text>
                  </g>

                  {/* Connector 1 -> 2 */}
                  <path d="M112 62 H148" stroke={activeStepIdx >= 1 ? 'var(--theme-accent, #00f0ff)' : 'var(--theme-svg-idle, #334155)'} strokeWidth="2" strokeDasharray="4 3" />

                  {/* Step 2: Book Tag & Spatial Hash */}
                  <g opacity={activeStepIdx === 1 ? 1 : 0.48} className="transition-opacity duration-500">
                    <rect x="156" y="28" width="92" height="68" rx="8" fill="var(--theme-svg-surface-alt, #091f2a)" stroke="var(--theme-accent-2, #34d399)" strokeWidth="1.5" />
                    <rect x="156" y="28" width="12" height="68" rx="3" fill="color-mix(in srgb, var(--theme-accent-2, #34d399) 24%, transparent)" />
                    <text x="208" y="54" textAnchor="middle" fill="var(--theme-svg-ink, #ffffff)" fontSize="10" fontFamily="JetBrains Mono">BOOK TAG</text>
                    <text x="208" y="72" textAnchor="middle" fill="var(--theme-accent-ink, #67f7ff)" fontSize="8.5" fontFamily="JetBrains Mono">f(uid)→(S,R)</text>
                    <text x="202" y="121" textAnchor="middle" fill="var(--theme-svg-muted, #94a3b8)" fontSize="8" fontFamily="JetBrains Mono">NVS &lt;50ms</text>
                  </g>

                  {/* Connector 2 -> 3 */}
                  <path d="M258 62 H294" stroke={activeStepIdx >= 2 ? 'var(--theme-accent, #00f0ff)' : 'var(--theme-svg-idle, #334155)'} strokeWidth="2" strokeDasharray="4 3" />

                  {/* Step 3: WS2812B 4-Zone Shelf Strip + 16x2 LCD */}
                  <g opacity={activeStepIdx === 2 ? 1 : 0.52} className="transition-opacity duration-500">
                    <rect x="302" y="28" width="104" height="106" rx="10" fill="var(--theme-svg-surface, #07141f)" stroke={activeStepIdx === 2 ? 'var(--theme-accent-2, #34d399)' : 'var(--glass-accent-border, rgba(255,255,255,0.2))'} strokeWidth="1.4" />
                    <text x="354" y="46" textAnchor="middle" fill="var(--theme-svg-muted, #94a3b8)" fontSize="8.5" fontFamily="JetBrains Mono">WS2812B STRIP</text>
                    {/* 4 LED Zone Bars */}
                    {[0, 1, 2, 3].map((z) => (
                      <rect
                        key={z}
                        x={314 + z * 21}
                        y="60"
                        width="16"
                        height="38"
                        rx="4"
                        fill={activeStepIdx === 2 && z === 0 ? 'var(--theme-accent-2, #34d399)' : 'color-mix(in srgb, var(--theme-svg-muted, #94a3b8) 16%, transparent)'}
                        stroke={activeStepIdx === 2 && z === 0 ? 'var(--theme-accent, #6ee7b7)' : 'var(--glass-accent-border, rgba(255,255,255,0.18))'}
                        strokeWidth="1"
                      />
                    ))}
                    <text
                      x="354"
                      y="122"
                      textAnchor="middle"
                      fill={activeStepIdx === 2 ? 'var(--theme-accent-2, #34d399)' : 'var(--theme-svg-muted, #94a3b8)'}
                      fontSize="8.5"
                      fontFamily="JetBrains Mono"
                    >
                      {activeStepIdx === 2 ? 'ZONE 1 LIT (G13)' : '60 LEDs IDLE'}
                    </text>
                  </g>

                  {/* Connector 3 -> 4 */}
                  <path d="M416 62 H446" stroke={activeStepIdx === 3 ? 'var(--theme-accent-2, #34d399)' : 'var(--theme-svg-idle, #334155)'} strokeWidth="2" strokeDasharray="4 3" />

                  {/* Step 4: Status LEDs, Buzzer & Cloud Sync */}
                  <g opacity={activeStepIdx === 3 ? 1 : 0.48} className="transition-opacity duration-500">
                    <rect x="454" y="28" width="90" height="106" rx="10" fill="var(--theme-svg-surface-alt, #061b18)" stroke={activeStepIdx === 3 ? 'var(--theme-accent-2, #34d399)' : 'var(--glass-accent-border, rgba(255,255,255,0.2))'} strokeWidth="1.5" />
                    <text x="499" y="46" textAnchor="middle" fill="var(--theme-svg-muted, #94a3b8)" fontSize="8" fontFamily="JetBrains Mono">CORE 0 SYNC</text>
                    <circle cx="482" cy="78" r="9" fill={activeStepIdx === 3 ? 'var(--theme-accent-2, #34d399)' : 'var(--theme-svg-idle, #1e293b)'} />
                    <circle cx="516" cy="78" r="9" fill="rgba(239,68,68,0.25)" stroke="#ef4444" strokeWidth="1" />
                    <text x="499" y="102" textAnchor="middle" fill="var(--theme-accent-ink, #7dd3fc)" fontSize="8" fontFamily="JetBrains Mono">BUZZER G27</text>
                    <text
                      x="499"
                      y="122"
                      textAnchor="middle"
                      fill={activeStepIdx === 3 ? 'var(--theme-accent-2, #34d399)' : 'var(--theme-svg-muted, #94a3b8)'}
                      fontSize="8.5"
                      fontFamily="JetBrains Mono"
                    >
                      {activeStepIdx === 3 ? 'SYNCED!' : 'STANDBY'}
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

          {/* Advantages & Honest Limitations (Judge Evaluation Matrix) */}
          <div id="pros-cons" className="reveal-on-scroll grid grid-cols-1 lg:grid-cols-2 gap-5 scroll-mt-24">
            <div className="liquid-glass rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400/15 border border-emerald-400/30 text-emerald-300">
                    <ThumbsUp className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">Strengths</p>
                    <h3 className="text-lg font-bold text-white">Key Advantages</h3>
                  </div>
                </div>
                <span className="font-mono text-[10px] rounded-full bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-0.5 text-emerald-200">
                  6 Core Wins
                </span>
              </div>

              <ul className="space-y-2.5">
                {ADVANTAGES_LIST.map((adv) => (
                  <li key={adv} className="flex items-start gap-2.5 rounded-xl bg-black/30 border border-white/10 p-3 text-xs sm:text-sm text-slate-200 leading-relaxed">
                    <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0 mt-0.5" />
                    <span>{adv}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="liquid-glass rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300">
                    <ThumbsDown className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-amber-300">Tradeoffs &amp; Future Scope</p>
                    <h3 className="text-lg font-bold text-white">Disadvantages &amp; Mitigations</h3>
                  </div>
                </div>
                <span className="font-mono text-[10px] rounded-full bg-amber-400/15 border border-amber-400/30 px-2.5 py-0.5 text-amber-200">
                  Judge Notes
                </span>
              </div>

              <div className="space-y-2.5">
                {LIMITATIONS_LIST.map((lim) => (
                  <div key={lim.issue} className="rounded-xl bg-black/30 border border-white/10 p-3 space-y-1">
                    <p className="text-xs sm:text-sm font-semibold text-amber-200">{lim.issue}</p>
                    <p className="text-xs text-slate-300 leading-relaxed">{lim.mitigation}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* FAQ Accordion (Part 1 — Exhibition Questions) */}
          <div id="faq" className="reveal-on-scroll space-y-6 scroll-mt-24 pt-4">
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

          {/* Transition CTA into Part 2 (Tech & Live Data) */}
          <div className="reveal-on-scroll liquid-glass rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-cyan-300">
                PART 2 • TECHNICAL &amp; LIVE FIRESTORE PORTAL
              </p>
              <h3 className="text-xl sm:text-2xl font-bold text-white">
                Explore Live Smart Rack, Catalogue, Hardware &amp; Math
              </h3>
              <p className="text-xs sm:text-sm text-slate-300">
                Inspect live upright bookshelves, real-time RFID scans, ESP32 GPIO architecture, and formal DFA / Spatial Hash equations.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectCustomerSection && onSelectCustomerSection('tech')}
              className="shrink-0 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-slate-950 bg-gradient-to-r from-[#00f0ff] to-[#34d399] hover:brightness-110 transition-all shadow-cyan-pulse"
            >
              <span>Open Tech &amp; Live Data</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
        </>
      ) : (
        <>
          {/* =================================================================
              PART 2: FULL TECH, LIVE RACK, CATALOGUE, HARDWARE & MATH MODELS
             ================================================================= */}
          <section
            ref={registerSection('zone-b')}
            className="relative pt-24 sm:pt-28 pb-16 px-4 sm:px-6 overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 atmosphere-blueprint-grid"
            />
            <div className="relative mx-auto max-w-7xl space-y-8">
              <div className="liquid-glass rounded-3xl p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-cyan-300">
                    <Cpu className="h-4 w-4" />
                    <span>Tech Architecture &amp; Live Telemetry</span>
                  </div>
                  <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                    Live Smart Rack, Catalogue &amp; Embedded Stack
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
                    Real-time Cloud Firestore data (<code className="font-mono text-cyan-300">onSnapshot</code>), physical shelf visualizer, ESP32 FreeRTOS hardware specifications, and mathematical foundations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectCustomerSection && onSelectCustomerSection('about')}
                  className="liquid-glass-pill shrink-0 self-start md:self-center inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white hover:bg-white/15 transition-colors"
                >
                  <span>← About Project</span>
                </button>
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
                    ? 'linear-gradient(to bottom, transparent, color-mix(in srgb, var(--theme-accent-2, #34d399) 24%, transparent), transparent)'
                    : 'linear-gradient(to bottom, transparent, rgba(251, 191, 36, 0.22), transparent)',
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

          {/* Firestore Error Banner (shown clearly if Security Rules block public access) */}
          {(telemetry.publicHasError ?? telemetry.hasError) && (
            <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-rose-200">
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-300" />
                <span>Cloud Firestore Sync Blocked ({telemetry.publicErrorMessage || telemetry.errorMessage})</span>
              </div>
              <p className="text-xs sm:text-sm text-rose-100/85 leading-relaxed">
                {telemetry.logsError && !telemetry.booksError ? (
                  <>
                    Project <code className="font-mono text-white">{telemetry.projectId || 'shelf-sense-f86ba'}</code> rejected reads on <code className="font-mono text-white">library_logs/records/*</code>. Ensure <strong className="text-white">Firestore Rules</strong> include recursive <code className="font-mono text-cyan-200">match /library_logs/&#123;document=**&#125;</code> alongside <code className="font-mono text-cyan-200">book_names</code> and <code className="font-mono text-cyan-200">student_names</code>.
                  </>
                ) : (
                  <>
                    Your Firebase project (<code className="font-mono text-white">{telemetry.projectId || 'shelf-sense-f86ba'}</code>) rejected the read request. Update <strong className="text-white">Firebase Console → Firestore Database → Rules</strong> to allow reads/writes for ShelfSense.
                  </>
                )}
              </p>
            </div>
          )}

          {/* Visually Appealing Live Firestore Insights Strip */}
          {!telemetry.booksError && (
            <div id="live-insights" className="reveal-on-scroll grid grid-cols-1 lg:grid-cols-3 gap-4 scroll-mt-24">
              {/* Card 1: Live Availability Gauge */}
              <div className="liquid-glass rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                    <BarChart3 className="h-4 w-4" />
                    Shelf Availability
                  </span>
                  <span className="font-mono text-sm font-bold text-emerald-300">
                    {Math.round(telemetry.activeRatio * 100)}%
                  </span>
                </div>
                <div className="h-3 w-full rounded-full bg-black/45 border border-white/10 overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#00f0ff] to-[#34d399] transition-all duration-500"
                    style={{ width: `${Math.round(telemetry.activeRatio * 100)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>{telemetry.activeBooks} Available (IN)</span>
                  <span>{telemetry.unavailableBooks} Unavailable (OUT)</span>
                </div>
              </div>

              {/* Card 2: Rack Distribution Breakdown */}
              <div className="liquid-glass rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                    <Layers className="h-4 w-4" />
                    Books per Rack
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    {telemetry.rackGroups.length} Active Racks
                  </span>
                </div>
                {telemetry.rackGroups.length === 0 ? (
                  <p className="text-xs text-slate-400">Waiting for rack data...</p>
                ) : (
                  <div className="space-y-2">
                    {telemetry.rackGroups.map((rg) => {
                      const count = rg.shelves.reduce((acc, s) => acc + s.books.length, 0);
                      const pct = telemetry.totalBooks > 0 ? Math.round((count / telemetry.totalBooks) * 100) : 0;
                      return (
                        <div key={rg.rack} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono text-slate-200">Rack {rg.rack}</span>
                            <span className="font-mono text-cyan-300">{count} books ({pct}%)</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-black/45 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#00f0ff] to-[#34d399]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Card 3: Live Latest Scans Feed */}
              <div className="liquid-glass rounded-3xl p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                    <Clock className="h-4 w-4" />
                    Latest Live Scans
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {telemetry.totalLibraryLogs} total
                  </span>
                </div>
                {telemetry.logsError ? (
                  <p className="text-xs text-rose-200/90 leading-relaxed">
                    Waiting for Firestore Rules update on <code className="font-mono text-white">library_logs/&#123;document=**&#125;</code> ({telemetry.logsError}).
                  </p>
                ) : (telemetry.sortedLogs || []).length === 0 ? (
                  <p className="text-xs text-slate-400">No RFID transactions recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {(telemetry.sortedLogs || []).slice(0, 2).map((log) => {
                      const cat = String(log.category || '').toLowerCase();
                      const isStudentWait = log.eventType === 'STUDENT_SCAN_SUCCESS';
                      const isPreNtp = String(log.timestamp || log.id || '').startsWith('1970-01-01');
                      const pillClass =
                        cat === 'anonymous' ||
                        log.eventType === 'SECURITY_ALERT' ||
                        log.eventType === 'BOOK_WRONG_SHELF' ||
                        log.returnStatus === 'WRONG_SHELF_PLACED'
                          ? 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                          : cat === 'unsuccessful' || log.eventType === 'BOOK_NOT_RETURNED'
                          ? 'bg-amber-400/15 border-amber-400/30 text-amber-200'
                          : isStudentWait
                          ? 'bg-cyan-400/15 border-cyan-300/35 text-cyan-200'
                          : 'bg-emerald-400/15 border-emerald-400/30 text-emerald-300';
                      return (
                        <div
                          key={`${log._collectionPath || 'log'}-${log.id}`}
                          className="rounded-xl bg-black/35 border border-white/10 px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">
                              {isStudentWait
                                ? `${log.studentName || 'Student'} • Waiting for Book Scan`
                                : log.eventType === 'BOOK_WRONG_SHELF'
                                ? `${log.bookTitle || 'Book'} • Wrong Spot!`
                                : log.bookTitle || log.action || log.eventType}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {log.studentName || 'Patron'} • S{log.shelf ?? 0} R{log.rack ?? 0}
                              {log.switchInfo && log.switchInfo !== 'None'
                                ? ` • ${log.switchInfo}`
                                : ''}
                              {isPreNtp ? ' • Pre-NTP' : ''}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold ${pillClass}`}
                          >
                            {log.eventType}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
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
        id="tech-architecture"
        ref={registerSection('zone-d')}
        className="relative py-20 sm:py-24 px-4 sm:px-6 overflow-hidden border-t border-white/[0.06] scroll-mt-20"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 atmosphere-pcb-pattern"
        />

        <div className="relative mx-auto max-w-7xl space-y-20">
          {/* 6-Card Core Capabilities Bento Grid */}
          <div id="capabilities" className="reveal-on-scroll space-y-8 scroll-mt-24">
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
          <div id="hardware" className="reveal-on-scroll space-y-8 scroll-mt-24">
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
        </div>
      </section>
        </>
      )}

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
              Smart RFID &amp; Addressable LED Shelf Guidance System for Misplaced Books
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
