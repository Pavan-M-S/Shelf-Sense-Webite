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
  HARDCODED_SWITCH_MAP,
  HEX_UID_REGEX,
  LIBRARY_EVENT_TYPES,
  MAX_LIMIT_SWITCHES,
  NVS_MAX_UID_LENGTH,
  RETURN_STATUS_TYPES,
  SWITCH_CLI_COMMANDS,
  SWITCH_DOC_ID_REGEX,
  computeHeapDelta,
  computeSwitchMappings,
  computeWrongShelfTelemetry,
  formatHeapDelta,
  getHardcodedSwitchForBookId,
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
  formatShelfLabel,
  getFriendlyEventInfo,
} from '../src/core/friendlyLabels.js';
import {
  DEFAULT_ADMIN_PERF_CONFIG,
  PERF_MODES,
  PERF_TIERS,
  detectRecommendedPerfTier,
  mixHexColors,
  parseDeviceInfo,
  resolvePerformanceSettings,
  sanitizeAdminPerfConfig,
} from '../src/core/devicePerformance.js';
import {
  LCD_COLUMNS,
  LCD_REFERENCE_ENTRIES,
  LCD_SCREENS,
  formatPlacementPromptScreen,
  formatStudentGreetingLine,
  getLcdScreenForEvent,
  getLcdScreenForStage,
  padLcd16,
} from '../src/core/lcdMessages.js';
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

  it('normalizes all 4 Firestore collections with exact fields including book-id aliases', () => {
    const book = normalizeDocument(COLLECTION_NAMES.BOOKS, '53129DCD530001', {
      active: true,
      name: 'Geronimo Stilton',
      rack: 1,
      shelf: 1,
    });
    expect(book).toEqual({
      id: '53129DCD530001',
      active: true,
      name: 'Geronimo Stilton',
      rack: 1,
      shelf: 1,
      slot: null,
      bookId: null,
    });

    const pinnedBook = normalizeDocument(COLLECTION_NAMES.BOOKS, '53DF90CD530001', {
      active: true,
      title: 'Physics Reference',
      shelf: 1,
      rack: 1,
      slot: 2,
      'book-id': 2,
    });
    expect(pinnedBook).toEqual({
      id: '53DF90CD530001',
      active: true,
      name: 'Physics Reference',
      shelf: 1,
      rack: 1,
      slot: 2,
      bookId: 2,
    });

    // Aliases bookId and book_id normalize identically; serialize strictly as 'book-id'
    expect(
      normalizeDocument(COLLECTION_NAMES.BOOKS, 'AAAA1111', {
        active: true,
        name: 'Alias Camel',
        shelf: 1,
        rack: 2,
        bookId: 4,
      }).bookId
    ).toBe(4);
    expect(
      normalizeDocument(COLLECTION_NAMES.BOOKS, 'AAAA2222', {
        active: true,
        name: 'Alias Snake',
        shelf: 1,
        rack: 2,
        book_id: 5,
      }).bookId
    ).toBe(5);
    const serializedBook = toFirestoreSerializableDoc(COLLECTION_NAMES.BOOKS, pinnedBook);
    expect(serializedBook['book-id']).toBe(2);
    expect(serializedBook.bookId).toBeUndefined();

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

  it('validates CRUD payloads strictly including book-id duplicate and mismatch guards', () => {
    const validBook = validateBookInput({
      uid: '53dd90cd530001',
      name: '  Clean Architecture  ',
      rack: 1,
      shelf: '',
      bookId: 1,
      slot: '',
      active: true,
    });
    expect(validBook.ok).toBe(true);
    expect(validBook.hasSlot).toBe(false);
    expect(validBook.hasBookId).toBe(true);
    expect(validBook.id).toBe('53DD90CD530001');
    expect(validBook.warnings).toEqual({});
    expect(validBook.payload).toEqual({
      active: true,
      name: 'Clean Architecture',
      rack: 1,
      shelf: 1,
      'book-id': 1,
    });

    const pinnedValidBook = validateBookInput({
      uid: '53DF90CD530001',
      name: 'Embedded C',
      shelf: 1,
      rack: 2,
      bookId: 0, // 0 = unmapped
      slot: 3,
      active: true,
    });
    expect(pinnedValidBook.ok).toBe(true);
    expect(pinnedValidBook.hasSlot).toBe(true);
    expect(pinnedValidBook.hasBookId).toBe(false);
    expect(pinnedValidBook.payload.slot).toBe(3);
    expect(pinnedValidBook.payload['book-id']).toBeUndefined();

    // Duplicate active book-id rejected
    const existingBooks = [
      { id: '53129DCD530001', name: 'Existing Book', bookId: 4, active: true, shelf: 1, rack: 2 },
      { id: '53129DCD530002', name: 'Inactive Book', bookId: 5, active: false, shelf: 1, rack: 2 },
    ];
    const dupCheck = validateBookInput(
      { uid: '53DE90CD530001', name: 'Hijack Attempt', shelf: 1, rack: 2, bookId: 4, active: true },
      { existingBooks }
    );
    expect(dupCheck.ok).toBe(false);
    expect(dupCheck.errors.bookId).toContain('already assigned');

    // Editing same doc or reusing inactive book-id is allowed
    expect(
      validateBookInput(
        { name: 'Existing Book', shelf: 1, rack: 2, bookId: 4, active: true },
        { requireUid: false, existingBooks, currentDocId: '53129DCD530001' }
      ).ok
    ).toBe(true);
    expect(
      validateBookInput(
        { uid: '53DE90CD530003', name: 'Reused Inactive ID', shelf: 1, rack: 2, bookId: 5, active: true },
        { existingBooks }
      ).ok
    ).toBe(true);

    // Shelf/rack mismatch for book-id 1..6 emits non-blocking warning
    const mismatchCheck = validateBookInput({
      uid: '53DE90CD530004',
      name: 'Wrong Rack Doc',
      shelf: 1,
      rack: 1,
      bookId: 4, // SW4 is physically at S1 R2 (Top)
      active: true,
    });
    expect(mismatchCheck.ok).toBe(true);
    expect(mismatchCheck.warnings.location).toContain('SW4');

    const invalidBook = validateBookInput({
      uid: 'bad!',
      name: '',
      rack: 0,
      shelf: -1,
      bookId: 300,
      slot: 7,
    });
    expect(invalidBook.ok).toBe(false);
    expect(invalidBook.errors.uid).toBeTruthy();
    expect(invalidBook.errors.name).toBeTruthy();
    expect(invalidBook.errors.rack).toBeTruthy();
    expect(invalidBook.errors.shelf).toBeTruthy();
    expect(invalidBook.errors.bookId).toBeTruthy();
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

  it('defines exact Option B HARDCODED_SWITCH_MAP (SW1–SW6) and computes binding states', () => {
    expect(MAX_LIMIT_SWITCHES).toBe(6);
    expect(SWITCH_DOC_ID_REGEX.test('SW1')).toBe(true);
    expect(SWITCH_DOC_ID_REGEX.test('SW6')).toBe(true);
    expect(SWITCH_DOC_ID_REGEX.test('SW0')).toBe(false);
    expect(SWITCH_DOC_ID_REGEX.test('SW' + '7')).toBe(false);

    expect(HARDCODED_SWITCH_MAP).toEqual([
      { switchId: 1, docId: 'SW1', pin: 32, pullup: 'INPUT_PULLUP', shelf: 1, rack: 1, slot: 1, bookId: 1, ledRange: '1-3' },
      { switchId: 2, docId: 'SW2', pin: 33, pullup: 'INPUT_PULLUP', shelf: 1, rack: 1, slot: 2, bookId: 2, ledRange: '6-8' },
      { switchId: 3, docId: 'SW3', pin: 14, pullup: 'INPUT_PULLUP', shelf: 1, rack: 1, slot: 3, bookId: 3, ledRange: '11-13' },
      { switchId: 4, docId: 'SW4', pin: 16, pullup: 'INPUT_PULLUP', shelf: 1, rack: 2, slot: 1, bookId: 4, ledRange: '16-18' },
      { switchId: 5, docId: 'SW5', pin: 17, pullup: 'INPUT_PULLUP', shelf: 1, rack: 2, slot: 2, bookId: 5, ledRange: '21-23' },
      { switchId: 6, docId: 'SW6', pin: 15, pullup: 'INPUT_PULLUP', shelf: 1, rack: 2, slot: 3, bookId: 6, ledRange: '26-28' },
    ]);

    expect(getHardcodedSwitchForBookId(1)?.docId).toBe('SW1');
    expect(getHardcodedSwitchForBookId(6)?.pin).toBe(15);
    expect(getHardcodedSwitchForBookId(7)).toBeNull();
    expect(getHardcodedSwitchForBookId(0)).toBeNull();

    // Removed switch CLI commands must not appear in SWITCH_CLI_COMMANDS
    expect(SWITCH_CLI_COMMANDS).toEqual(['testswitches', 'nvs update', 'time now']);
    for (const removed of ['rom' + 'sw', 'upt' + 'sw', 'clr' + 'sw', 'clrupt' + 'sw']) {
      expect(SWITCH_CLI_COMMANDS).not.toContain(removed);
    }

    // GPIO safety constraints reflect firmware 1910963 (no input-only 34/35/36/39, LED strip on 13, strapping note on 15)
    expect(getSwitchPinConstraints(5).allowed).toBe(false);
    expect(getSwitchPinConstraints(13).allowed).toBe(false);
    expect(getSwitchPinConstraints(34).allowed).toBe(false);
    expect(getSwitchPinConstraints(12).requiredPullup).toBe('INPUT_PULLUP');
    expect(getSwitchPinConstraints(15).allowed).toBe(true);
    expect(getSwitchPinConstraints(15).reason).toContain('strapping');
    for (const pin of [32, 33, 14, 16, 17, 15]) {
      expect(getSwitchPinConstraints(pin).allowed).toBe(true);
    }

    // Missing legacy switch pin never defaults to GPIO 13
    const missingPinSwitch = normalizeDocument(COLLECTION_NAMES.SWITCHES_CONNECTION, 'SW3', {
      id: 3,
      shelf: 1,
      rack: 2,
      slot: 1,
    });
    expect(missingPinSwitch.pin).toBeNull();
    expect(toFirestoreSerializableDoc(COLLECTION_NAMES.SWITCHES_CONNECTION, missingPinSwitch)).toMatchObject({
      _docId: 'SW3',
      id: 3,
    });

    // Legacy validator enforces shelf = 1, valid GPIOs, and duplicate guards
    const existingSwitches = [
      { id: 'SW1', pin: 32, bookUID: '53129DCD530001', active: true },
      { id: 'SW2', pin: 33, bookUID: '53DD90CD530001', active: false },
    ];
    expect(validateNoDuplicateSwitchPin(32, true, existingSwitches, 'SW3').valid).toBe(false);
    expect(validateNoDuplicateSwitchPin(32, true, existingSwitches, 'SW1').valid).toBe(true);
    expect(
      validateNoDuplicateSwitchBookUid('53129dcd530001', true, existingSwitches, 'SW3').valid
    ).toBe(false);
    expect(
      validateSwitchInput({
        docId: 'SW6',
        switchId: 6,
        pin: 15,
        pullup: 'INPUT_PULLUP',
        shelf: 1,
        rack: 2,
        slot: 3,
      }).ok
    ).toBe(true);
    expect(
      validateSwitchInput({
        docId: 'SW' + '7',
        switchId: 7,
        pin: 32,
        pullup: 'INPUT_PULLUP',
        shelf: 1,
        rack: 1,
        slot: 1,
      }).ok
    ).toBe(false);

    // computeSwitchMappings covers BOUND, DUPLICATE, INACTIVE, UNASSIGNED, and shelfRackMismatch
    const mappings = computeSwitchMappings([
      { id: 'B1', name: 'Bound OK', bookId: 1, active: true, shelf: 1, rack: 1 },
      { id: 'B2', name: 'Mismatch', bookId: 2, active: true, shelf: 1, rack: 2 },
      { id: 'B3A', name: 'Dup A', bookId: 3, active: true, shelf: 1, rack: 1 },
      { id: 'B3B', name: 'Dup B', bookId: 3, active: true, shelf: 1, rack: 1 },
      { id: 'B4', name: 'Paused', bookId: 4, active: false, shelf: 1, rack: 2 },
      { id: 'B9', name: 'Extra', bookId: 9, active: true, shelf: 1, rack: 2 },
    ]);
    expect(mappings[0]).toMatchObject({ docId: 'SW1', status: 'BOUND', shelfRackMismatch: false });
    expect(mappings[1]).toMatchObject({ docId: 'SW2', status: 'BOUND', shelfRackMismatch: true });
    expect(mappings[2]).toMatchObject({ docId: 'SW3', status: 'DUPLICATE' });
    expect(mappings[2].activeMatches).toHaveLength(2);
    expect(mappings[3]).toMatchObject({ docId: 'SW4', status: 'INACTIVE' });
    expect(mappings[4]).toMatchObject({ docId: 'SW5', status: 'UNASSIGNED' });
    expect(mappings[5]).toMatchObject({ docId: 'SW6', status: 'UNASSIGNED' });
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
    expect(formatLocationSummary(1, 2, 3)).toBe('Shelf 1 • Rack 2 (Top) • Spot 3');
    expect(formatShelfLabel(2)).toBe(`Shelf ${2}`);
  });
});

describe('lcdMessages (exact 16×2 LCD output from ESP32 main.cpp)', () => {
  it('pads and truncates rows strictly to 16 HD44780 columns', () => {
    expect(LCD_COLUMNS).toBe(16);
    expect(padLcd16('Hello')).toBe('Hello           ');
    expect(padLcd16('ABCDEFGHIJKLMNOPQRSTUVWXYZ')).toBe('ABCDEFGHIJKLMNOP');
    expect(padLcd16('  Wrong Spot!   ').length).toBe(16);
    for (const entry of LCD_REFERENCE_ENTRIES) {
      expect(entry.line1.length).toBe(16);
      expect(entry.line2.length).toBe(16);
    }
  });

  it('matches main.cpp verbatim strings for stages 1–4 and greeting truncation', () => {
    expect(getLcdScreenForStage('1')).toMatchObject({
      line1: 'Please Tap Your ',
      line2: 'Student ID Card ',
    });
    expect(formatStudentGreetingLine('')).toBe('Student Ready   ');
    expect(formatStudentGreetingLine('atkisha bayena')).toBe('Hi atkisha bayen');
    expect(getLcdScreenForStage('2', { studentName: 'S.Abdul Rehan' })).toMatchObject({
      line1: 'Hi S.Abdul Rehan',
      line2: 'Tap Book Tag... ',
    });
    expect(
      formatPlacementPromptScreen({ shelf: 1, rack: 2, remSec: 18, phase: 'prompt' })
    ).toMatchObject({
      line1: 'Plz Put Book In ',
      line2: 'Given Place 18s ',
    });
    expect(
      formatPlacementPromptScreen({ shelf: 1, rack: 2, remSec: 9, phase: 'rack' })
    ).toMatchObject({
      line1: 'Shelf:1  Rack:2 ',
      line2: 'Put Book ( 9s)  ',
    });
    expect(getLcdScreenForStage('4')).toMatchObject({
      line1: 'Book Returned!  ',
      line2: '  Successful!   ',
      tone: 'success',
    });
  });

  it('maps every Firestore eventType to its exact main.cpp 16×2 LCD screen', () => {
    expect(getLcdScreenForEvent({ eventType: 'STUDENT_SCAN_SUCCESS', studentName: 'Pavan' })).toMatchObject({
      line1: 'Hi Pavan        ',
      line2: 'Tap Book Tag... ',
    });
    expect(getLcdScreenForEvent({ eventType: 'BOOK_RETURNED' })).toMatchObject(
      LCD_SCREENS.BOOK_RETURNED
    );
    expect(getLcdScreenForEvent({ eventType: 'BOOK_NOT_RETURNED' })).toMatchObject(
      LCD_SCREENS.BOOK_NOT_RETURNED
    );
    expect(getLcdScreenForEvent({ eventType: 'CARD_SUSPENDED' })).toMatchObject(
      LCD_SCREENS.CARD_SUSPENDED
    );
    expect(getLcdScreenForEvent({ eventType: 'BOOK_SUSPENDED' })).toMatchObject(
      LCD_SCREENS.BOOK_SUSPENDED
    );
    expect(getLcdScreenForEvent({ eventType: 'SESSION_TIMEOUT' })).toMatchObject(
      LCD_SCREENS.SESSION_EXPIRED
    );
    expect(getLcdScreenForEvent({ eventType: 'WRONG_TAG_ORDER', bookTitle: 'Physics' })).toMatchObject(
      LCD_SCREENS.WRONG_ORDER_STEP1
    );
    expect(getLcdScreenForEvent({ eventType: 'WRONG_TAG_ORDER', bookTitle: '' })).toMatchObject(
      LCD_SCREENS.WRONG_ORDER_STEP2
    );
    expect(getLcdScreenForEvent({ eventType: 'SECURITY_ALERT', bookUID: '' })).toMatchObject(
      LCD_SCREENS.SECURITY_STEP1
    );
    expect(getLcdScreenForEvent({ eventType: 'SECURITY_ALERT', bookUID: 'UNKNOWN' })).toMatchObject(
      LCD_SCREENS.SECURITY_STEP2
    );
    expect(
      getLcdScreenForEvent(
        {
          eventType: 'BOOK_WRONG_SHELF',
          shelf: 1,
          rack: 2,
          bookId: 4,
          switchInfo: 'SW#2 (GPIO33 S1R1#2) -> WRONG SLOT',
        },
        { page: 0 }
      )
    ).toMatchObject({
      line1: 'Book Placed In  ',
      line2: '  Wrong Spot!   ',
      tone: 'alert',
    });
    expect(
      getLcdScreenForEvent(
        {
          eventType: 'BOOK_WRONG_SHELF',
          shelf: 1,
          rack: 2,
          bookId: 4,
          switchInfo: 'SW#2 (GPIO33 S1R1#2) -> WRONG SLOT',
        },
        { page: 1 }
      )
    ).toMatchObject({
      line1: 'Move To S1 R2#1 ',
      line2: 'SW#2 Is Wrong!  ',
      tone: 'alert',
    });
  });
});

describe('devicePerformance (OS/browser/hardware adaptive tiers & hex mixing)', () => {
  it('mixes hex colors accurately without relying on CSS color-mix()', () => {
    expect(mixHexColors('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mixHexColors('#04080a', '#00f0ff', 1)).toBe('#04080a');
    expect(mixHexColors('#04080a', '#00f0ff', 0)).toBe('#00f0ff');
    expect(mixHexColors('#fff', '#000', 0.5)).toBe('#808080');
  });

  it('classifies old phones, older browsers, low RAM, and reduced-motion as lite', () => {
    const oldAndroid = parseDeviceInfo({
      navigator: {
        userAgent:
          'Mozilla/5.0 (Linux; Android 9; Redmi Note 6 Pro) AppleWebKit/537.36 Chrome/89.0.4389.105 Mobile Safari/537.36',
        deviceMemory: 3,
        hardwareConcurrency: 4,
      },
      viewportWidth: 360,
      coarsePointer: true,
      supportsColorMix: false,
      supportsBackdropFilter: true,
    });
    expect(oldAndroid.osName).toBe('Android');
    expect(oldAndroid.osVersion).toBe(9);
    expect(oldAndroid.browserName).toBe('Chrome');
    expect(oldAndroid.browserVersion).toBe(89);
    expect(detectRecommendedPerfTier(oldAndroid).tier).toBe(PERF_TIERS.LITE);

    const oldIos = parseDeviceInfo({
      navigator: {
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 15_6 like Mac OS X) AppleWebKit/605.1.15 Version/15.6 Mobile/15E148 Safari/604.1',
      },
      viewportWidth: 390,
      coarsePointer: true,
      supportsColorMix: false,
      supportsBackdropFilter: true,
    });
    expect(oldIos.osName).toBe('iOS');
    expect(oldIos.osVersion).toBe(15.6);
    expect(oldIos.browserName).toBe('Safari');
    expect(detectRecommendedPerfTier(oldIos).tier).toBe(PERF_TIERS.LITE);

    const oldFirefox = parseDeviceInfo({
      navigator: {
        userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:102.0) Gecko/20100101 Firefox/102.0',
      },
      viewportWidth: 1440,
      supportsColorMix: true,
      supportsBackdropFilter: true,
    });
    expect(detectRecommendedPerfTier(oldFirefox).tier).toBe(PERF_TIERS.LITE);

    const saveDataUser = parseDeviceInfo({
      navigator: {
        userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0.0.0 Safari/537.36',
        deviceMemory: 8,
        hardwareConcurrency: 8,
        connection: { saveData: true },
      },
      viewportWidth: 1440,
      supportsColorMix: true,
      supportsBackdropFilter: true,
    });
    expect(detectRecommendedPerfTier(saveDataUser).tier).toBe(PERF_TIERS.LITE);
  });

  it('classifies modern phones/tablets as balanced and desktops as full', () => {
    const modernPhone = parseDeviceInfo({
      navigator: {
        userAgent:
          'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36',
        deviceMemory: 8,
        hardwareConcurrency: 8,
      },
      viewportWidth: 412,
      coarsePointer: true,
      supportsColorMix: true,
      supportsBackdropFilter: true,
    });
    expect(detectRecommendedPerfTier(modernPhone).tier).toBe(PERF_TIERS.BALANCED);

    const desktopChrome = parseDeviceInfo({
      navigator: {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36',
        deviceMemory: 16,
        hardwareConcurrency: 12,
      },
      viewportWidth: 1440,
      coarsePointer: false,
      supportsColorMix: true,
      supportsBackdropFilter: true,
    });
    expect(desktopChrome.osLabel).toBe('Windows 10/11');
    expect(desktopChrome.browserLabel).toBe('Chrome 131');
    expect(detectRecommendedPerfTier(desktopChrome).tier).toBe(PERF_TIERS.FULL);
  });

  it('applies user overrides, admin defaults, and % sliders with safe clamping', () => {
    const clamped = sanitizeAdminPerfConfig({
      defaultMode: 'invalid',
      blurIntensity: 180,
      animationIntensity: -20,
      enableSnellRefraction: false,
    });
    expect(clamped).toMatchObject({
      defaultMode: PERF_MODES.AUTO,
      blurIntensity: 100,
      animationIntensity: 0,
      enableSnellRefraction: false,
    });

    const desktopBlink = parseDeviceInfo({
      navigator: {
        userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0.0.0 Safari/537.36',
        deviceMemory: 8,
        hardwareConcurrency: 8,
      },
      viewportWidth: 1440,
      supportsColorMix: true,
      supportsBackdropFilter: true,
    });

    // Admin sets 50% blur and 40% motion on Full tier
    const scaled = resolvePerformanceSettings({
      userMode: PERF_MODES.AUTO,
      adminConfig: {
        ...DEFAULT_ADMIN_PERF_CONFIG,
        blurIntensity: 50,
        animationIntensity: 40,
      },
      deviceInfo: desktopBlink,
    });
    expect(scaled.tier).toBe(PERF_TIERS.FULL);
    expect(scaled.effectiveBlurPercent).toBe(50);
    expect(scaled.effectiveAnimPercent).toBe(40);
    expect(scaled.cssVars['--perf-blur-card']).toBe('10px');
    expect(scaled.enableSnellRefraction).toBe(true);

    // User override Lite forces 0% blur & disables Snell/parallax/reveal
    const userLite = resolvePerformanceSettings({
      userMode: PERF_MODES.LITE,
      adminConfig: { ...DEFAULT_ADMIN_PERF_CONFIG, defaultMode: PERF_MODES.FULL },
      deviceInfo: desktopBlink,
    });
    expect(userLite.source).toBe('user');
    expect(userLite.tier).toBe(PERF_TIERS.LITE);
    expect(userLite.enableBackdropBlur).toBe(false);
    expect(userLite.enableSnellRefraction).toBe(false);
    expect(userLite.enableScrollParallax).toBe(false);
    expect(userLite.enableScrollReveal).toBe(false);
    expect(userLite.effectiveBlurPercent).toBe(0);
    expect(userLite.effectiveAnimPercent).toBe(0);
  });
});
