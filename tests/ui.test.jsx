import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import DataTable from '../src/components/DataTable.jsx';
import HeroBookGraphic from '../src/components/HeroBookGraphic.jsx';
import Navbar from '../src/components/Navbar.jsx';
import PasscodeModal from '../src/components/PasscodeModal.jsx';
import RawDocDrawer from '../src/components/RawDocDrawer.jsx';
import ScrollBookBackdrop from '../src/components/ScrollBookBackdrop.jsx';
import SmartRackVisualizer from '../src/components/SmartRackVisualizer.jsx';
import ThemeSettingsModal from '../src/components/ThemeSettingsModal.jsx';
import {
  COLLECTION_COLUMNS,
  COLLECTION_NAMES,
  computeSwitchMappings,
} from '../src/core/schemas.js';
import CustomerShowcase from '../src/pages/CustomerShowcase.jsx';
import DeveloperAdminPanel from '../src/pages/DeveloperAdminPanel.jsx';

const MOCK_BOOKS = [
  {
    id: '53129DCD530001',
    active: true,
    name: 'Geronimo Stilton - A Fabumouse Vacation for Geronimo',
    rack: 1,
    shelf: 1,
    slot: 1,
    bookId: 1,
  },
  {
    id: '53DD90CD530001',
    active: false,
    name: 'book8',
    rack: 2,
    shelf: 1,
    slot: null,
    bookId: 4,
  },
];

const MOCK_STUDENTS = [
  { id: 'C94B8554', active: true, name: 'S.Abdul Rehan' },
  { id: '37E09604', active: false, name: 'Shivank' },
];

const MOCK_LOGS_SUCCESSFUL = [
  {
    id: '2026-11-10_100908',
    _collectionPath: 'library_logs/records/successful',
    category: 'successful',
    action: 'Book Scan & Return Successful',
    bookTitle: 'Geronimo Stilton - A Fabumouse Vacation for Geronimo',
    bookUID: 'F10F7E05',
    bookScanStatus: 'SUCCESS',
    eventType: 'BOOK_RETURNED',
    loginTime: '2026-11-10 10:09:05',
    rack: 1,
    shelf: 1,
    returnStatus: 'RETURNED_SWITCH_ACTIVE',
    switchInfo: 'SW#1 (GPIO32 S1R1#1) -> PRESENT',
    statusNote: 'Student authenticated & book placed on SW#1',
    studentName: 'S.Abdul Rehan',
    studentUID: 'C94B8554',
    studentScanStatus: 'SUCCESS',
    timestamp: '2026-11-10 10:09:08',
  },
];

const MOCK_LOGS_UNSUCCESSFUL = [
  {
    id: '2026-11-10_101500',
    _collectionPath: 'library_logs/records/unsuccessful',
    category: 'unsuccessful',
    action: 'Book Scanned But Not Returned',
    bookTitle: 'book8',
    bookUID: '53DD90CD530001',
    bookScanStatus: 'SUCCESS',
    eventType: 'BOOK_NOT_RETURNED',
    loginTime: '2026-11-10 10:14:40',
    rack: 2,
    shelf: 1,
    returnStatus: 'NOT_RETURNED_TIMEOUT',
    switchInfo: 'SW#1 (GPIO32 S1R1#1) -> EMPTY (18s Timeout)',
    statusNote: '18s window expired without switch activation',
    studentName: 'Shivank',
    studentUID: '37E09604',
    studentScanStatus: 'SUCCESS',
    timestamp: '2026-11-10 10:15:00',
  },
];

const MOCK_LOGS_ANONYMOUS = [];
const MOCK_LOGS = [...MOCK_LOGS_SUCCESSFUL, ...MOCK_LOGS_UNSUCCESSFUL];

const MOCK_COMMANDS = [
  {
    id: '2026-11-09_230617',
    actionSummary: 'Unrecognized command received in Serial CLI.',
    command: 'testswitches',
    docId: '2026-11-09_230617',
    executionStatus: 'UNKNOWN_COMMAND',
    freeHeapAfter: 157760,
    freeHeapBefore: 158548,
    heapDelta: -788,
    serialOutput: 'CLI> all\n[ERR] UNKNOWN_COMMAND',
    stateAfter: '{"mode":"REST_MODE","switches":"Switches (12)"}',
    stateBefore: '{"mode":"NORMAL_STANDBY"}',
    systemMode: 'REST_MODE',
    timestamp: '2026-11-09 23:06:17',
  },
];

const MOCK_SWITCHES = [
  {
    id: 'SW1',
    switchId: 1,
    pin: 13,
    pullup: 'INPUT_PULLUP',
    shelf: 1,
    rack: 1,
    slot: 1,
    bookUID: '53129DCD530001',
    active: true,
    wiring: 'SERIES_AND_C_NO',
  },
];

const MOCK_COLLECTIONS = {
  [COLLECTION_NAMES.BOOKS]: { data: MOCK_BOOKS, loading: false, error: null },
  [COLLECTION_NAMES.STUDENTS]: { data: MOCK_STUDENTS, loading: false, error: null },
  [COLLECTION_NAMES.SWITCHES_CONNECTION]: { data: MOCK_SWITCHES, loading: false, error: null },
  [COLLECTION_NAMES.LIBRARY_LOGS]: { data: MOCK_LOGS, loading: false, error: null },
  [COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL]: {
    data: MOCK_LOGS_SUCCESSFUL,
    loading: false,
    error: null,
  },
  [COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL]: {
    data: MOCK_LOGS_UNSUCCESSFUL,
    loading: false,
    error: null,
  },
  [COLLECTION_NAMES.LIBRARY_LOGS_ANONYMOUS]: {
    data: MOCK_LOGS_ANONYMOUS,
    loading: false,
    error: null,
  },
  [COLLECTION_NAMES.COMMANDS_LOG]: { data: MOCK_COMMANDS, loading: false, error: null },
};

const MOCK_TELEMETRY = {
  totalBooks: 2,
  activeBooks: 1,
  unavailableBooks: 1,
  activeRatio: 0.5,
  totalStudents: 2,
  activeStudents: 1,
  totalSwitches: 6,
  activeSwitches: 1,
  switchMappings: computeSwitchMappings(MOCK_BOOKS),
  totalLibraryLogs: 2,
  successfulLogsCount: 1,
  unsuccessfulLogsCount: 1,
  anonymousLogsCount: 0,
  returnedBooksCount: 1,
  notReturnedCount: 1,
  totalCommandLogs: 1,
  securityAlertCount: 0,
  latestLog: MOCK_LOGS[0],
  sortedLogs: MOCK_LOGS,
  logsError: null,
  booksError: null,
  switchesError: null,
  rackGroups: [
    {
      rack: 1,
      shelves: [{ shelf: 1, books: [MOCK_BOOKS[0]] }],
    },
    {
      rack: 2,
      shelves: [{ shelf: 1, books: [MOCK_BOOKS[1]] }],
    },
  ],
  isConfigured: true,
  isLoading: false,
  isConnected: true,
  fromCache: false,
  hasError: false,
  projectId: 'shelf-sense-f86ba',
  region: 'eur3',
  lastSyncedAt: 1700000000000,
};

describe('UI Components & Pages SSR Smoke Checks', () => {
  it('renders CustomerShowcase strictly read-only across About Project & Tech/Live Data', () => {
    const aboutHtml = renderToStaticMarkup(
      <CustomerShowcase
        collections={MOCK_COLLECTIONS}
        telemetry={MOCK_TELEMETRY}
        registerSection={() => () => {}}
        customerSection="about"
        onSelectCustomerSection={() => {}}
      />
    );

    expect(aboutHtml).toContain('Eliminate Misplaced');
    expect(aboutHtml).toContain('Epic Crafterz');
    expect(aboutHtml).toContain('M.A. Pavan');
    expect(aboutHtml).toContain('S. Abdul Rehan');
    expect(aboutHtml).toContain('T26839871');
    expect(aboutHtml).toContain('SDG 4');
    expect(aboutHtml).toContain('The Problem Today');
    expect(aboutHtml).toContain('The ShelfSense Solution');
    expect(aboutHtml).toContain('Where ShelfSense Can Be Used');
    expect(aboutHtml).toContain('Key Advantages');
    expect(aboutHtml).toContain('2 Racks');
    expect(aboutHtml).toContain('1 shelf with 6 guided spots (30 lights total)');
    expect(aboutHtml).toContain('Limits &amp; How We Handle Them');

    const techHtml = renderToStaticMarkup(
      <CustomerShowcase
        collections={MOCK_COLLECTIONS}
        telemetry={MOCK_TELEMETRY}
        registerSection={() => () => {}}
        customerSection="tech"
        onSelectCustomerSection={() => {}}
      />
    );

    expect(techHtml).toContain('Geronimo Stilton');
    expect(techHtml).toContain('Shelf Availability');
    expect(techHtml).toContain('Find Any Book on the Shelf');
    expect(techHtml).toContain('Simple Parts Inside the Smart Shelf');
    expect(techHtml).toContain('Smart Matching Logic');
    expect(techHtml).toContain('Returned');
    expect(techHtml).toContain('Needs Attention');
    expect(techHtml).toContain('Other Alerts');
    expect(techHtml).toContain('Spot 1');
    expect(techHtml).toContain('2 updates');
    // Option B book-id 4 (book8) has slot: null yet still resolves to SW4's Spot 1 in the public table
    const tableSlice = techHtml.slice(techHtml.indexOf('<table'));
    const book8RowMatch = tableSlice.match(/<tr[^>]*>[\s\S]*?book8[\s\S]*?<\/tr>/);
    expect(book8RowMatch?.[0] || '').toContain('Spot 1');
    expect(book8RowMatch?.[0] || '').not.toContain('>Any<');
    expect(techHtml).toContain('View-Only Mode');

    const singularActivityHtml = renderToStaticMarkup(
      <CustomerShowcase
        collections={MOCK_COLLECTIONS}
        telemetry={{ ...MOCK_TELEMETRY, totalLibraryLogs: 1 }}
        registerSection={() => () => {}}
        customerSection="tech"
        onSelectCustomerSection={() => {}}
      />
    );
    expect(singularActivityHtml).toContain('1 update');
    expect(singularActivityHtml).not.toContain('1 updates');
    // Public view stays clean and jargon-free for everyday clients & visitors
    for (const html of [aboutHtml, techHtml]) {
      expect(html).not.toContain('Bulk Delete');
      expect(html).not.toContain('Add Book');
      expect(html).not.toContain('Add Student');
      expect(html).not.toContain('ADMIN WRITE MODE UNLOCKED');
      expect(html).not.toContain('onSnapshot');
      expect(html).not.toContain('book_names');
      expect(html).not.toContain('library_logs');
      expect(html).not.toContain('GPIO 13');
      expect(html).not.toContain('MFRC522');
      expect(html).not.toContain('Export CSV');
      expect(html).not.toContain('Export JSON');
    }
  });

  it('masks student card UIDs in public read-only DataTable & RawDocDrawer', () => {
    const tableHtml = renderToStaticMarkup(
      <DataTable
        collectionName={COLLECTION_NAMES.STUDENTS}
        columns={COLLECTION_COLUMNS[COLLECTION_NAMES.STUDENTS]}
        rows={MOCK_STUDENTS}
        readOnly
        maskUidKeys={['id']}
      />
    );
    expect(tableHtml).toContain('C9••••54');
    expect(tableHtml).not.toContain('C94B8554');

    const drawerHtml = renderToStaticMarkup(
      <RawDocDrawer
        doc={MOCK_STUDENTS[0]}
        collectionName={COLLECTION_NAMES.STUDENTS}
        maskUidKeys={['id']}
        onClose={() => {}}
      />
    );
    expect(drawerHtml).toContain('C9••••54');
    expect(drawerHtml).not.toContain('C94B8554');
  });

  it('renders DeveloperAdminPanel with full CRUD controls & telemetry inspector', () => {
    const adminHtml = renderToStaticMarkup(
      <DeveloperAdminPanel
        collections={MOCK_COLLECTIONS}
        telemetry={MOCK_TELEMETRY}
        adminAuth={{
          configured: true,
          isUnlocked: true,
          mutationBusy: false,
          expiresAt: Date.now() + 3600_000,
          lockAdmin: () => {},
        }}
        actions={{}}
        onSwitchToCustomer={() => {}}
        globalThemeDefault={{ mode: 'dark', themeId: 'cyber-cyan' }}
        onPublishGlobalTheme={async () => ({})}
      />
    );

    expect(adminHtml).toContain('ADMIN WRITE MODE UNLOCKED');
    expect(adminHtml).toContain('Default Theme');
    expect(adminHtml).toContain('Performance');
    expect(adminHtml).toContain('Add Book');
    expect(adminHtml).toContain('book_names');
    expect(adminHtml).toContain('book-id');
    expect(adminHtml).toContain('student_names');
    expect(adminHtml).toContain('Firmware Switch Map');
    expect(adminHtml).toContain('SW1–SW6 (hardcoded)');
    expect(adminHtml).toContain('1/6');
    expect(adminHtml).toContain('library_logs/records/successful');
    expect(adminHtml).toContain('library_logs/records/unsuccessful');
    expect(adminHtml).toContain('library_logs/records/anonymous');
    expect(adminHtml).toContain('commands-log');
    expect(adminHtml).toContain('53129DCD530001');
    expect(adminHtml).toContain('SW1 • GPIO 32 • S1 R1 Spot 1 • LEDs 1-3');
    expect(adminHtml).toContain('• G32');
    expect(adminHtml).toContain('0 wrong-shelf alerts');
    expect(adminHtml).not.toContain('Add Switch');
    expect(adminHtml).not.toContain('30-pin ESP32');
    expect(adminHtml).not.toContain('match /switches_connection/');
  });

  it('renders Navbar, HeroBookGraphic, SmartRackVisualizer, PasscodeModal & Command RawDocDrawer cleanly', () => {
    const navHtml = renderToStaticMarkup(
      <Navbar
        mode="customer"
        customerSection="about"
        onSelectCustomerSection={() => {}}
        onNavigateMode={() => {}}
        onOpenPasscodeModal={() => {}}
        onLockAdmin={() => {}}
        isAdminUnlocked={false}
        telemetry={MOCK_TELEMETRY}
      />
    );
    expect(navHtml).toContain('About Project');
    expect(navHtml).toContain('Live Library');
    expect(navHtml).toContain('>LIVE<');
    expect(navHtml).not.toContain('eur3');
    expect(navHtml).toContain('ONLINE');
    expect(navHtml).toContain('Admin Access');

    const heroHtml = renderToStaticMarkup(<HeroBookGraphic telemetry={MOCK_TELEMETRY} />);
    expect(heroHtml).toContain('Live Shelf Preview');
    expect(heroHtml).toContain('SMART READER');
    expect(heroHtml).toContain('Shelf Guide Lights');
    expect(heroHtml).toContain('Rack 2 (Top)');
    expect(heroHtml).toContain('Rack 1 (Bottom)');
    expect(heroHtml).toContain('1 shelf • 2 racks');
    expect(heroHtml).toContain('16×2 LCD');
    expect(heroHtml).toContain('Plz Put Book In ');
    expect(heroHtml).toContain('Given Place 18s ');
    expect(heroHtml).not.toContain('RC522');
    expect(heroHtml).not.toContain('GPIO');

    // Live wrong-shelf alert switches HeroBookGraphic LCD to exact main.cpp warning lines
    const wrongAlertHeroHtml = renderToStaticMarkup(
      <HeroBookGraphic
        telemetry={{
          ...MOCK_TELEMETRY,
          latestWrongShelfAlert: {
            id: '2026-12-31_100000',
            eventType: 'BOOK_WRONG_SHELF',
            bookTitle: 'book4',
            bookId: 4,
            shelf: 1,
            rack: 2,
            switchInfo: 'SW#2 (GPIO33 S1R1#2) -> WRONG SLOT',
          },
        }}
      />
    );
    expect(wrongAlertHeroHtml).toContain('Book Placed In  ');
    expect(wrongAlertHeroHtml).toContain('  Wrong Spot!   ');
    expect(wrongAlertHeroHtml).toContain('Alert');

    const rackHtml = renderToStaticMarkup(
      <SmartRackVisualizer rackGroups={MOCK_TELEMETRY.rackGroups} />
    );
    expect(rackHtml).toContain('>Shelf 1<');
    expect(rackHtml).toContain('Rack 2 (Top)');
    expect(rackHtml).toContain('Rack 1 (Bottom)');
    expect(rackHtml).toContain('Book IDs 1–3');
    expect(rackHtml).toContain('Book IDs 4–6');
    expect(rackHtml).toContain('#1');
    expect(rackHtml).toContain('#4');
    expect(rackHtml).toContain('Spot 1');
    expect(rackHtml).toContain('Open spot');
    expect(rackHtml).not.toContain('Preview Wrong-Spot Alert');
    expect(rackHtml).not.toContain('30 Lights');
    expect(rackHtml).not.toContain('Show Light');
    expect(rackHtml).not.toContain('data-led-index=');
    expect(rackHtml).not.toContain('>Ready<');
    expect(rackHtml).not.toContain('book_names');

    const cabinetHtml = rackHtml.slice(rackHtml.indexOf('shelf-cabinet'));
    expect(cabinetHtml.indexOf('>Rack 2 (Top)<')).toBeLessThan(
      cabinetHtml.indexOf('>Rack 1 (Bottom)<')
    );

    // Strictly places book-id 1-3 on Rack 1 (Left/Middle/Right) and 4-6 on Rack 2
    // even if Firestore has stale rack/shelf values, and excludes unmapped books (book7+)
    const unsortedRackHtml = renderToStaticMarkup(
      <SmartRackVisualizer
        rackGroups={[
          {
            rack: 1,
            shelves: [
              {
                shelf: 1,
                books: [
                  { id: 'B3', name: 'Third', bookId: 3, shelf: 1, rack: 1, active: true },
                  { id: 'B1', name: 'First', bookId: 1, shelf: 1, rack: 1, active: true },
                  { id: 'B2', name: 'Second', bookId: 2, shelf: 1, rack: 1, active: true },
                  // Stale rack:1, shelf:2 on book-id 4,5,6 must still render on Rack 2 (Top)
                  { id: 'B6', name: 'Sixth', bookId: 6, shelf: 2, rack: 1, active: true },
                  { id: 'B4', name: 'Fourth', bookId: 4, shelf: 2, rack: 1, active: true },
                  { id: 'B5', name: 'Fifth', bookId: 5, shelf: 2, rack: 1, active: true },
                  { id: 'B7', name: 'ExtraUnmapped', bookId: null, shelf: 1, rack: 2, active: true },
                ],
              },
            ],
          },
        ]}
      />
    );
    const orderedIds = Array.from(unsortedRackHtml.matchAll(/data-book-id="(\d+)"/g)).map(
      (m) => m[1]
    );
    expect(orderedIds).toEqual(['4', '5', '6', '1', '2', '3']);
    expect(unsortedRackHtml).not.toContain('ExtraUnmapped');
    expect(unsortedRackHtml).toContain('1 other catalogue book is not assigned to a spot on Shelf 1');

    const modalHtml = renderToStaticMarkup(
      <PasscodeModal
        isOpen
        onClose={() => {}}
        onUnlock={() => ({ valid: false })}
        adminConfigured={false}
        sessionTimeoutMinutes={60}
      />
    );
    expect(modalHtml).toContain('Local Secrets File Not Configured');

    const cmdDrawerHtml = renderToStaticMarkup(
      <RawDocDrawer
        doc={MOCK_COMMANDS[0]}
        collectionName={COLLECTION_NAMES.COMMANDS_LOG}
        onClose={() => {}}
      />
    );
    expect(cmdDrawerHtml).toContain('-788 B');
    expect(cmdDrawerHtml).toContain('stateBefore');
    expect(cmdDrawerHtml).toContain('stateAfter');
    expect(cmdDrawerHtml).toContain('[ERR] UNKNOWN_COMMAND');

    const themeDarkHtml = renderToStaticMarkup(
      <ThemeSettingsModal
        isOpen
        onClose={() => {}}
        themeMode="dark"
        themeId="cyber-cyan"
        onChangeMode={() => {}}
        onSelectTheme={() => {}}
      />
    );
    expect(themeDarkHtml).toContain('Dark (12)');
    expect(themeDarkHtml).toContain('Light (12)');
    expect(themeDarkHtml).toContain('Cyber Cyan');
    expect(themeDarkHtml).toContain('Monochrome Ice');

    const themeLightHtml = renderToStaticMarkup(
      <ThemeSettingsModal
        isOpen
        onClose={() => {}}
        themeMode="light"
        themeId="daylight-sky"
        onChangeMode={() => {}}
        onSelectTheme={() => {}}
        hasPersonalOverride
        onResetToSiteDefault={() => {}}
        perfMode="auto"
        onChangePerfMode={() => {}}
        perfSettings={{
          tier: 'balanced',
          source: 'auto',
          recommendedTier: 'balanced',
          effectiveBlurPercent: 45,
          effectiveAnimPercent: 65,
          deviceInfo: {
            osLabel: 'Android 14',
            browserLabel: 'Chrome 131',
            deviceMemory: 6,
          },
        }}
      />
    );
    expect(themeLightHtml).toContain('Daylight Sky');
    expect(themeLightHtml).toContain('Graphite Frost');
    expect(themeLightHtml).toContain('Use Site Default');
    expect(themeLightHtml).toContain('Performance &amp; Graphics');
    expect(themeLightHtml).toContain('Auto');
    expect(themeLightHtml).toContain('Balanced');
    expect(themeLightHtml).toContain('Lite');
    expect(themeLightHtml).toContain('Android 14 • Chrome 131');
    expect(themeLightHtml).toContain('Blur 45% • Motion 65%');
    expect(themeLightHtml).toContain('max-h-[90vh]');
    expect(themeLightHtml).toContain('overflow-y-auto');

    const backdropHtml = renderToStaticMarkup(
      <ScrollBookBackdrop scrollProgress={0.5} themeMode="dark" enabled tier="full" />
    );
    expect(backdropHtml).toContain('<svg');
    expect(backdropHtml).toContain('will-change:transform');

    const balancedBackdropHtml = renderToStaticMarkup(
      <ScrollBookBackdrop scrollProgress={0.5} themeMode="dark" enabled tier="balanced" />
    );
    expect(balancedBackdropHtml).toContain('<svg');
    expect(balancedBackdropHtml).not.toContain('will-change:transform');

    const liteBackdropHtml = renderToStaticMarkup(
      <ScrollBookBackdrop scrollProgress={0.5} themeMode="dark" enabled={false} tier="lite" />
    );
    expect(liteBackdropHtml).toBe('');
  });

  it('handles edge cases: customer vs admin sync badge errors, STUDENT_SCAN_SUCCESS, and switch drawer', () => {
    const publicSafeNavHtml = renderToStaticMarkup(
      <Navbar
        mode="customer"
        customerSection="about"
        onSelectCustomerSection={() => {}}
        onNavigateMode={() => {}}
        onOpenPasscodeModal={() => {}}
        onLockAdmin={() => {}}
        isAdminUnlocked={false}
        telemetry={{ ...MOCK_TELEMETRY, hasError: true, publicHasError: false }}
      />
    );
    expect(publicSafeNavHtml).toContain('>LIVE<');
    expect(publicSafeNavHtml).not.toContain('SYNC ERR');
    expect(publicSafeNavHtml).not.toContain('OFFLINE');

    const adminErrNavHtml = renderToStaticMarkup(
      <Navbar
        mode="admin"
        customerSection="about"
        onSelectCustomerSection={() => {}}
        onNavigateMode={() => {}}
        onOpenPasscodeModal={() => {}}
        onLockAdmin={() => {}}
        isAdminUnlocked
        telemetry={{ ...MOCK_TELEMETRY, hasError: true, publicHasError: false }}
      />
    );
    expect(adminErrNavHtml).toContain('SYNC ERR');

    const studentScanHero = renderToStaticMarkup(
      <HeroBookGraphic
        telemetry={{
          ...MOCK_TELEMETRY,
          latestLog: {
            id: '2026-12-22_100001',
            eventType: 'STUDENT_SCAN_SUCCESS',
            studentName: 'M.A. Pavan',
            studentUID: '8DC0FA6B',
            bookTitle: '',
            bookUID: '',
            shelf: 1,
            rack: 1,
          },
        }}
      />
    );
    expect(studentScanHero).toContain('M.A. Pavan • Waiting for Book Scan');
    expect(studentScanHero).not.toContain('Untitled Book');

    const bookDrawerHtml = renderToStaticMarkup(
      <RawDocDrawer
        doc={{
          id: '53129DCD530001',
          name: 'Geronimo Stilton',
          shelf: 1,
          rack: 1,
          slot: 1,
          bookId: 4, // Deliberate mismatch vs SW4 (S1 R2)
          active: true,
        }}
        collectionName={COLLECTION_NAMES.BOOKS}
        onClose={() => {}}
      />
    );
    expect(bookDrawerHtml).toContain('book-id: 4');
    expect(bookDrawerHtml).toContain('SW4');
    expect(bookDrawerHtml).toContain('GPIO 16');
    expect(bookDrawerHtml).toContain('16-18');
    expect(bookDrawerHtml).toContain('Mismatch');

    const friendlyBookDrawerHtml = renderToStaticMarkup(
      <RawDocDrawer
        doc={MOCK_BOOKS[0]}
        collectionName={COLLECTION_NAMES.BOOKS}
        friendly
        onClose={() => {}}
      />
    );
    expect(friendlyBookDrawerHtml).toContain('Book ID');
    expect(friendlyBookDrawerHtml).toContain('#1');

    const switchDrawerHtml = renderToStaticMarkup(
      <RawDocDrawer
        doc={MOCK_SWITCHES[0]}
        collectionName={COLLECTION_NAMES.SWITCHES_CONNECTION}
        onClose={() => {}}
      />
    );
    expect(switchDrawerHtml).toContain('SW1');
    expect(switchDrawerHtml).toContain('SERIES_AND_C_NO');
  });

  it('renders BOOK_WRONG_SHELF / WRONG_SHELF_PLACED rose alert badges, live banners & missing pin fallback', () => {
    const wrongShelfRow = {
      id: '2026-12-27_014500',
      _collectionPath: 'library_logs/records/unsuccessful',
      category: 'unsuccessful',
      eventType: 'BOOK_WRONG_SHELF',
      action: 'Book Placed In Wrong Slot',
      bookTitle: 'Physics Fundamentals',
      bookUID: '53129DCD530001',
      bookScanStatus: 'SUCCESS',
      studentName: 'M.A. Pavan',
      studentUID: '8DC0FA6B',
      studentScanStatus: 'SUCCESS',
      shelf: 1,
      rack: 2,
      returnStatus: 'WRONG_SHELF_PLACED',
      switchInfo: 'SW#3 (GPIO14 S1R1#1) -> WRONG SLOT',
      timestamp: '2026-12-27 01:45:00',
      statusNote: 'Alarm sounding until corrected',
    };

    const tableHtml = renderToStaticMarkup(
      <DataTable
        collectionName={COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL}
        columns={COLLECTION_COLUMNS[COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL]}
        rows={[wrongShelfRow]}
        readOnly
      />
    );
    expect(tableHtml).toContain('BOOK_WRONG_SHELF');
    expect(tableHtml).toContain('WRONG_SHELF_PLACED');
    expect(tableHtml).toMatch(/bg-rose-500\/15[^>]*>BOOK_WRONG_SHELF</);
    expect(tableHtml).toMatch(/bg-rose-500\/15[^>]*>WRONG_SHELF_PLACED</);

    // Missing switch pin renders as '—' cleanly (never GPIO 13)
    const missingPinTable = renderToStaticMarkup(
      <DataTable
        collectionName={COLLECTION_NAMES.SWITCHES_CONNECTION}
        columns={COLLECTION_COLUMNS[COLLECTION_NAMES.SWITCHES_CONNECTION]}
        rows={[
          {
            id: 'SW4',
            switchId: 4,
            pin: null,
            pullup: 'INPUT_PULLUP',
            shelf: 1,
            rack: 2,
            slot: 1,
            bookUID: '',
            wiring: 'SERIES_AND_C_NO',
            active: true,
          },
        ]}
        readOnly
      />
    );
    expect(missingPinTable).toContain('>—<');
    expect(missingPinTable).not.toContain('>13<');

    const alertTelemetry = {
      ...MOCK_TELEMETRY,
      wrongShelfCount: 3,
      latestWrongShelfAlert: wrongShelfRow,
      sortedLogs: [wrongShelfRow, ...MOCK_LOGS],
    };

    const showcaseAlertHtml = renderToStaticMarkup(
      <CustomerShowcase
        collections={{
          ...MOCK_COLLECTIONS,
          [COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL]: {
            data: [wrongShelfRow, ...MOCK_LOGS_UNSUCCESSFUL],
            loading: false,
            error: null,
          },
        }}
        telemetry={alertTelemetry}
        registerSection={() => () => {}}
        customerSection="tech"
        onSelectCustomerSection={() => {}}
      />
    );
    expect(showcaseAlertHtml).toContain('Wrong-Spot Alert');
    expect(showcaseAlertHtml).toContain('Physics Fundamentals');
    expect(showcaseAlertHtml).toContain('Shelf 1');
    expect(showcaseAlertHtml).toContain('Rack 2 (Top)');
    expect(showcaseAlertHtml).toContain('Wrong Spot!');
    expect(showcaseAlertHtml).not.toContain('BOOK_WRONG_SHELF');

    // Friendly public details drawer hides raw JSON & internal IDs
    const friendlyDrawerHtml = renderToStaticMarkup(
      <RawDocDrawer
        doc={wrongShelfRow}
        collectionName={COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL}
        maskUidKeys={['studentUID']}
        friendly
        onClose={() => {}}
      />
    );
    expect(friendlyDrawerHtml).toContain('Wrong Spot');
    expect(friendlyDrawerHtml).toContain('Placed in the wrong spot');
    expect(friendlyDrawerHtml).toContain('Shelf 1 • Rack 2 (Top)');
    expect(friendlyDrawerHtml).toContain('8D••••6B');
    expect(friendlyDrawerHtml).not.toContain('Raw Firestore Document JSON');
    expect(friendlyDrawerHtml).not.toContain('8DC0FA6B');

    const adminAlertHtml = renderToStaticMarkup(
      <DeveloperAdminPanel
        collections={MOCK_COLLECTIONS}
        telemetry={alertTelemetry}
        adminAuth={{
          configured: true,
          isUnlocked: true,
          mutationBusy: false,
          expiresAt: Date.now() + 3600_000,
          lockAdmin: () => {},
        }}
        actions={{}}
        onSwitchToCustomer={() => {}}
        globalThemeDefault={{ mode: 'dark', themeId: 'cyber-cyan' }}
        onPublishGlobalTheme={async () => ({})}
      />
    );
    expect(adminAlertHtml).toContain('LIVE WRONG-SHELF ALERT');
    expect(adminAlertHtml).toContain('Physics Fundamentals');
    expect(adminAlertHtml).toContain('3 total in unsuccessful');
    expect(adminAlertHtml).toContain('3 wrong-shelf alerts');

    // Developer RawDocDrawer shows both exact alternating 16x2 LCD screens for BOOK_WRONG_SHELF
    const wrongLogDrawerHtml = renderToStaticMarkup(
      <RawDocDrawer
        doc={wrongShelfRow}
        collectionName={COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL}
        onClose={() => {}}
      />
    );
    expect(wrongLogDrawerHtml).toContain('ESP32 16×2 LCD Output (from src/main.cpp)');
    expect(wrongLogDrawerHtml).toContain('Book Placed In  ');
    expect(wrongLogDrawerHtml).toContain('  Wrong Spot!   ');
    expect(wrongLogDrawerHtml).toContain('SW#3 Is Wrong!  ');
  });
});
