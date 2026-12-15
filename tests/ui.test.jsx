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
import { COLLECTION_COLUMNS, COLLECTION_NAMES } from '../src/core/schemas.js';
import CustomerShowcase from '../src/pages/CustomerShowcase.jsx';
import DeveloperAdminPanel from '../src/pages/DeveloperAdminPanel.jsx';

const MOCK_BOOKS = [
  {
    id: '53129DCD530001',
    active: true,
    name: 'Geronimo Stilton - A Fabumouse Vacation for Geronimo',
    rack: 1,
    shelf: 1,
  },
  {
    id: '53DD90CD530001',
    active: false,
    name: 'book8',
    rack: 1,
    shelf: 2,
  },
];

const MOCK_STUDENTS = [
  { id: 'C94B8554', active: true, name: 'S.Abdul Rehan' },
  { id: '37E09604', active: false, name: 'Shivank' },
];

const MOCK_LOGS = [
  {
    id: '2026-11-10_100908',
    bookTitle: 'Geronimo Stilton - A Fabumouse Vacation for Geronimo',
    bookUID: 'F10F7E05',
    eventType: 'BOOK_PROCESSED',
    loginTime: '2026-11-10 10:09:05',
    rack: 1,
    shelf: 1,
    statusNote: 'Student authenticated & book mapped to Shelf 1, Rack 1',
    studentName: 'S.Abdul Rehan',
    studentUID: 'C94B8554',
    timestamp: '2026-11-10 10:09:08',
  },
];

const MOCK_COMMANDS = [
  {
    id: '2026-11-09_230617',
    actionSummary: 'Unrecognized command received in Serial CLI.',
    command: 'all',
    docId: '2026-11-09_230617',
    executionStatus: 'UNKNOWN_COMMAND',
    freeHeapAfter: 157760,
    freeHeapBefore: 158548,
    heapDelta: -788,
    serialOutput: 'CLI> all\n[ERR] UNKNOWN_COMMAND',
    stateAfter: '{"mode":"NORMAL_STANDBY"}',
    stateBefore: '{"mode":"NORMAL_STANDBY"}',
    systemMode: 'NORMAL_STANDBY',
    timestamp: '2026-11-09 23:06:17',
  },
];

const MOCK_COLLECTIONS = {
  [COLLECTION_NAMES.BOOKS]: { data: MOCK_BOOKS, loading: false, error: null },
  [COLLECTION_NAMES.STUDENTS]: { data: MOCK_STUDENTS, loading: false, error: null },
  [COLLECTION_NAMES.LIBRARY_LOGS]: { data: MOCK_LOGS, loading: false, error: null },
  [COLLECTION_NAMES.COMMANDS_LOG]: { data: MOCK_COMMANDS, loading: false, error: null },
};

const MOCK_TELEMETRY = {
  totalBooks: 2,
  activeBooks: 1,
  unavailableBooks: 1,
  activeRatio: 0.5,
  totalStudents: 2,
  activeStudents: 1,
  totalLibraryLogs: 1,
  totalCommandLogs: 1,
  securityAlertCount: 0,
  latestLog: MOCK_LOGS[0],
  sortedLogs: MOCK_LOGS,
  rackGroups: [
    {
      rack: 1,
      shelves: [
        { shelf: 1, books: [MOCK_BOOKS[0]] },
        { shelf: 2, books: [MOCK_BOOKS[1]] },
      ],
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
    expect(aboutHtml).toContain('Disadvantages &amp; Mitigations');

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
    expect(techHtml).toContain('Interactive Smart Rack');
    expect(techHtml).toContain('Embedded Architecture');
    expect(techHtml).toContain('Formal Mathematical Foundations');

    // Strictly zero admin write controls in either public section
    for (const html of [aboutHtml, techHtml]) {
      expect(html).not.toContain('Bulk Delete');
      expect(html).not.toContain('Add Book');
      expect(html).not.toContain('Add Student');
      expect(html).not.toContain('ADMIN WRITE MODE UNLOCKED');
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
    expect(adminHtml).toContain('Add Book');
    expect(adminHtml).toContain('book_names');
    expect(adminHtml).toContain('student_names');
    expect(adminHtml).toContain('library_logs');
    expect(adminHtml).toContain('commands-log');
    expect(adminHtml).toContain('53129DCD530001');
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
    expect(navHtml).toContain('Tech &amp; Live Data');
    expect(navHtml).toContain('LIVE • eur3');
    expect(navHtml).toContain('ONLINE');
    expect(navHtml).toContain('Admin Access');

    const heroHtml = renderToStaticMarkup(<HeroBookGraphic telemetry={MOCK_TELEMETRY} />);
    expect(heroHtml).toContain('RC522');
    expect(heroHtml).toContain('WS2812B');

    const rackHtml = renderToStaticMarkup(
      <SmartRackVisualizer rackGroups={MOCK_TELEMETRY.rackGroups} />
    );
    expect(rackHtml).toContain('Rack 1');
    expect(rackHtml).toContain('>Shelf 1<');
    expect(rackHtml).toContain('>Shelf 2<');
    expect(rackHtml.indexOf('>Shelf 2<')).toBeLessThan(rackHtml.indexOf('>Shelf 1<'));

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
      />
    );
    expect(themeLightHtml).toContain('Daylight Sky');
    expect(themeLightHtml).toContain('Graphite Frost');
    expect(themeLightHtml).toContain('Use Site Default');

    const backdropHtml = renderToStaticMarkup(
      <ScrollBookBackdrop scrollProgress={0.5} themeMode="dark" />
    );
    expect(backdropHtml).toContain('<svg');
  });
});
