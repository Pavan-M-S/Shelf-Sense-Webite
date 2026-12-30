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
import {
  COLLECTION_NAMES,
  getHardcodedSwitchForBookId,
} from '../core/schemas.js';
import {
  formatLocationSummary,
  formatRackLabel,
  formatShelfLabel,
  getFriendlyEventInfo,
} from '../core/friendlyLabels.js';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Tap Your Library Card',
    badge: 'Quick Check-In',
    detail:
      'Hold your student ID card near the reader. ShelfSense recognizes your card in under a second and turns on the green ready light.',
    hardware: 'Smart Card Reader • Ready Light',
  },
  {
    step: '02',
    title: 'Scan Your Book',
    badge: '18s Window',
    detail:
      'Within 18 seconds, tap the book sticker over the reader. ShelfSense instantly looks up its home shelf, rack, and spot — even without Wi-Fi.',
    hardware: 'Book Tag • Instant Offline Lookup',
  },
  {
    step: '03',
    title: 'Follow the Green Light',
    badge: 'Visual Guide',
    detail:
      'The book’s exact spot lights up solid green with soft white lights guiding your eyes toward it, while the screen shows the shelf, rack, and countdown.',
    hardware: 'Shelf Light Strip • Easy Display Screen',
  },
  {
    step: '04',
    title: 'Set It Down & Hear the Chime',
    badge: 'Auto Confirm',
    detail:
      'Built-in shelf sensors confirm your book is placed back properly and save the update live. If it lands in the wrong spot, a gentle buzzer and blinking red light guide you to the glowing green spot.',
    hardware: 'Shelf Sensors • Sound & Light Alerts',
  },
];

const CAPABILITIES = [
  {
    icon: HardDrive,
    title: 'Works Even Without Wi-Fi',
    tag: 'Always Ready',
    description:
      'Keeps member cards, the book catalogue, and recent activity saved right on the shelf so check-ins stay fast (< 50 ms) during internet outages.',
    accent: 'cyan',
  },
  {
    icon: Sparkles,
    title: 'Clear Shelf Light Guidance',
    tag: 'Spot Lit Green',
    description:
      'Lights up the exact spot for your book in green with a soft white guide trail leading your eye straight to it — or blinks red if a book lands in the wrong place.',
    accent: 'emerald',
  },
  {
    icon: CheckCircle2,
    title: 'Friendly Display Screen',
    tag: 'Easy to Read',
    description:
      'Scrolls the full book title, shelf location, and countdown right on the shelf screen, dims automatically when idle, and shows a clear alert if a book is misplaced.',
    accent: 'cyan',
  },
  {
    icon: Cpu,
    title: 'Smooth Dual-Task Speed',
    tag: 'Zero Waiting',
    description:
      'One side handles instant card taps, lights, and screen prompts while the other quietly updates the online website every 15 seconds for member cards and every 30 seconds for books.',
    accent: 'indigo',
  },
  {
    icon: ShieldAlert,
    title: 'Instant Wrong-Spot Alerts',
    tag: 'Live Protection',
    description:
      'Alerts students and librarians immediately when a book is placed in the wrong spot, left unreturned, or scanned with a paused card.',
    accent: 'amber',
  },
  {
    icon: Zap,
    title: 'Built to Last Years',
    tag: 'Smart Updates',
    description:
      'Updates only the records that actually changed, keeping memory healthy and reliable through years of busy school-day borrowing.',
    accent: 'emerald',
  },
];

const HARDWARE_SPECS = [
  {
    name: 'Smart Shelf Brain',
    role: 'Main Controller',
    spec: 'Coordinates card scans, shelf lights, sensors, sounds, and automatic online updates smoothly in the background.',
    rail: 'Low Power',
  },
  {
    name: 'Tap Card Reader',
    role: 'Fast Contactless Scan',
    spec: 'Reads student ID cards and simple book stickers with a quick tap — no barcode aiming or typing needed.',
    rail: 'Safe & Simple',
  },
  {
    name: 'Shelf Display Screen',
    role: 'Step-by-Step Prompts',
    spec: 'Shows the book name, shelf & rack directions, and countdown in plain text while dimming gently when idle.',
    rail: 'Auto-Dim',
  },
  {
    name: 'Color Guide Lights',
    role: 'Exact Spot Lighting',
    spec: 'Lights the target spot solid green with soft white guide lights, and flashes red with the green target if a book is put back in the wrong spot.',
    rail: 'Eye-Friendly Glow',
  },
  {
    name: 'Shelf Placement Sensors',
    role: 'Return Confirmation',
    spec: 'Automatically feel when a book is placed down so the shelf knows immediately whether it landed in the right spot or the wrong one.',
    rail: 'Instant Check',
  },
  {
    name: 'Status Lights & Chime',
    role: 'Audio-Visual Feedback',
    spec: 'A soft green light and friendly chime confirm success; a red light and buzzer gently remind students to fix a wrong placement.',
    rail: 'Accessible',
  },
];

const FAQ_ITEMS = [
  {
    q: 'How does ShelfSense know if a book was put back in the right spot?',
    a: 'When you scan a book, its exact spot lights up green with soft white guide lights and the screen shows where it belongs. Built-in shelf sensors confirm the return right away. If it is set down in the wrong spot, a gentle buzzer and blinking red light guide you back to the glowing green spot.',
  },
  {
    q: 'What happens if the library Wi-Fi stops working?',
    a: 'ShelfSense keeps working normally without slowing down. It verifies cards and finds shelf spots in under 50 ms using its built-in memory, saves recent activity safely, and syncs everything back online once Wi-Fi returns.',
  },
  {
    q: 'Is it easy for young students to use?',
    a: 'Yes! Students only need two quick taps — their library card first, then the book sticker. Glowing lights, a clear screen, and simple sounds make returning books effortless for Grade 1–12 students.',
  },
  {
    q: 'How does ShelfSense stay fast and reliable over years of daily use?',
    a: 'Instead of rewriting the whole library list over and over, ShelfSense only saves changes whenever a book, member card, or shelf spot is updated. That protects its memory and keeps background syncing quick and lightweight.',
  },
  {
    q: 'Can visitors accidentally change or delete library records here?',
    a: 'No. This public website is strictly view-only so anyone can browse books and shelf status safely. Student card numbers are kept private, and editing is protected behind the staff Admin Access passcode.',
  },
];

const PROBLEM_POINTS = [
  {
    title: 'Misplaced Books Become "Lost"',
    desc: 'Even one book returned to the wrong rack becomes hard to find until staff spend hours checking shelves by hand.',
  },
  {
    title: 'Slow Manual Lookups',
    desc: 'Students waste 10–15 minutes scanning spines row by row, while paper registers cannot show live availability.',
  },
  {
    title: 'Wi-Fi Outages Stall Circulation',
    desc: 'Online-only library software stops working whenever school Wi-Fi drops, interrupting returns and losing records.',
  },
  {
    title: 'High Commercial System Costs',
    desc: 'Commercial smart-gate systems are expensive yet still fail to visually light up the exact shelf spot for a book.',
  },
];

const SOLUTION_POINTS = [
  {
    title: 'Instant Light-Up Spot Finding',
    desc: 'Scanning a book lights up its exact spot in green on the shelf and clearly shows the shelf and rack on the screen.',
  },
  {
    title: 'Simple Two-Tap Flow',
    desc: 'Tap your ID card, tap the book — done in seconds with clear cues any Grade 1–12 student can follow.',
  },
  {
    title: 'Always-On Offline Memory',
    desc: 'Keeps working during internet dropouts and automatically updates the online dashboard once Wi-Fi reconnects.',
  },
  {
    title: 'School-Friendly Modular Design',
    desc: 'Uses affordable, easily available parts and low-cost book stickers so schools can scale it across reading rooms.',
  },
];

const IMPACT_AUDIENCES = [
  {
    icon: GraduationCap,
    role: 'For Students',
    title: 'Independent, Stress-Free Discovery',
    points: [
      'Check live shelf availability from any phone or screen before walking over',
      'Follow glowing green shelf lights and clear screen prompts in seconds',
      'Gentle chime and green light give instant peace of mind',
    ],
  },
  {
    icon: Users,
    role: 'For Librarians & Staff',
    title: 'Less Manual Shelf-Checking',
    points: [
      'See every book, return, and wrong-spot alert live in one simple view',
      'Get alerted right away for paused cards, wrong spots, or missed returns',
      'Update books and members effortlessly from the protected Admin Panel',
    ],
  },
  {
    icon: Award,
    role: 'For Schools & UN SDG 4',
    title: 'Modern Learning Spaces',
    points: [
      'Supports UN SDG Target 4.A: inclusive, modern, effective school facilities',
      'Stays dependable even when campus internet is slow or offline',
      'Lightweight updates keep the hardware running reliably year after year',
    ],
  },
];

const ADVANTAGES_LIST = [
  'Instant response (< 50 ms) even with zero internet connection',
  'Clear visual and sound cues: glowing shelf lights, readable screen, and friendly chimes',
  'Live online view for students & librarians to check books anytime',
  'Built-in memory prevents lost logs during Wi-Fi outages',
  'Immediate wrong-spot, paused-card, and unreturned alerts keep shelves tidy',
  'Easy Wi-Fi setup right from a phone or laptop when moving the shelf',
];

const LIMITATIONS_LIST = [
  {
    issue: 'Short Tap Range (2–5 cm)',
    mitigation: 'Handled with an easy angled scan pad and a comfortable 18-second timer to place your book.',
  },
  {
    issue: 'Physical Shelf Wiring',
    mitigation: 'Smart automatic checks keep each shelf sensor working safely and let staff update spots directly from the Admin Panel.',
  },
  {
    issue: 'Initial Book Sticker Setup',
    mitigation: 'Librarians can register and organize books quickly in the Admin Panel with automatic shelf syncing.',
  },
  {
    issue: '2.4 GHz Wi-Fi Support',
    mitigation: 'Daily borrowing works 100% offline; online updates catch up automatically whenever Wi-Fi is available.',
  },
];

const WHERE_USED_PLACES = [
  {
    title: 'K–12 School Libraries',
    tag: 'Primary Use Case',
    desc: 'Helps young students locate and return storybooks & textbooks independently while saving teachers hours of shelf sorting.',
  },
  {
    title: 'College & University Study Halls',
    tag: 'High Turnover',
    desc: 'Handles busy daily borrowing with instant lookup and live availability before students even walk into the aisle.',
  },
  {
    title: 'Public & Community Libraries',
    tag: 'Affordable Scale',
    desc: 'Offers an approachable, budget-friendly smart shelf built for neighborhood and rural reading rooms.',
  },
  {
    title: 'Coaching & Lab Reference Rooms',
    tag: 'Reliable Tracking',
    desc: 'Keeps a clear record of every return, shelf spot, and missed drop-off so important reference books stay accounted for.',
  },
];

const PUBLIC_BOOK_COLUMNS = [
  { key: 'name', label: 'Book Title', type: 'string', sortable: true, defaultVisible: true },
  { key: 'shelf', label: 'Shelf', type: 'number', sortable: true, defaultVisible: true },
  { key: 'rack', label: 'Rack', type: 'number', sortable: true, defaultVisible: true },
  { key: 'slot', label: 'Spot', type: 'slot', sortable: true, defaultVisible: true },
  { key: 'active', label: 'Status', type: 'boolean', sortable: true, defaultVisible: true },
];

const PUBLIC_STUDENT_COLUMNS = [
  { key: 'name', label: 'Name', type: 'string', sortable: true, defaultVisible: true },
  { key: 'id', label: 'Card (Private)', type: 'uid', sortable: true, defaultVisible: true },
  { key: 'active', label: 'Status', type: 'boolean', sortable: true, defaultVisible: true },
];

const PUBLIC_ACTIVITY_COLUMNS = [
  { key: 'timestamp', label: 'Time', type: 'timestamp', sortable: true, defaultVisible: true },
  { key: 'eventType', label: 'Update', type: 'friendlyEvent', sortable: true, defaultVisible: true },
  { key: 'bookTitle', label: 'Book', type: 'string', sortable: true, defaultVisible: true },
  { key: 'studentName', label: 'Student', type: 'string', sortable: true, defaultVisible: true },
  { key: 'shelf', label: 'Shelf', type: 'number', sortable: true, defaultVisible: true },
  { key: 'rack', label: 'Rack', type: 'number', sortable: true, defaultVisible: true },
  { key: 'statusNote', label: 'Note', type: 'string', sortable: true, defaultVisible: true },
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

  // 60fps IntersectionObserver + scroll-past safety net for scroll-reveal cards
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const targets = Array.from(document.querySelectorAll('.reveal-on-scroll'));
    if (targets.length === 0) return undefined;

    const markVisible = (el) => {
      if (!el.classList.contains('is-visible')) {
        el.classList.add('is-visible');
      }
    };

    const revealInOrAboveViewport = () => {
      const vh = window.innerHeight || 800;
      for (const el of targets) {
        if (el.classList.contains('is-visible')) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= vh + 20) {
          markVisible(el);
        }
      }
    };

    let observer = null;
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting || entry.boundingClientRect.top <= (window.innerHeight || 800)) {
              markVisible(entry.target);
              observer.unobserve(entry.target);
            }
          }
        },
        { threshold: 0.01, rootMargin: '0px 0px 40px 0px' }
      );
      targets.forEach((el) => observer.observe(el));
    } else {
      targets.forEach(markVisible);
    }

    revealInOrAboveViewport();

    let frame = null;
    const onScroll = () => {
      if (frame !== null) return;
      frame = window.requestAnimationFrame(() => {
        frame = null;
        revealInOrAboveViewport();
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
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
      label: 'Books',
      count: books.length,
    },
    {
      id: COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL,
      label: 'Returned',
      count: successfulLogs.length,
    },
    {
      id: COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL,
      label: 'Needs Attention',
      count: unsuccessfulLogs.length,
    },
    {
      id: COLLECTION_NAMES.LIBRARY_LOGS_ANONYMOUS,
      label: 'Other Alerts',
      count: anonymousLogs.length,
    },
    {
      id: COLLECTION_NAMES.LIBRARY_LOGS,
      label: 'All Activity',
      count: libraryLogs.length,
    },
    {
      id: COLLECTION_NAMES.STUDENTS,
      label: 'Members',
      count: students.length,
    },
  ];

  const publicTabConfig = useMemo(() => {
    if (activeTab === COLLECTION_NAMES.BOOKS) {
      return {
        rows: books.map((book) => ({
          ...book,
          slot: getHardcodedSwitchForBookId(book.bookId)?.slot ?? book.slot,
        })),
        columns: PUBLIC_BOOK_COLUMNS,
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
        columns: PUBLIC_ACTIVITY_COLUMNS,
        loading: collections[activeTab]?.loading,
        maskUidKeys: ['studentUID'],
        defaultSort: [{ key: 'timestamp', direction: 'desc' }],
      };
    }
    return {
      rows: students,
      columns: PUBLIC_STUDENT_COLUMNS,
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
              <span className="rounded-full bg-rose-500/80 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                Wrong-Spot Alert
              </span>
              <span className="text-xs text-rose-200 font-medium">
                Buzzer &amp; blinking red light active
              </span>
            </div>
            <p className="text-sm sm:text-base font-bold text-white">
              &ldquo;{wrongShelfAlert.bookTitle || 'Your scanned book'}&rdquo; was placed in the wrong spot!
            </p>
            <p className="text-xs sm:text-sm text-rose-100">
              Please move it to{' '}
              <strong className="text-emerald-200">
                {formatShelfLabel(wrongShelfAlert.shelf)} • {formatRackLabel(wrongShelfAlert.rack)}
              </strong>
              , where the lights are glowing green, to turn off the alert.
            </p>
            {(wrongShelfAlert.studentName || wrongShelfAlert.timestamp) && (
              <p className="text-xs text-rose-200/90">
                {wrongShelfAlert.studentName ? `Student: ${wrongShelfAlert.studentName}` : ''}
                {wrongShelfAlert.studentName && wrongShelfAlert.timestamp ? ' • ' : ''}
                {wrongShelfAlert.timestamp || ''}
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
          See Activity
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
                <span className="text-[11px] font-semibold uppercase tracking-widest text-cyan-300">
                  Smart Library Guidance
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-tight leading-[1.06] text-white">
                Eliminate Misplaced{' '}
                <span className="hero-gradient-text bg-gradient-to-r from-[#00f0ff] via-cyan-200 to-[#34d399] bg-clip-text text-transparent">
                  Books Forever.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                Students lose valuable study time hunting for misplaced books while librarians spend
                hours checking shelves by hand. <strong className="text-white font-semibold">ShelfSense</strong>{' '}
                lights up the exact spot for every book using simple tap cards, glowing shelf lights,
                and a live online catalogue — so every book stays found, even when Wi-Fi drops.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onSelectCustomerSection && onSelectCustomerSection('tech')}
                  className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-slate-950 bg-gradient-to-r from-[#00f0ff] to-[#34d399] hover:brightness-110 active:scale-[0.98] transition-all shadow-cyan-pulse"
                >
                  <span>Explore Live Library</span>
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

            {/* Hero Right Animated Smart Shelf Preview */}
            <div className="lg:col-span-6">
              <HeroBookGraphic telemetry={telemetry} />
            </div>
          </div>

          {/* 5-Card Live Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            <div className="liquid-glass liquid-glass-interactive rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Books in Library</span>
                <BookOpen className="h-4 w-4 text-cyan-300" />
              </div>
              <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-white">
                {telemetry.isLoading ? '—' : telemetry.totalBooks}
              </div>
              <p className="mt-1 text-[11px] text-cyan-300/80">
                Updated live
              </p>
            </div>

            <div className="liquid-glass liquid-glass-interactive rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Available Now</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              </div>
              <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-emerald-300">
                {telemetry.isLoading ? '—' : telemetry.activeBooks}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {telemetry.unavailableBooks} unavailable right now
              </p>
            </div>

            <div className="liquid-glass liquid-glass-interactive rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Library Members</span>
                <Users className="h-4 w-4 text-cyan-300" />
              </div>
              <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-white">
                {telemetry.isLoading ? '—' : telemetry.totalStudents}
              </div>
              <p className="mt-1 text-[11px] text-emerald-300/85">
                {telemetry.activeStudents} active cards
              </p>
            </div>

            <div className="liquid-glass liquid-glass-interactive rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Response Speed</span>
                <WifiOff className="h-4 w-4 text-sky-300" />
              </div>
              <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-cyan-200">
                &lt; 50 ms
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Works offline too
              </p>
            </div>

            <div className="col-span-2 sm:col-span-1 liquid-glass liquid-glass-interactive rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Global Goal</span>
                <GraduationCap className="h-4 w-4 text-emerald-300" />
              </div>
              <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-emerald-300">
                SDG 4
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Quality Education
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
          SHELFSENSE // SMART LIBRARY // INSTANT SHELF GUIDANCE
        </div>

        <div className="relative mx-auto max-w-7xl space-y-16">
          {/* Problem vs. Solution */}
          <div id="problem-solution" className="reveal-on-scroll space-y-10 scroll-mt-24">
            <div className="max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-cyan-300">
                <Lightbulb className="h-4 w-4" />
                <span>Problem &amp; Solution</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Why School Libraries Need ShelfSense
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                A misplaced book is effectively a lost book. Traditional setups rely on slow manual
                searches or costly systems that only spot mistakes hours too late. ShelfSense connects
                physical bookshelves and live updates at a school-friendly cost.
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

          {/* Asymmetric 4-Step Flow & Key Highlights */}
          <div id="how-it-works" className="reveal-on-scroll grid grid-cols-1 lg:grid-cols-12 gap-8 items-start scroll-mt-24">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
                How It Works
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Clear Light Guidance &amp; Easy Returns
              </h2>
              <p className="text-slate-300 leading-relaxed text-sm sm:text-base">
                <span className="text-white font-medium">ShelfSense</span> removes guesswork the
                moment a book is returned: scan the book and its exact spot lights up green, the shelf
                screen shows where to place it, and the online library updates automatically.
              </p>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="liquid-glass rounded-2xl p-4">
                  <div className="font-mono text-lg font-bold text-cyan-300">2 Racks</div>
                  <p className="mt-1 text-xs text-slate-400">
                    1 shelf with 6 guided spots (30 lights total)
                  </p>
                </div>
                <div className="liquid-glass rounded-2xl p-4">
                  <div className="font-mono text-lg font-bold text-emerald-300">18s Timer</div>
                  <p className="mt-1 text-xs text-slate-400">
                    Comfortable countdown to place each book back
                  </p>
                </div>
              </div>
            </div>

            {/* Interactive 4-Step Flow + Friendly Illustration */}
            <div ref={workflowCardRef} className="lg:col-span-7 liquid-glass rounded-3xl p-5 sm:p-7 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-emerald-300">
                    Four Simple Steps
                  </span>
                  <h3 className="text-lg sm:text-xl font-bold text-white">
                    {activeStep.step}. {activeStep.title}
                  </h3>
                </div>
                <span className="self-start rounded-full bg-cyan-400/15 border border-cyan-300/35 px-3 py-1 text-[11px] font-semibold text-cyan-200">
                  {activeStep.badge}
                </span>
              </div>

              {/* Step Illustration */}
              <div className="rounded-2xl bg-black/45 border border-white/10 p-4 sm:p-5">
                <svg
                  viewBox="0 0 560 170"
                  className="w-full h-auto"
                  role="img"
                  aria-label={`Step ${activeStep.step}: ${activeStep.title}`}
                >
                  {/* Step 1: Library Card */}
                  <g opacity={activeStepIdx === 0 ? 1 : 0.48} className="transition-opacity duration-500">
                    <rect x="18" y="34" width="84" height="54" rx="8" fill="var(--theme-svg-surface, #091a26)" stroke="var(--theme-accent, #00f0ff)" strokeWidth="1.5" />
                    <text x="60" y="57" textAnchor="middle" fill="var(--theme-svg-ink, #e2e8f0)" fontSize="9.5" fontFamily="Inter, sans-serif" fontWeight="600">ID CARD</text>
                    <text x="60" y="72" textAnchor="middle" fill="var(--theme-accent-2, #34d399)" fontSize="8.5" fontFamily="Inter, sans-serif">Tap first</text>
                    <circle cx="60" cy="118" r="18" fill="color-mix(in srgb, var(--theme-accent, #00f0ff) 12%, transparent)" stroke="var(--theme-accent, #00f0ff)" strokeWidth="1.2" strokeDasharray="3 2" />
                    <text x="60" y="121" textAnchor="middle" fill="var(--theme-accent-ink, #7dd3fc)" fontSize="8" fontFamily="Inter, sans-serif">Reader</text>
                  </g>

                  {/* Connector 1 -> 2 */}
                  <path d="M112 62 H148" stroke={activeStepIdx >= 1 ? 'var(--theme-accent, #00f0ff)' : 'var(--theme-svg-idle, #334155)'} strokeWidth="2" strokeDasharray="4 3" />

                  {/* Step 2: Book Scan */}
                  <g opacity={activeStepIdx === 1 ? 1 : 0.48} className="transition-opacity duration-500">
                    <rect x="156" y="28" width="92" height="68" rx="8" fill="var(--theme-svg-surface-alt, #091f2a)" stroke="var(--theme-accent-2, #34d399)" strokeWidth="1.5" />
                    <rect x="156" y="28" width="12" height="68" rx="3" fill="color-mix(in srgb, var(--theme-accent-2, #34d399) 24%, transparent)" />
                    <text x="208" y="54" textAnchor="middle" fill="var(--theme-svg-ink, #ffffff)" fontSize="9.5" fontFamily="Inter, sans-serif" fontWeight="600">BOOK</text>
                    <text x="208" y="72" textAnchor="middle" fill="var(--theme-accent-ink, #67f7ff)" fontSize="8.5" fontFamily="Inter, sans-serif">Finds spot</text>
                    <text x="202" y="121" textAnchor="middle" fill="var(--theme-svg-muted, #94a3b8)" fontSize="8" fontFamily="Inter, sans-serif">Instant lookup</text>
                  </g>

                  {/* Connector 2 -> 3 */}
                  <path d="M258 62 H294" stroke={activeStepIdx >= 2 ? 'var(--theme-accent, #00f0ff)' : 'var(--theme-svg-idle, #334155)'} strokeWidth="2" strokeDasharray="4 3" />

                  {/* Step 3: Shelf Lights */}
                  <g opacity={activeStepIdx === 2 ? 1 : 0.52} className="transition-opacity duration-500">
                    <rect x="302" y="28" width="104" height="106" rx="10" fill="var(--theme-svg-surface, #07141f)" stroke={activeStepIdx === 2 ? 'var(--theme-accent-2, #34d399)' : 'var(--glass-accent-border, rgba(255,255,255,0.2))'} strokeWidth="1.4" />
                    <text x="354" y="46" textAnchor="middle" fill="var(--theme-svg-muted, #94a3b8)" fontSize="8.5" fontFamily="Inter, sans-serif" fontWeight="600">SHELF LIGHTS</text>
                    {[0, 1].map((z) => (
                      <rect
                        key={z}
                        x="314"
                        y={58 + z * 24}
                        width="80"
                        height="18"
                        rx="4"
                        fill={activeStepIdx === 2 && z === 1 ? 'var(--theme-accent-2, #34d399)' : 'color-mix(in srgb, var(--theme-svg-muted, #94a3b8) 16%, transparent)'}
                        stroke={activeStepIdx === 2 && z === 1 ? 'var(--theme-accent, #6ee7b7)' : 'var(--glass-accent-border, rgba(255,255,255,0.18))'}
                        strokeWidth="1"
                      />
                    ))}
                    <text
                      x="354"
                      y="122"
                      textAnchor="middle"
                      fill={activeStepIdx === 2 ? 'var(--theme-accent-2, #34d399)' : 'var(--theme-svg-muted, #94a3b8)'}
                      fontSize="8.5"
                      fontFamily="Inter, sans-serif"
                    >
                      {activeStepIdx === 2 ? 'Spot lit green' : 'Standing by'}
                    </text>
                  </g>

                  {/* Connector 3 -> 4 */}
                  <path d="M416 62 H446" stroke={activeStepIdx === 3 ? 'var(--theme-accent-2, #34d399)' : 'var(--theme-svg-idle, #334155)'} strokeWidth="2" strokeDasharray="4 3" />

                  {/* Step 4: Confirmed */}
                  <g opacity={activeStepIdx === 3 ? 1 : 0.48} className="transition-opacity duration-500">
                    <rect x="454" y="28" width="90" height="106" rx="10" fill="var(--theme-svg-surface-alt, #061b18)" stroke={activeStepIdx === 3 ? 'var(--theme-accent-2, #34d399)' : 'var(--glass-accent-border, rgba(255,255,255,0.2))'} strokeWidth="1.5" />
                    <text x="499" y="46" textAnchor="middle" fill="var(--theme-svg-muted, #94a3b8)" fontSize="8" fontFamily="Inter, sans-serif" fontWeight="600">CONFIRMED</text>
                    <circle cx="482" cy="78" r="9" fill={activeStepIdx === 3 ? 'var(--theme-accent-2, #34d399)' : 'var(--theme-svg-idle, #1e293b)'} />
                    <circle cx="516" cy="78" r="9" fill="rgba(239,68,68,0.25)" stroke="#ef4444" strokeWidth="1" />
                    <text x="499" y="102" textAnchor="middle" fill="var(--theme-accent-ink, #7dd3fc)" fontSize="8" fontFamily="Inter, sans-serif">Chime / Alert</text>
                    <text
                      x="499"
                      y="122"
                      textAnchor="middle"
                      fill={activeStepIdx === 3 ? 'var(--theme-accent-2, #34d399)' : 'var(--theme-svg-muted, #94a3b8)'}
                      fontSize="8.5"
                      fontFamily="Inter, sans-serif"
                    >
                      {activeStepIdx === 3 ? 'Saved live!' : 'Ready'}
                    </text>
                  </g>
                </svg>

                <p className="mt-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {activeStep.detail}
                </p>
                <p className="mt-2 text-[11px] font-medium text-cyan-300/90">
                  In action: {activeStep.hardware}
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
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">Tradeoffs &amp; Solutions</p>
                    <h3 className="text-lg font-bold text-white">Limits &amp; How We Handle Them</h3>
                  </div>
                </div>
                <span className="text-[11px] rounded-full bg-amber-400/15 border border-amber-400/30 px-2.5 py-0.5 text-amber-200 font-medium">
                  Good to Know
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
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
                Common Questions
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

          {/* Transition CTA into Part 2 (Live Library) */}
          <div className="reveal-on-scroll liquid-glass rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
                Next Up • Live Library
              </p>
              <h3 className="text-xl sm:text-2xl font-bold text-white">
                Explore the Interactive Shelf Map &amp; Live Books
              </h3>
              <p className="text-xs sm:text-sm text-slate-300">
                Tap any book on the virtual shelves, check what is available right now, and view recent returns.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectCustomerSection && onSelectCustomerSection('tech')}
              className="shrink-0 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-slate-950 bg-gradient-to-r from-[#00f0ff] to-[#34d399] hover:brightness-110 transition-all shadow-cyan-pulse"
            >
              <span>Open Live Library</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
        </>
      ) : (
        <>
          {/* =================================================================
              PART 2: LIVE LIBRARY, SHELF MAP, ACTIVITY & FRIENDLY OVERVIEW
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
                  <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-cyan-300">
                    <BookOpen className="h-4 w-4" />
                    <span>Live Library</span>
                  </div>
                  <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                    Live Shelf Map &amp; Book Availability
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
                    See where every book belongs on Shelf 1 (book IDs 1–6), tap a book for details, and check recent returns in real time.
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
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-300">
                <Database className="h-4 w-4" />
                <span>Live Catalogue &amp; Activity</span>
              </div>
              <h2 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Browse Books &amp; Recent Returns
              </h2>
              <p className="mt-1 text-sm text-slate-300 max-w-2xl">
                Updates automatically whenever a book is scanned — no need to refresh. Member card numbers are kept private on this public view.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 self-start rounded-full bg-white/[0.05] border border-white/15 px-3.5 py-1.5 text-xs font-medium text-slate-300">
              <Lock className="h-3.5 w-3.5 text-emerald-300" />
              <span>View-Only Mode</span>
            </div>
          </div>

          {/* Friendly Connection Error Banner */}
          {(telemetry.publicHasError ?? telemetry.hasError) && (
            <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 p-4 sm:p-5 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-rose-200">
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-300" />
                <span>Live library updates are temporarily unavailable</span>
              </div>
              <p className="text-xs sm:text-sm text-rose-100/85 leading-relaxed">
                Please check your internet connection or ask the librarian to check access settings.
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

              {/* Card 3: Recent Activity Feed */}
              <div className="liquid-glass rounded-3xl p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                    <Clock className="h-4 w-4" />
                    Recent Activity
                  </span>
                  <span className="text-xs text-slate-400">
                    {telemetry.totalLibraryLogs}{' '}
                    {telemetry.totalLibraryLogs === 1 ? 'update' : 'updates'}
                  </span>
                </div>
                {telemetry.logsError ? (
                  <p className="text-xs text-rose-200/90 leading-relaxed">
                    Activity updates are temporarily unavailable.
                  </p>
                ) : (telemetry.sortedLogs || []).length === 0 ? (
                  <p className="text-xs text-slate-400">No recent scans yet.</p>
                ) : (
                  <div className="space-y-2">
                    {(telemetry.sortedLogs || []).slice(0, 2).map((log) => {
                      const info = getFriendlyEventInfo(log.eventType);
                      const isStudentWait = log.eventType === 'STUDENT_SCAN_SUCCESS';
                      const pillClass =
                        info.tone === 'alert'
                          ? 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                          : info.tone === 'warning'
                          ? 'bg-amber-400/15 border-amber-400/30 text-amber-200'
                          : info.tone === 'info'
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
                                : log.bookTitle || info.label}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {log.studentName || 'Member'}
                              {log.shelf > 0 || log.rack > 0
                                ? ` • ${formatLocationSummary(log.shelf, log.rack)}`
                                : ''}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${pillClass}`}
                          >
                            {info.label}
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
              storageKey={`public.friendly.${activeTab}`}
              columns={publicTabConfig.columns}
              rows={publicTabConfig.rows}
              loading={publicTabConfig.loading}
              readOnly
              enableExports={false}
              maskUidKeys={publicTabConfig.maskUidKeys}
              defaultSort={publicTabConfig.defaultSort}
              onInspectRow={(row) => setInspectedRow(row)}
              emptyMessage={
                !telemetry.isConfigured
                  ? 'Live library data is not connected yet. Please ask the administrator to finish setup.'
                  : collections[activeTab]?.error
                  ? 'Could not load this list right now. Please try again in a moment.'
                  : 'No matching items found.'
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
          {/* 6-Card Key Features Grid */}
          <div id="capabilities" className="reveal-on-scroll space-y-8 scroll-mt-24">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
                Key Features
              </p>
              <h2 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Built for Everyday Library Reliability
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
                        <span className="text-[11px] font-medium rounded-full bg-white/[0.06] border border-white/10 px-2.5 py-1 text-emerald-300">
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

          {/* Friendly Hardware Overview */}
          <div id="hardware" className="reveal-on-scroll space-y-8 scroll-mt-24">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
                  How It Is Built
                </p>
                <h2 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  Simple Parts Inside the Smart Shelf
                </h2>
              </div>
              <span className="text-xs text-slate-400">
                Compact, safe &amp; school-friendly hardware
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
                      <p className="text-[11px] font-medium uppercase tracking-wider text-cyan-300">
                        {hw.role}
                      </p>
                      <h3 className="text-base font-bold text-white mt-0.5">{hw.name}</h3>
                    </div>
                    <span className="shrink-0 rounded-md bg-emerald-400/10 border border-emerald-400/25 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                      {hw.rail}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{hw.spec}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Friendly Logic Overview */}
          <div id="math-models" className="reveal-on-scroll space-y-8 scroll-mt-24">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
                Smart Matching Logic
              </p>
              <h2 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-white">
                How Books Are Found in an Instant
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Step Order Card */}
              <div className="liquid-glass rounded-3xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">01 • Order</span>
                  <Activity className="h-4 w-4 text-cyan-300" />
                </div>
                <h3 className="text-lg font-bold text-white">
                  Guided Step-by-Step Flow
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  ShelfSense follows a strict, predictable order so scans never get mixed up: tap your card first, then scan the book, then place it on the lit green spot.
                </p>
                <div className="flex items-center gap-2 text-xs font-medium">
                  <span className="rounded-lg bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-1 text-emerald-200">
                    Card First
                  </span>
                  <span className="text-slate-500">→</span>
                  <span className="rounded-lg bg-cyan-400/15 border border-cyan-400/30 px-2.5 py-1 text-cyan-200">
                    Then Book
                  </span>
                </div>
              </div>

              {/* Instant Spot Matching Card */}
              <div className="liquid-glass rounded-3xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    02 • Lookup
                  </span>
                  <Layers className="h-4 w-4 text-emerald-300" />
                </div>
                <h3 className="text-lg font-bold text-white">
                  Direct Home-Spot Matching
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Each book sticker points directly to its assigned shelf, rack, and spot — so ShelfSense lights up the exact place in under 50 milliseconds without searching through lists.
                </p>
                <div className="flex items-center gap-2 text-xs font-medium">
                  <span className="rounded-lg bg-cyan-400/15 border border-cyan-400/30 px-2.5 py-1 text-cyan-200">
                    Book Tag
                  </span>
                  <span className="text-slate-500">→</span>
                  <span className="rounded-lg bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-1 text-emerald-200">
                    Shelf &amp; Rack
                  </span>
                </div>
              </div>

              {/* Smart Background Sync Card */}
              <div className="liquid-glass rounded-3xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-sky-300">
                    03 • Sync
                  </span>
                  <Radio className="h-4 w-4 text-sky-300" />
                </div>
                <h3 className="text-lg font-bold text-white">
                  Smart Change-Only Updates
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  When syncing with the online library, ShelfSense only updates the books or members that actually changed — keeping everything fast, light on memory, and built to last.
                </p>
                <div className="flex items-center gap-2 text-xs font-medium">
                  <span className="rounded-lg bg-white/[0.06] border border-white/15 px-2.5 py-1 text-slate-200">
                    Shelf Memory
                  </span>
                  <span className="text-slate-500">⇄</span>
                  <span className="rounded-lg bg-cyan-400/15 border border-cyan-400/30 px-2.5 py-1 text-cyan-200">
                    Live Portal
                  </span>
                </div>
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

      {/* Friendly Item / Activity Details Drawer */}
      <RawDocDrawer
        doc={inspectedRow}
        collectionName={activeTab}
        maskUidKeys={publicTabConfig.maskUidKeys}
        friendly
        onClose={() => setInspectedRow(null)}
      />
    </main>
  );
}
