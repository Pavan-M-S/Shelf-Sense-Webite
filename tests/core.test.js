import { describe, expect, it } from 'vitest';
import {
  clearAdminSession,
  createAdminSession,
  getAdminAuthStatus,
  readAdminSession,
  verifyAdminPasscode,
} from '../src/core/authGuard.js';
import {
  COLLECTION_META,
  COLLECTION_NAMES,
  HEX_UID_REGEX,
  LIBRARY_EVENT_TYPES,
  MAX_LIMIT_SWITCHES,
  NVS_MAX_UID_LENGTH,
  RETURN_STATUS_TYPES,
  SWITCH_CLI_COMMANDS,
  SWITCH_DOC_ID_REGEX,
  computeHeapDelta,
  computeWrongShelfTelemetry,
  formatHeapDelta,
  getSwitchPinConstraints,
  maskUid,
  normalizeDocument,
  normalizeUid,
  toFirestoreSerializableDoc,
  validateBookInput,
  validateHexUid,
  validateLibraryLogUpdate,
  validateNoDuplicateSwitchBookUid,
  validateNoDuplicateSwitchPin,
  validateStudentInput,
  validateSwitchInput,
} from '../src/core/schemas.js';
import {
  buildCsvContent,
  buildJsonContent,
  processTableRows,
  toggleSortRule,
} from '../src/core/tableEngine.js';
import {
  formatFriendlyReturnStatus,
  formatLocationSummary,
  getFriendlyEventInfo,
} from '../src/core/friendlyLabels.js';
import {
  DARK_THEMES,
  LIGHT_THEMES,
  THEME_MODES,
  getThemeById,
  getThemesForMode,
} from '../src/core/themes.js';
import {
  computeLightOptics,
  computeSnellDisplacementField,
  convexSquircleHeight,
  detectRefractionEngine,
  roundedRectSdf,
} from '../src/core/liquidGlass.js';

describe('authGuard (pure passcode & session engine)', () => {
  const testConfig = { passcode: 'TEST_PASS_1234', sessionTimeoutMinutes: 30 };

  it('rejects unconfigured or placeholder secrets gracefully', () => {
    const res = verifyAdminPasscode('anything', { passcode: 'CHANGE_ME_LOCAL_PASSCODE' });
    expect(res.valid).toBe(false);
    expect(res.configured).toBe(false);
    expect(res.reason).toBe('LOCAL_SECRETS_MISSING');
    expect(getAdminAuthStatus({ passcode: '' }).configured).toBe(false);
  });

  it('validates empty, incorrect, and matching passcodes', () => {
    expect(verifyAdminPasscode('', testConfig)).toMatchObject({
      valid: false,
      configured: true,
      reason: 'EMPTY_INPUT',
    });

    expect(verifyAdminPasscode('WRONG', testConfig)).toMatchObject({
      valid: false,
      configured: true,
      reason: 'INVALID_PASSCODE',
    });

    expect(verifyAdminPasscode('TEST_PASS_1234', testConfig)).toMatchObject({
      valid: true,
      configured: true,
      reason: 'AUTHENTICATED',
      sessionTimeoutMinutes: 30,
    });
  });

  it('persists, expires, and clears admin sessions via injected storage', () => {
    const map = new Map();
    const storage = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, v),
      removeItem: (k) => map.delete(k),
    };

    const start = 1_000_000;
    const session = createAdminSession(10, storage, start);
    expect(session.unlocked).toBe(true);

    expect(readAdminSession(storage, start + 5 * 60_000)?.unlocked).toBe(true);
    expect(readAdminSession(storage, start + 11 * 60_000)).toBeNull();

    createAdminSession(10, storage, start);
    clearAdminSession(storage);
    expect(readAdminSession(storage, start + 1000)).toBeNull();
  });
});

describe('schemas (exact Firestore normalization & validators)', () => {
  it('normalizes and validates hexadecimal RFID UIDs with 15-char NVS limit', () => {
    expect(NVS_MAX_UID_LENGTH).toBe(15);
    expect(normalizeUid(' 53:12-9dcd 530001 ')).toBe('53129DCD530001');
    expect(validateHexUid('c94b8554')).toEqual({
      valid: true,
      value: 'C94B8554',
      error: null,
    });
    expect(validateHexUid('0123456789ABCDE').valid).toBe(true); // 15 chars OK
    const tooLong = validateHexUid('0123456789ABCDEF'); // 16 chars blocked by NVS key limit
    expect(tooLong.valid).toBe(false);
    expect(tooLong.error).toContain('15');
    // Legacy regex remains backwards-compatible for reading existing >15 char docs
    expect(HEX_UID_REGEX.test('0123456789ABCDEF')).toBe(true);
    expect(validateHexUid('XYZ123').valid).toBe(false);
    expect(validateHexUid('AB').valid).toBe(false);
  });

  it('masks student card UIDs cleanly for public view', () => {
    expect(maskUid('C94B8554')).toBe('C9••••54');
    expect(maskUid('53129DCD530001')).toBe('5312••••0001');
    expect(maskUid('')).toBe('—');
  });

  it('normalizes all 4 Firestore collections with exact fields', () => {
    const book = normalizeDocument(COLLECTION_NAMES.BOOKS, '53129DCD530001', {
      active: true,
      name: 'Geronimo Stilton',
      rack: 1,
      shelf: 2,
    });
    expect(book).toEqual({
      id: '53129DCD530001',
      active: true,
      name: 'Geronimo Stilton',
      rack: 1,
      shelf: 2,
      slot: null,
    });

    const pinnedBook = normalizeDocument(COLLECTION_NAMES.BOOKS, '53DF90CD530001', {
      active: true,
      title: 'Physics Reference',
      shelf: 1,
      rack: 1,
      slot: 2,
    });
    expect(pinnedBook).toEqual({
      id: '53DF90CD530001',
      active: true,
      name: 'Physics Reference',
      shelf: 1,
      rack: 1,
      slot: 2,
    });

    const student = normalizeDocument(COLLECTION_NAMES.STUDENTS, 'C94B8554', {
      active: true,
      name: 'S.Abdul Rehan',
    });
    expect(student).toEqual({
      id: 'C94B8554',
      active: true,
      name: 'S.Abdul Rehan',
    });

    const log = normalizeDocument(
      COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL,
      '2026-11-10_100908',
      {
        bookTitle: 'Geronimo Stilton',
        bookUID: 'F10F7E05',
        bookScanStatus: 'SUCCESS',
        eventType: 'BOOK_RETURNED',
        action: 'Book Scan & Return Successful',
        loginTime: '2026-11-10 10:09:05',
        rack: 1,
        shelf: 1,
        returnStatus: 'RETURNED_SWITCH_ACTIVE',
        switchInfo: 'SW#1 (GPIO32 S1R1#1) -> PRESENT',
        statusNote: 'Book placed physically on limit switch',
        studentName: 'S.Abdul Rehan',
        studentUID: 'C94B8554',
        studentScanStatus: 'SUCCESS',
        timestamp: '2026-11-10 10:09:08',
      }
    );
    expect(log._collectionPath).toBe('library_logs/records/successful');
    expect(log.category).toBe('successful');
    expect(log.eventType).toBe('BOOK_RETURNED');
    expect(log.returnStatus).toBe('RETURNED_SWITCH_ACTIVE');
    expect(log.switchInfo).toContain('SW#1');
    expect(log.rack).toBe(1);

    const cmd = normalizeDocument(COLLECTION_NAMES.COMMANDS_LOG, '2026-11-09_230617', {
      actionSummary: 'Unrecognized command received in Serial CLI.',
      command: 'all',
      docId: '2026-11-09_230617',
      executionStatus: 'UNKNOWN_COMMAND',
      freeHeapAfter: 157760,
      freeHeapBefore: 158548,
      serialOutput: 'ERR: UNKNOWN',
      stateAfter: '{}',
      stateBefore: '{}',
      systemMode: 'NORMAL_STANDBY',
      timestamp: '2026-11-09 23:06:17',
    });
    expect(cmd.heapDelta).toBe(-788);
    expect(formatHeapDelta(cmd.heapDelta)).toBe('-788 B');
    expect(computeHeapDelta(100, 150)).toBe(50);

    const rawCmd = toFirestoreSerializableDoc(COLLECTION_NAMES.COMMANDS_LOG, cmd);
    expect(rawCmd.heapDelta).toBeUndefined();
    expect(rawCmd._docId).toBe('2026-11-09_230617');
  });

  it('validates CRUD payloads strictly', () => {
    const validBook = validateBookInput({
      uid: '53dd90cd530001',
      name: '  Clean Architecture  ',
      rack: 1,
      shelf: 2,
      slot: '',
      active: true,
    });
    expect(validBook.ok).toBe(true);
    expect(validBook.hasSlot).toBe(false);
    expect(validBook.id).toBe('53DD90CD530001');
    expect(validBook.payload).toEqual({
      active: true,
      name: 'Clean Architecture',
      rack: 1,
      shelf: 2,
    });

    const pinnedValidBook = validateBookInput({
      uid: '53DF90CD530001',
      name: 'Embedded C',
      shelf: 1,
      rack: 1,
      slot: 3,
      active: true,
    });
    expect(pinnedValidBook.ok).toBe(true);
    expect(pinnedValidBook.hasSlot).toBe(true);
    expect(pinnedValidBook.payload.slot).toBe(3);

    const invalidBook = validateBookInput({
      uid: 'bad!',
      name: '',
      rack: 0,
      shelf: -1,
      slot: 7,
    });
    expect(invalidBook.ok).toBe(false);
    expect(invalidBook.errors.uid).toBeTruthy();
    expect(invalidBook.errors.name).toBeTruthy();
    expect(invalidBook.errors.rack).toBeTruthy();
    expect(invalidBook.errors.shelf).toBeTruthy();
    expect(invalidBook.errors.slot).toBeTruthy();

    expect(validateStudentInput({ uid: '37e09604', name: 'Shivank', active: true }).ok).toBe(true);
    expect(validateStudentInput({ uid: '37e09604', name: 'A'.repeat(128), active: true }).ok).toBe(false);
    expect(validateBookInput({ uid: '53DF90CD530001', name: 'Out of bounds slot', shelf: 1, rack: 1, slot: 4 }).ok).toBe(false);
    expect(validateLibraryLogUpdate({ eventType: '', statusNote: 'ok' }).ok).toBe(false);
    expect(
      validateLibraryLogUpdate({
        eventType: 'BOOK_RETURNED',
        action: 'Verified return',
        returnStatus: 'RETURNED_SWITCH_ACTIVE',
        statusNote: 'SW#1 -> PRESENT',
      }).ok
    ).toBe(true);
  });

  it('normalizes and enforces ESP32 GPIO/pullup rules on switches_connection', () => {
    const sw = normalizeDocument(COLLECTION_NAMES.SWITCHES_CONNECTION, 'SW9', {
      id: 9,
      pin: 34,
      pullup: 'INPUT',
      shelf: 2,
      rack: 2,
      slot: 3,
      bookUID: '53de90cd530001',
      active: true,
      wiring: 'SERIES_AND_C_NO',
    });
    expect(sw.id).toBe('SW9');
    expect(sw.switchId).toBe(9);
    expect(sw.bookUID).toBe('53DE90CD530001');
    expect(toFirestoreSerializableDoc(COLLECTION_NAMES.SWITCHES_CONNECTION, sw)).toMatchObject({
      _docId: 'SW9',
      id: 9,
      pin: 34,
      pullup: 'INPUT',
    });

    // GPIO 34-39 must use INPUT
    expect(getSwitchPinConstraints(34).requiredPullup).toBe('INPUT');
    expect(
      validateSwitchInput({
        docId: 'SW9',
        switchId: 9,
        pin: 34,
        pullup: 'INPUT_PULLUP',
        shelf: 1,
        rack: 1,
        slot: 1,
      }).ok
    ).toBe(false);
    expect(
      validateSwitchInput({
        docId: 'SW9',
        switchId: 9,
        pin: 34,
        pullup: 'INPUT',
        shelf: 1,
        rack: 1,
        slot: 1,
      }).ok
    ).toBe(true);

    // GPIO 12 must use INPUT_PULLUP
    expect(
      validateSwitchInput({
        docId: 'SW2',
        switchId: 2,
        pin: 12,
        pullup: 'INPUT',
        shelf: 1,
        rack: 1,
        slot: 2,
      }).ok
    ).toBe(false);
    expect(
      validateSwitchInput({
        docId: 'SW2',
        switchId: 2,
        pin: 12,
        pullup: 'INPUT_PULLUP',
        shelf: 1,
        rack: 1,
        slot: 2,
      }).ok
    ).toBe(true);

    // Missing pin must NOT default to GPIO 13 (LED_STRIP_PIN on active 38-pin profile)
    const missingPinSwitch = normalizeDocument(COLLECTION_NAMES.SWITCHES_CONNECTION, 'SW3', {
      id: 3,
      shelf: 1,
      rack: 2,
      slot: 1,
    });
    expect(missingPinSwitch.pin).toBeNull();

    // MAX_LIMIT_SWITCHES = 16 (SW1..SW16 allowed; SW0/SW17 rejected) & new CLI commands
    expect(MAX_LIMIT_SWITCHES).toBe(16);
    expect(SWITCH_DOC_ID_REGEX.test('SW1')).toBe(true);
    expect(SWITCH_DOC_ID_REGEX.test('SW16')).toBe(true);
    expect(SWITCH_DOC_ID_REGEX.test('SW0')).toBe(false);
    expect(SWITCH_DOC_ID_REGEX.test('SW17')).toBe(false);
    expect(SWITCH_CLI_COMMANDS).toContain('nvs update');
    expect(SWITCH_CLI_COMMANDS).toContain('time now');

    // Reserved, peripheral, and LED strip pins rejected (38-pin is default, blocks GPIO 13)
    expect(getSwitchPinConstraints(5).allowed).toBe(false);
    expect(getSwitchPinConstraints(2, { boardType: '30pin' }).allowed).toBe(false);
    expect(getSwitchPinConstraints(13, { boardType: '30pin' }).allowed).toBe(true);
    expect(getSwitchPinConstraints(13, { boardType: '38pin' }).allowed).toBe(false);
    expect(getSwitchPinConstraints(13).allowed).toBe(false);
    expect(getSwitchPinConstraints(32, { boardType: '38pin' }).allowed).toBe(true);
    expect(getSwitchPinConstraints(33, { boardType: '38pin' }).allowed).toBe(true);
    expect(getSwitchPinConstraints(14, { boardType: '38pin' }).allowed).toBe(true);
    expect(getSwitchPinConstraints(16, { boardType: '38pin' }).allowed).toBe(true);
    expect(
      validateSwitchInput(
        { docId: 'SW16', switchId: 16, pin: 32, pullup: 'INPUT_PULLUP', shelf: 1, rack: 1, slot: 1 },
        { boardType: '38pin' }
      ).ok
    ).toBe(true);
    expect(
      validateSwitchInput(
        { docId: 'SW17', switchId: 17, pin: 32, pullup: 'INPUT_PULLUP', shelf: 1, rack: 1, slot: 1 },
        { boardType: '38pin' }
      ).ok
    ).toBe(false);

    // Duplicate active GPIO pin and duplicate active bookUID guards
    const existingSwitches = [
      { id: 'SW1', pin: 32, bookUID: '53129DCD530001', active: true },
      { id: 'SW2', pin: 33, bookUID: '53DD90CD530001', active: false },
    ];
    expect(validateNoDuplicateSwitchPin(32, true, existingSwitches, 'SW3').valid).toBe(false);
    expect(validateNoDuplicateSwitchPin(32, true, existingSwitches, 'SW1').valid).toBe(true);
    expect(validateNoDuplicateSwitchPin(33, true, existingSwitches, 'SW3').valid).toBe(true);
    expect(validateNoDuplicateSwitchPin(32, false, existingSwitches, 'SW3').valid).toBe(true);
    expect(
      validateNoDuplicateSwitchBookUid('53129dcd530001', true, existingSwitches, 'SW3').valid
    ).toBe(false);
    expect(
      validateSwitchInput(
        { docId: 'SW3', switchId: 3, pin: 32, pullup: 'INPUT_PULLUP', shelf: 1, rack: 1, slot: 1 },
        { boardType: '38pin', existingSwitches }
      ).ok
    ).toBe(false);
    expect(
      validateSwitchInput(
        {
          docId: 'SW3',
          switchId: 3,
          pin: 14,
          pullup: 'INPUT_PULLUP',
          shelf: 1,
          rack: 1,
          slot: 1,
          bookUID: '53129DCD530001',
        },
        { boardType: '38pin', existingSwitches }
      ).ok
    ).toBe(false);
  });

  it('supports BOOK_WRONG_SHELF & WRONG_SHELF_PLACED and aggregates wrongShelfCount telemetry', () => {
    expect(LIBRARY_EVENT_TYPES).toContain('BOOK_WRONG_SHELF');
    expect(RETURN_STATUS_TYPES).toContain('WRONG_SHELF_PLACED');
    expect(COLLECTION_META[COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL].description).toContain(
      'BOOK_WRONG_SHELF'
    );

    const wrongLog = normalizeDocument(
      COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL,
      '2026-12-27_014500',
      {
        eventType: 'BOOK_WRONG_SHELF',
        returnStatus: 'WRONG_SHELF_PLACED',
        bookTitle: 'Geronimo Stilton',
        bookUID: '53129DCD530001',
        studentName: 'M.A. Pavan',
        studentUID: '8DC0FA6B',
        shelf: 1,
        rack: 1,
        switchInfo: 'SW#2 (GPIO33 S2R1#1) -> WRONG SLOT',
        timestamp: '2026-12-27 01:45:00',
      }
    );
    expect(wrongLog.category).toBe('unsuccessful');
    expect(wrongLog.eventType).toBe('BOOK_WRONG_SHELF');
    expect(wrongLog.returnStatus).toBe('WRONG_SHELF_PLACED');

    const timeoutLog = normalizeDocument(
      COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL,
      '2026-12-27_014000',
      {
        eventType: 'BOOK_NOT_RETURNED',
        returnStatus: 'NOT_RETURNED_TIMEOUT',
        timestamp: '2026-12-27 01:40:00',
      }
    );

    // Unresolved wrong-shelf alert stays active & counts only BOOK_WRONG_SHELF
    const activeResult = computeWrongShelfTelemetry([], [wrongLog, timeoutLog], {
      nowMs: new Date(2026, 11, 27, 1, 45, 30).getTime(),
    });
    expect(activeResult.wrongShelfCount).toBe(1);
    expect(activeResult.latestWrongShelfAlert?.id).toBe('2026-12-27_014500');
    expect(activeResult.latestWrongShelfAlert?.isRecent).toBe(true);

    // Newer BOOK_RETURNED for a different book & student does NOT clear alert
    const unrelatedReturn = normalizeDocument(
      COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL,
      '2026-12-27_014600',
      {
        eventType: 'BOOK_RETURNED',
        bookUID: '53DE90CD530001',
        studentUID: 'C94B8554',
        timestamp: '2026-12-27 01:46:00',
      }
    );
    expect(
      computeWrongShelfTelemetry([unrelatedReturn], [wrongLog, timeoutLog]).latestWrongShelfAlert
        ?.id
    ).toBe('2026-12-27_014500');

    // Newer BOOK_RETURNED for the same book clears the active banner while preserving count
    const fixedReturn = normalizeDocument(
      COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL,
      '2026-12-27_014630',
      {
        eventType: 'BOOK_RETURNED',
        bookUID: '53129DCD530001',
        studentUID: '8DC0FA6B',
        statusNote: 'Corrected from wrong SW#2',
        timestamp: '2026-12-27 01:46:30',
      }
    );
    const clearedResult = computeWrongShelfTelemetry([fixedReturn], [wrongLog, timeoutLog]);
    expect(clearedResult.wrongShelfCount).toBe(1);
    expect(clearedResult.latestWrongShelfAlert).toBeNull();
  });
});

describe('tableEngine (sorting, filtering, pagination, exports)', () => {
  const sampleBooks = [
    { id: '53129DCD530001', name: 'book10', rack: 1, shelf: 2, active: true },
    { id: '53DD90CD530001', name: 'book2', rack: 1, shelf: 1, active: false },
    { id: '53DE90CD530001', name: 'Algorithms', rack: 2, shelf: 1, active: true },
  ];

  it('cycles sort rules ASC -> DESC -> NONE and supports multi-column sorting', () => {
    let rules = toggleSortRule([], 'name');
    expect(rules).toEqual([{ key: 'name', direction: 'asc' }]);
    rules = toggleSortRule(rules, 'name');
    expect(rules).toEqual([{ key: 'name', direction: 'desc' }]);
    rules = toggleSortRule(rules, 'name');
    expect(rules).toEqual([]);

    const multi = toggleSortRule([{ key: 'rack', direction: 'asc' }], 'shelf', true);
    expect(multi).toEqual([
      { key: 'rack', direction: 'asc' },
      { key: 'shelf', direction: 'asc' },
    ]);
  });

  it('filters, searches, sorts naturally, and paginates rows', () => {
    const result = processTableRows(sampleBooks, {
      collectionName: COLLECTION_NAMES.BOOKS,
      filters: { active: 'true', rack: '1' },
      sortRules: [{ key: 'name', direction: 'asc' }],
      page: 1,
      pageSize: 10,
    });

    expect(result.filteredCount).toBe(1);
    expect(result.pageRows[0].id).toBe('53129DCD530001');
    expect(result.facetOptions.racks).toEqual([1, 2]);
    expect(result.facetOptions.shelves).toEqual([1, 2]);

    const sortedNatural = processTableRows(sampleBooks, {
      collectionName: COLLECTION_NAMES.BOOKS,
      sortRules: [{ key: 'name', direction: 'asc' }],
      page: 1,
      pageSize: 2,
    });
    expect(sortedNatural.sortedRows.map((r) => r.name)).toEqual([
      'Algorithms',
      'book2',
      'book10',
    ]);
    expect(sortedNatural.pageRows.length).toBe(2);
    expect(sortedNatural.pageCount).toBe(2);
  });

  it('filters split library_logs by category, eventType, and returnStatus facets', () => {
    const logs = [
      {
        id: '2026-11-10_100908',
        category: 'successful',
        eventType: 'BOOK_RETURNED',
        returnStatus: 'RETURNED_SWITCH_ACTIVE',
        switchInfo: 'SW#1 (GPIO32 S1R1#1) -> PRESENT',
        rack: 1,
        shelf: 1,
      },
      {
        id: '2026-11-10_101500',
        category: 'unsuccessful',
        eventType: 'BOOK_NOT_RETURNED',
        returnStatus: 'NOT_RETURNED_TIMEOUT',
        switchInfo: 'SW#1 (GPIO32 S1R1#1) -> EMPTY (18s Timeout)',
        rack: 1,
        shelf: 1,
      },
      {
        id: '2026-11-10_102000',
        category: 'unsuccessful',
        eventType: 'BOOK_WRONG_SHELF',
        returnStatus: 'WRONG_SHELF_PLACED',
        switchInfo: 'SW#2 (GPIO33 S2R1#1) -> WRONG SLOT',
        rack: 1,
        shelf: 1,
      },
    ];

    const filtered = processTableRows(logs, {
      collectionName: COLLECTION_NAMES.LIBRARY_LOGS,
      filters: { category: 'unsuccessful', returnStatus: 'NOT_RETURNED_TIMEOUT' },
      page: 1,
      pageSize: 10,
    });

    expect(filtered.filteredCount).toBe(1);
    expect(filtered.pageRows[0].id).toBe('2026-11-10_101500');
    expect(filtered.facetOptions.categories).toEqual(['successful', 'unsuccessful']);
    expect(filtered.facetOptions.returnStatuses).toEqual([
      'NOT_RETURNED_TIMEOUT',
      'RETURNED_SWITCH_ACTIVE',
      'WRONG_SHELF_PLACED',
    ]);

    const wrongFiltered = processTableRows(logs, {
      collectionName: COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL,
      filters: { eventType: 'BOOK_WRONG_SHELF', returnStatus: 'WRONG_SHELF_PLACED' },
      page: 1,
      pageSize: 10,
    });
    expect(wrongFiltered.filteredCount).toBe(1);
    expect(wrongFiltered.pageRows[0].id).toBe('2026-11-10_102000');

    const switchRows = [
      { id: 'SW1', switchId: 1, pin: 13, pullup: 'INPUT_PULLUP', shelf: 1, rack: 1, slot: 1, active: true },
      { id: 'SW9', switchId: 9, pin: 34, pullup: 'INPUT', shelf: 2, rack: 2, slot: 1, active: true },
    ];
    const filteredSwitches = processTableRows(switchRows, {
      collectionName: COLLECTION_NAMES.SWITCHES_CONNECTION,
      filters: { pullup: 'INPUT' },
    });
    expect(filteredSwitches.filteredCount).toBe(1);
    expect(filteredSwitches.pageRows[0].id).toBe('SW9');
    expect(filteredSwitches.facetOptions.pullups).toEqual(['INPUT', 'INPUT_PULLUP']);
  });

  it('exports RFC-4180 CSV and JSON cleanly', () => {
    const csv = buildCsvContent(
      [{ id: 'ABC', name: 'Hello, "World"', rack: 1 }],
      [
        { key: 'id', label: 'UID' },
        { key: 'name', label: 'Title' },
        { key: 'rack', label: 'Rack' },
      ]
    );
    expect(csv).toBe('UID,Title,Rack\nABC,"Hello, ""World""",1');

    const json = buildJsonContent([{ id: 'ABC' }], false);
    expect(json).toBe('[{"id":"ABC"}]');
  });
});

describe('themes (2 modes x 12 color themes)', () => {
  it('provides exactly 12 unique Dark themes and 12 unique Light themes', () => {
    expect(DARK_THEMES).toHaveLength(12);
    expect(LIGHT_THEMES).toHaveLength(12);
    expect(new Set(DARK_THEMES.map((t) => t.id)).size).toBe(12);
    expect(new Set(LIGHT_THEMES.map((t) => t.id)).size).toBe(12);
    expect(getThemesForMode(THEME_MODES.DARK)).toHaveLength(12);
    expect(getThemesForMode(THEME_MODES.LIGHT)).toHaveLength(12);
    expect(getThemeById(THEME_MODES.LIGHT, 'mint-breeze').name).toBe('Mint Breeze');
    expect(getThemeById(THEME_MODES.DARK, 'nonexistent').id).toBe(DARK_THEMES[0].id);
    expect(getThemeById(THEME_MODES.DARK, 'cyber-cyan').onAccent).toBe('#031015');
    expect(getThemeById(THEME_MODES.DARK, 'violet-nebula').onAccent).toBe('#ffffff');
    expect(getThemeById(THEME_MODES.LIGHT, 'daylight-sky').onAccent).toBe('#ffffff');
  });
});

describe('liquidGlass (Snell SDF refraction & engine detection)', () => {
  it('computes bounded highlight coordinates from pointer and scroll', () => {
    const start = computeLightOptics({ pointerX: 0, pointerY: 0, scrollProgress: 0 });
    const shifted = computeLightOptics({ pointerX: 1, pointerY: 1, scrollProgress: 1 });
    expect(shifted.spotXPercent).toBeGreaterThan(start.spotXPercent);
    expect(shifted.spotYPercent).toBeGreaterThan(start.spotYPercent);
    expect(shifted.causticShiftPx).toBeGreaterThan(start.causticShiftPx);
  });

  it('produces an exact SDF squircle Snell displacement field with neutral center (128,128)', () => {
    expect(roundedRectSdf(0, 0, 50, 25, 10)).toBeLessThan(0);
    expect(roundedRectSdf(60, 0, 50, 25, 10)).toBeGreaterThan(0);
    expect(convexSquircleHeight(0)).toBe(0);
    expect(convexSquircleHeight(1)).toBe(1);

    const field = computeSnellDisplacementField({
      width: 80,
      height: 40,
      radius: 10,
      bezel: 10,
      thickness: 14,
      ior: 1.5,
    });
    expect(field.data.length).toBe(80 * 40 * 4);
    expect(field.scale).toBeGreaterThan(0);
    expect(field.scale).toBeLessThanOrEqual(22);

    // Center pixel must remain strictly neutral (zero distortion)
    const center = (20 * 80 + 40) * 4;
    expect(field.data[center]).toBe(128);
    expect(field.data[center + 1]).toBe(128);
    expect(field.data[center + 3]).toBe(255);

    // Left bezel pixel must displace inward (R > 128) and right bezel outward (R < 128)
    const leftEdge = (20 * 80 + 2) * 4;
    const rightEdge = (20 * 80 + 77) * 4;
    expect(field.data[leftEdge]).toBeGreaterThan(128);
    expect(field.data[rightEdge]).toBeLessThan(128);
  });

  it('selects gecko-optical on Firefox so backdrop-filter blur never drops', () => {
    expect(
      detectRefractionEngine({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:136.0) Gecko/20100101 Firefox/136.0' })
    ).toBe('gecko-optical');
    expect(
      detectRefractionEngine({ userAgent: 'Mozilla/5.0 Chrome/134.0.0.0 Safari/537.36' })
    ).toBe('blink');
  });
});

describe('friendlyLabels (plain-English public labels)', () => {
  it('maps firmware event codes, statuses, and coordinates cleanly for visitors', () => {
    expect(getFriendlyEventInfo('BOOK_WRONG_SHELF')).toEqual({
      label: 'Wrong Spot',
      tone: 'alert',
    });
    expect(getFriendlyEventInfo('BOOK_RETURNED')).toEqual({
      label: 'Returned',
      tone: 'positive',
    });
    expect(getFriendlyEventInfo('BOOK_NOT_RETURNED')).toEqual({
      label: 'Not Placed Back',
      tone: 'warning',
    });
    expect(formatFriendlyReturnStatus('WRONG_SHELF_PLACED')).toBe('Placed in the wrong spot');
    expect(formatLocationSummary(2, 1, 3)).toBe('Shelf 2 (Right) • Rack 1 (Bottom) • Spot 3');
  });
});
