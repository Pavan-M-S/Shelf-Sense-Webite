/**
 * Exact Cloud Firestore schema definitions, normalization helpers, and strict CRUD
 * validators for all ShelfSense collections & `library_logs/records/*` subcollections.
 * Pure, DOM-free module compatible with Web React and React Native.
 */

export const COLLECTION_NAMES = {
  BOOKS: 'book_names',
  STUDENTS: 'student_names',
  SWITCHES_CONNECTION: 'switches_connection',
  LIBRARY_LOGS: 'library_logs/records/all',
  LIBRARY_LOGS_SUCCESSFUL: 'library_logs/records/successful',
  LIBRARY_LOGS_UNSUCCESSFUL: 'library_logs/records/unsuccessful',
  LIBRARY_LOGS_ANONYMOUS: 'library_logs/records/anonymous',
  COMMANDS_LOG: 'commands-log',
};

export const LIBRARY_LOG_SUBCOLLECTIONS = [
  COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL,
  COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL,
  COLLECTION_NAMES.LIBRARY_LOGS_ANONYMOUS,
];

export const HEX_UID_REGEX = /^[0-9A-F]{4,32}$/;
export const NVS_MAX_UID_LENGTH = 15;
export const STUDENT_NAME_MAX_LENGTH = 127;
export const LOG_DOC_ID_REGEX = /^\d{4}-\d{2}-\d{2}_\d{6}(_\d+)?$/;
export const MAX_LIMIT_SWITCHES = 6;
export const SWITCH_DOC_ID_REGEX = /^SW([1-6])$/;
export const WRONG_SHELF_ALERT_WINDOW_MS = 2 * 60 * 1000;

/**
 * Single source of truth mirroring ESP32 firmware `BOOK_SWITCH_MAP[]` (Option B @ 1910963).
 * Active hardware: 1 Shelf (shelf=1), 2 Racks (1=Bottom, 2=Top), 3 spots per rack = 6 slots,
 * 30 WS2812B LEDs (2 × 15-LED strips on GPIO 13), all internal INPUT_PULLUP (no external resistors).
 * Note: GPIO 15 (SW6) is a strapping pin; LOW at boot only silences the ROM boot log.
 */
export const HARDCODED_SWITCH_MAP = [
  { switchId: 1, docId: 'SW1', pin: 32, pullup: 'INPUT_PULLUP', shelf: 1, rack: 1, slot: 1, bookId: 1, ledRange: '1-3' },
  { switchId: 2, docId: 'SW2', pin: 33, pullup: 'INPUT_PULLUP', shelf: 1, rack: 1, slot: 2, bookId: 2, ledRange: '6-8' },
  { switchId: 3, docId: 'SW3', pin: 14, pullup: 'INPUT_PULLUP', shelf: 1, rack: 1, slot: 3, bookId: 3, ledRange: '11-13' },
  { switchId: 4, docId: 'SW4', pin: 16, pullup: 'INPUT_PULLUP', shelf: 1, rack: 2, slot: 1, bookId: 4, ledRange: '16-18' },
  { switchId: 5, docId: 'SW5', pin: 17, pullup: 'INPUT_PULLUP', shelf: 1, rack: 2, slot: 2, bookId: 5, ledRange: '21-23' },
  { switchId: 6, docId: 'SW6', pin: 15, pullup: 'INPUT_PULLUP', shelf: 1, rack: 2, slot: 3, bookId: 6, ledRange: '26-28' },
];

export const SWITCH_PULLUP_MODES = ['INPUT_PULLUP', 'INPUT'];
export const SWITCH_WIRING_DEFAULT = 'SERIES_AND_C_NO';
export const INPUT_ONLY_GPIOS = [34, 35, 36, 39];
export const BOOT_PULLUP_REQUIRED_GPIOS = [12];
export const DISALLOWED_RESERVED_GPIOS = [
  0, 1, 3, 6, 7, 8, 9, 10, 11, 20, 24, 28, 29, 30, 31, 37, 38,
];
export const DISALLOWED_PERIPHERAL_GPIOS = [4, 5, 18, 19, 21, 22, 23, 25, 26, 27];
export const DEFAULT_SWITCH_GPIOS_38PIN = [32, 33, 14, 16, 17, 15];
export const SWITCH_CLI_COMMANDS = [
  'testswitches',
  'nvs update',
  'time now',
];

export const LIBRARY_EVENT_TYPES = [
  'STUDENT_SCAN_SUCCESS',
  'BOOK_RETURNED',
  'BOOK_PROCESSED',
  'BOOK_WRONG_SHELF',
  'BOOK_NOT_RETURNED',
  'WRONG_TAG_ORDER',
  'SECURITY_ALERT',
  'CARD_SUSPENDED',
  'BOOK_SUSPENDED',
  'SESSION_TIMEOUT',
];

export const RETURN_STATUS_TYPES = [
  'RETURNED_SWITCH_ACTIVE',
  'WRONG_SHELF_PLACED',
  'NOT_RETURNED_TIMEOUT',
  'GUIDANCE_ONLY_NO_SWITCH',
  'WAITING_BOOK_SCAN',
  'ABANDONED_BEFORE_BOOK',
  'FAILED',
  'N/A',
];

export const COMMAND_EXECUTION_STATUSES = [
  'SUCCESS',
  'COMPLETED',
  'TRIGGERED',
  'UNKNOWN_COMMAND',
  'ERROR',
];

const LIBRARY_LOG_COLUMNS = [
  { key: 'timestamp', label: 'Timestamp', type: 'timestamp', sortable: true, defaultVisible: true },
  { key: 'category', label: 'Category', type: 'statusBadge', sortable: true, defaultVisible: true },
  { key: 'eventType', label: 'Event Type', type: 'badge', sortable: true, defaultVisible: true },
  { key: 'action', label: 'Action', type: 'string', sortable: true, defaultVisible: true },
  { key: 'studentName', label: 'Student', type: 'string', sortable: true, defaultVisible: true },
  { key: 'studentUID', label: 'Student UID', type: 'uid', sortable: true, defaultVisible: true },
  { key: 'studentScanStatus', label: 'Student Scan', type: 'statusBadge', sortable: true, defaultVisible: true },
  { key: 'bookTitle', label: 'Book Title', type: 'string', sortable: true, defaultVisible: true },
  { key: 'bookUID', label: 'Book UID', type: 'uid', sortable: true, defaultVisible: false },
  { key: 'bookScanStatus', label: 'Book Scan', type: 'statusBadge', sortable: true, defaultVisible: true },
  { key: 'shelf', label: 'Shelf', type: 'number', sortable: true, defaultVisible: true },
  { key: 'rack', label: 'Rack', type: 'number', sortable: true, defaultVisible: true },
  { key: 'returnStatus', label: 'Return Status', type: 'statusBadge', sortable: true, defaultVisible: true },
  { key: 'switchInfo', label: 'Limit Switch', type: 'string', sortable: true, defaultVisible: true },
  { key: 'loginTime', label: 'Login Time', type: 'timestamp', sortable: true, defaultVisible: false },
  { key: 'statusNote', label: 'Status Note', type: 'string', sortable: true, defaultVisible: true },
  { key: 'id', label: 'Doc ID', type: 'string', sortable: true, defaultVisible: false },
];

export const COLLECTION_META = {
  [COLLECTION_NAMES.BOOKS]: {
    id: COLLECTION_NAMES.BOOKS,
    label: 'Books',
    title: 'Books Catalogue',
    description:
      'Registered RFID-tagged books on shelf = 1, rack (1=Bot, 2=Top), and book-id (1–6 mapped to hardcoded firmware SW1–SW6). Synced on odd 15s cycles (30s).',
    idLabel: 'RFID Tag UID',
  },
  [COLLECTION_NAMES.STUDENTS]: {
    id: COLLECTION_NAMES.STUDENTS,
    label: 'Students',
    title: 'Authorized Patrons',
    description: 'MIFARE Classic 1K student RFID cards authorized for library access (synced every 15s + boot).',
    idLabel: 'Card UID',
  },
  [COLLECTION_NAMES.SWITCHES_CONNECTION]: {
    id: COLLECTION_NAMES.SWITCHES_CONNECTION,
    label: 'Firmware Switch Map',
    title: 'Firmware Switch Map (Hardcoded SW1–SW6)',
    description:
      'Read-only hardware map (Option B: book-id 1–6 → SW1–SW6, 30 LEDs = 2 × 15). Legacy Firestore switches_connection is superseded and no longer synced by ESP32.',
    idLabel: 'Switch ID',
  },
  [COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL]: {
    id: COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL,
    label: 'Successful Logs',
    title: 'Successful Scans & Returns',
    description: 'Verified student logins, limit-switch physical returns (BOOK_RETURNED), and guidance check-ins.',
    idLabel: 'Log Doc ID',
  },
  [COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL]: {
    id: COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL,
    label: 'Unsuccessful Logs',
    title: 'Wrong-Shelf Alerts & Timeouts',
    description:
      'Wrong-shelf placement alerts (BOOK_WRONG_SHELF — live buzzer & blinking red strip alarm until fixed) and 18s unreturned timeouts (BOOK_NOT_RETURNED).',
    idLabel: 'Log Doc ID',
  },
  [COLLECTION_NAMES.LIBRARY_LOGS_ANONYMOUS]: {
    id: COLLECTION_NAMES.LIBRARY_LOGS_ANONYMOUS,
    label: 'Anonymous & Alerts',
    title: 'Errors, Wrong Order & Alerts',
    description: 'Wrong tag scan order, unrecognized UIDs, suspended cards/books, and session timeouts.',
    idLabel: 'Log Doc ID',
  },
  [COLLECTION_NAMES.LIBRARY_LOGS]: {
    id: COLLECTION_NAMES.LIBRARY_LOGS,
    label: 'All Library Logs',
    title: 'Combined Library Activity Logs',
    description: 'Unified chronological feed across successful, unsuccessful, and anonymous subcollections.',
    idLabel: 'Log Doc ID',
  },
  [COLLECTION_NAMES.COMMANDS_LOG]: {
    id: COLLECTION_NAMES.COMMANDS_LOG,
    label: 'Commands Log',
    title: 'ESP32 Serial CLI Telemetry',
    description: 'Hardware Serial CLI execution traces, heap deltas, and NVS/RAM state diffs.',
    idLabel: 'Command Doc ID',
  },
};

export const COLLECTION_COLUMNS = {
  [COLLECTION_NAMES.BOOKS]: [
    { key: 'id', label: 'RFID UID', type: 'uid', sortable: true, defaultVisible: true },
    { key: 'bookId', label: 'book-id', type: 'number', sortable: true, defaultVisible: true },
    { key: 'switchMap', label: 'Switch', type: 'switchBadge', sortable: false, defaultVisible: true },
    { key: 'name', label: 'Book Title', type: 'string', sortable: true, defaultVisible: true },
    { key: 'shelf', label: 'Shelf', type: 'number', sortable: true, defaultVisible: true },
    { key: 'rack', label: 'Rack', type: 'number', sortable: true, defaultVisible: true },
    { key: 'slot', label: 'Slot (Legacy)', type: 'slot', sortable: true, defaultVisible: false },
    { key: 'active', label: 'Active', type: 'boolean', sortable: true, defaultVisible: true },
  ],
  [COLLECTION_NAMES.STUDENTS]: [
    { key: 'id', label: 'Card UID', type: 'uid', sortable: true, defaultVisible: true },
    { key: 'name', label: 'Student Name', type: 'string', sortable: true, defaultVisible: true },
    { key: 'active', label: 'Authorized', type: 'boolean', sortable: true, defaultVisible: true },
  ],
  [COLLECTION_NAMES.SWITCHES_CONNECTION]: [
    { key: 'id', label: 'Doc ID', type: 'uid', sortable: true, defaultVisible: true },
    { key: 'switchId', label: 'ID #', type: 'number', sortable: true, defaultVisible: true },
    { key: 'pin', label: 'GPIO Pin', type: 'number', sortable: true, defaultVisible: true },
    { key: 'pullup', label: 'Pull-Up', type: 'statusBadge', sortable: true, defaultVisible: true },
    { key: 'shelf', label: 'Shelf', type: 'number', sortable: true, defaultVisible: true },
    { key: 'rack', label: 'Rack', type: 'number', sortable: true, defaultVisible: true },
    { key: 'slot', label: 'Slot (1–3)', type: 'slot', sortable: true, defaultVisible: true },
    { key: 'bookUID', label: 'Book UID', type: 'uid', sortable: true, defaultVisible: true },
    { key: 'wiring', label: 'Wiring', type: 'code', sortable: true, defaultVisible: true },
    { key: 'active', label: 'Active', type: 'boolean', sortable: true, defaultVisible: true },
  ],
  [COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL]: LIBRARY_LOG_COLUMNS,
  [COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL]: LIBRARY_LOG_COLUMNS,
  [COLLECTION_NAMES.LIBRARY_LOGS_ANONYMOUS]: LIBRARY_LOG_COLUMNS,
  [COLLECTION_NAMES.LIBRARY_LOGS]: LIBRARY_LOG_COLUMNS,
  [COLLECTION_NAMES.COMMANDS_LOG]: [
    { key: 'timestamp', label: 'Timestamp', type: 'timestamp', sortable: true, defaultVisible: true },
    { key: 'docId', label: 'Doc ID', type: 'string', sortable: true, defaultVisible: false },
    { key: 'command', label: 'Command', type: 'code', sortable: true, defaultVisible: true },
    { key: 'executionStatus', label: 'Status', type: 'badge', sortable: true, defaultVisible: true },
    { key: 'systemMode', label: 'System Mode', type: 'string', sortable: true, defaultVisible: true },
    { key: 'freeHeapBefore', label: 'Heap Before', type: 'number', sortable: true, defaultVisible: false },
    { key: 'freeHeapAfter', label: 'Heap After', type: 'number', sortable: true, defaultVisible: true },
    { key: 'heapDelta', label: 'Heap Delta', type: 'delta', sortable: true, defaultVisible: true },
    { key: 'actionSummary', label: 'Action Summary', type: 'string', sortable: true, defaultVisible: true },
    { key: 'serialOutput', label: 'Serial Output', type: 'code', sortable: false, defaultVisible: false },
    { key: 'stateBefore', label: 'State Before', type: 'code', sortable: false, defaultVisible: false },
    { key: 'stateAfter', label: 'State After', type: 'code', sortable: false, defaultVisible: false },
  ],
};

function toFiniteInt(value, fallback = null) {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? Math.trunc(num) : fallback;
}

function toFiniteNumber(value, fallback = null) {
  if (value === null || value === undefined || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function inferLogCategoryFromPath(collectionName) {
  if (collectionName === COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL) return 'successful';
  if (collectionName === COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL) return 'unsuccessful';
  if (collectionName === COLLECTION_NAMES.LIBRARY_LOGS_ANONYMOUS) return 'anonymous';
  return '';
}

export function isLibraryLogCollection(collectionName) {
  return (
    collectionName === COLLECTION_NAMES.LIBRARY_LOGS ||
    LIBRARY_LOG_SUBCOLLECTIONS.includes(collectionName)
  );
}

/**
 * Returns the hardcoded firmware switch mapping (SW1–SW6) for a given `book-id` (1–6), or null.
 */
export function getHardcodedSwitchForBookId(bookId) {
  const num = Number(bookId);
  if (!Number.isInteger(num) || num < 1 || num > MAX_LIMIT_SWITCHES) return null;
  return HARDCODED_SWITCH_MAP.find((entry) => entry.bookId === num) || null;
}

/**
 * Joins `HARDCODED_SWITCH_MAP` (SW1–SW6) with live `book_names` records to derive switch
 * binding status, duplicate-ID conflicts, inactive warnings, and shelf/rack mismatch flags.
 */
export function computeSwitchMappings(books = []) {
  const list = Array.isArray(books) ? books : [];
  return HARDCODED_SWITCH_MAP.map((sw) => {
    const matches = list.filter((b) => b && Number(b.bookId) === sw.bookId);
    const activeMatches = matches.filter((b) => b.active === true);
    const inactiveMatches = matches.filter((b) => b.active !== true);

    let status = 'UNASSIGNED';
    if (activeMatches.length > 1) {
      status = 'DUPLICATE';
    } else if (activeMatches.length === 1) {
      status = 'BOUND';
    } else if (inactiveMatches.length > 0) {
      status = 'INACTIVE';
    }

    const boundBook =
      activeMatches.length === 1 ? activeMatches[0] : inactiveMatches[0] || null;
    const shelfRackMismatch =
      status === 'BOUND' &&
      boundBook !== null &&
      (Number(boundBook.shelf) !== sw.shelf || Number(boundBook.rack) !== sw.rack);

    return {
      ...sw,
      status,
      boundBook,
      matches,
      activeMatches,
      inactiveMatches,
      shelfRackMismatch,
    };
  });
}

/**
 * Evaluates ESP32 GPIO safety & pull-up requirements (active firmware uses 38-pin ESP32 with
 * internal INPUT_PULLUP on SW1–SW6: GPIOs 32, 33, 14, 16, 17, 15 and LED strip on GPIO 13).
 */
export function getSwitchPinConstraints(pin) {
  const pinNum = Number(pin);
  if (!Number.isInteger(pinNum) || pinNum < 0 || pinNum > 39) {
    return {
      allowed: false,
      reason: 'GPIO pin must be an integer between 0 and 39.',
      requiredPullup: null,
    };
  }

  if (DISALLOWED_RESERVED_GPIOS.includes(pinNum)) {
    return {
      allowed: false,
      reason: `GPIO ${pinNum} is reserved/unsafe on ESP32 (flash SPI, UART0, or non-existent pin).`,
      requiredPullup: null,
    };
  }

  if (DISALLOWED_PERIPHERAL_GPIOS.includes(pinNum)) {
    return {
      allowed: false,
      reason: `GPIO ${pinNum} is already used by ShelfSense peripherals (RC522/LCD/LEDs/Buzzer).`,
      requiredPullup: null,
    };
  }

  if (pinNum === 13) {
    return {
      allowed: false,
      reason: 'GPIO 13 is assigned to LED_STRIP_PIN (30-LED WS2812B strip: 2 × 15).',
      requiredPullup: null,
    };
  }

  if (INPUT_ONLY_GPIOS.includes(pinNum)) {
    return {
      allowed: false,
      reason: `GPIO ${pinNum} is input-only (no internal pull-up) and was removed in firmware 1910963. Active switches use GPIOs 32, 33, 14, 16, 17, 15 with INPUT_PULLUP.`,
      requiredPullup: null,
    };
  }

  if (BOOT_PULLUP_REQUIRED_GPIOS.includes(pinNum)) {
    return {
      allowed: true,
      reason: `GPIO ${pinNum} (MTDI strapping pin) must stay "INPUT_PULLUP" with no external pull-up resistor.`,
      requiredPullup: 'INPUT_PULLUP',
    };
  }

  if (pinNum === 15) {
    return {
      allowed: true,
      reason: 'GPIO 15 (SW6 strapping pin): LOW at boot only silences the ROM boot log and still boots normally.',
      requiredPullup: 'INPUT_PULLUP',
    };
  }

  return {
    allowed: true,
    reason: null,
    requiredPullup: null,
  };
}

/**
 * Checks that an active switch does not reuse a GPIO pin already assigned to another active switch
 * (mirrors the ESP32 firmware's 2-pass duplicate-pin guard).
 */
export function validateNoDuplicateSwitchPin(
  pin,
  active = true,
  existingSwitches = [],
  currentDocId = ''
) {
  if (!active) {
    return { valid: true, conflictDocId: null, error: null };
  }
  const rawPin = pin === null || pin === undefined ? '' : String(pin).trim();
  if (!rawPin) {
    return { valid: true, conflictDocId: null, error: null };
  }
  const pinNum = Number(rawPin);
  if (!Number.isInteger(pinNum)) {
    return { valid: true, conflictDocId: null, error: null };
  }

  const normalizedCurrentId = String(currentDocId ?? '').trim().toUpperCase();
  const list = Array.isArray(existingSwitches) ? existingSwitches : [];
  const conflict = list.find((sw) => {
    if (!sw || !sw.active) return false;
    const swId = String(sw.id ?? '').trim().toUpperCase();
    if (normalizedCurrentId && swId === normalizedCurrentId) return false;
    if (sw.pin === null || sw.pin === undefined || sw.pin === '') return false;
    return Number(sw.pin) === pinNum;
  });

  if (conflict) {
    return {
      valid: false,
      conflictDocId: conflict.id,
      error: `GPIO ${pinNum} is already assigned to active switch ${conflict.id}. Disable ${conflict.id} or choose a unique GPIO pin.`,
    };
  }
  return { valid: true, conflictDocId: null, error: null };
}

/**
 * Checks that an active switch does not pin a bookUID already pinned on another active switch.
 */
export function validateNoDuplicateSwitchBookUid(
  bookUID,
  active = true,
  existingSwitches = [],
  currentDocId = ''
) {
  if (!active) {
    return { valid: true, conflictDocId: null, error: null };
  }
  const normalizedBookUid = normalizeUid(bookUID);
  if (!normalizedBookUid) {
    return { valid: true, conflictDocId: null, error: null };
  }

  const normalizedCurrentId = String(currentDocId ?? '').trim().toUpperCase();
  const list = Array.isArray(existingSwitches) ? existingSwitches : [];
  const conflict = list.find((sw) => {
    if (!sw || !sw.active) return false;
    const swId = String(sw.id ?? '').trim().toUpperCase();
    if (normalizedCurrentId && swId === normalizedCurrentId) return false;
    return normalizeUid(sw.bookUID) === normalizedBookUid;
  });

  if (conflict) {
    return {
      valid: false,
      conflictDocId: conflict.id,
      error: `Book UID ${normalizedBookUid} is already pinned to active switch ${conflict.id}.`,
    };
  }
  return { valid: true, conflictDocId: null, error: null };
}

/**
 * Normalizes a raw RFID hex UID by trimming whitespace and uppercasing.
 */
export function normalizeUid(raw) {
  return String(raw ?? '')
    .trim()
    .replace(/[\s:-]+/g, '')
    .toUpperCase();
}

/**
 * Validates that an RFID tag/card UID is an uppercase hexadecimal string.
 * Enforces the ESP32 NVS Preferences 15-character key limit by default (`maxLength = 15`),
 * while `HEX_UID_REGEX` stays compatible with legacy 4–32 char docs when reading.
 */
export function validateHexUid(raw, { maxLength = NVS_MAX_UID_LENGTH } = {}) {
  const normalized = normalizeUid(raw);
  if (!normalized) {
    return { valid: false, value: '', error: 'RFID UID is required.' };
  }
  if (!HEX_UID_REGEX.test(normalized)) {
    return {
      valid: false,
      value: normalized,
      error: 'UID must be uppercase hexadecimal characters (0-9, A-F).',
    };
  }
  if (maxLength && normalized.length > maxLength) {
    return {
      valid: false,
      value: normalized,
      error: `UID must be 4–${maxLength} hex characters (ESP32 NVS Preferences key limit is ${NVS_MAX_UID_LENGTH} chars).`,
    };
  }
  return { valid: true, value: normalized, error: null };
}

/**
 * Parses a Firestore log timestamp (`YYYY-MM-DD HH:MM:SS`) or doc ID (`YYYY-MM-DD_HHMMSS[_N]`)
 * into a comparable sortable string and approximate local epoch ms.
 */
export function parseLogTimestamp(log) {
  const rawTs = String(log?.timestamp ?? '').trim();
  const rawId = String(log?.id ?? '').trim();

  const tsMatch = rawTs.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (tsMatch) {
    const [, y, m, d, hh, mm, ss] = tsMatch;
    const ms = new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hh),
      Number(mm),
      Number(ss)
    ).getTime();
    return { sortKey: `${y}-${m}-${d} ${hh}:${mm}:${ss}`, ms: Number.isFinite(ms) ? ms : null };
  }

  const idMatch = rawId.match(/^(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})(?:_(\d+))?/);
  if (idMatch) {
    const [, y, m, d, hh, mm, ss, suffix] = idMatch;
    const ms = new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hh),
      Number(mm),
      Number(ss)
    ).getTime();
    const paddedSuffix = suffix ? `_${String(suffix).padStart(4, '0')}` : '';
    return {
      sortKey: `${y}-${m}-${d} ${hh}:${mm}:${ss}${paddedSuffix}`,
      ms: Number.isFinite(ms) ? ms : null,
    };
  }

  return { sortKey: rawTs || rawId, ms: null };
}

/**
 * Aggregates live wrong-shelf alert telemetry from `successful` and `unsuccessful` log streams.
 * A `BOOK_WRONG_SHELF` alert stays active until a newer `BOOK_RETURNED` resolves the same
 * `bookUID` or `studentUID` (or flags `isRecent` when within `windowMs`).
 */
export function computeWrongShelfTelemetry(
  successfulLogs = [],
  unsuccessfulLogs = [],
  { nowMs = Date.now(), windowMs = WRONG_SHELF_ALERT_WINDOW_MS } = {}
) {
  const wrongLogs = (Array.isArray(unsuccessfulLogs) ? unsuccessfulLogs : []).filter(
    (log) => log?.eventType === 'BOOK_WRONG_SHELF'
  );
  const wrongShelfCount = wrongLogs.length;

  if (wrongShelfCount === 0) {
    return { wrongShelfCount: 0, latestWrongShelfAlert: null };
  }

  const returnedLogs = (Array.isArray(successfulLogs) ? successfulLogs : [])
    .filter((log) => log?.eventType === 'BOOK_RETURNED')
    .map((log) => ({
      log,
      bookUID: normalizeUid(log.bookUID),
      studentUID: normalizeUid(log.studentUID),
      parsed: parseLogTimestamp(log),
    }));

  const sortedWrong = wrongLogs
    .map((log) => ({
      log,
      bookUID: normalizeUid(log.bookUID),
      studentUID: normalizeUid(log.studentUID),
      parsed: parseLogTimestamp(log),
    }))
    .sort((a, b) => b.parsed.sortKey.localeCompare(a.parsed.sortKey));

  const latest = sortedWrong[0];
  const isResolvedByReturn = returnedLogs.some((ret) => {
    const matchesBook = Boolean(latest.bookUID && ret.bookUID && ret.bookUID === latest.bookUID);
    const matchesStudent = Boolean(
      latest.studentUID && ret.studentUID && ret.studentUID === latest.studentUID
    );
    if (!matchesBook && !matchesStudent) return false;
    return ret.parsed.sortKey >= latest.parsed.sortKey;
  });

  if (isResolvedByReturn) {
    return { wrongShelfCount, latestWrongShelfAlert: null };
  }

  const isRecent =
    latest.parsed.ms !== null &&
    nowMs - latest.parsed.ms <= windowMs &&
    latest.parsed.ms <= nowMs + 60_000;

  return {
    wrongShelfCount,
    latestWrongShelfAlert: {
      ...latest.log,
      isRecent,
    },
  };
}

/**
 * Masks an RFID card UID cleanly for public read-only patron displays.
 */
export function maskUid(uid) {
  const normalized = normalizeUid(uid);
  if (!normalized) return '—';
  if (normalized.length <= 4) return '••••';
  if (normalized.length <= 8) {
    return `${normalized.slice(0, 2)}••••${normalized.slice(-2)}`;
  }
  return `${normalized.slice(0, 4)}••••${normalized.slice(-4)}`;
}

/**
 * Computes ESP32 heap memory delta (after - before) in bytes.
 */
export function computeHeapDelta(freeHeapBefore, freeHeapAfter) {
  const before = toFiniteNumber(freeHeapBefore, null);
  const after = toFiniteNumber(freeHeapAfter, null);
  if (before === null || after === null) return null;
  return after - before;
}

export function formatHeapDelta(delta) {
  if (delta === null || delta === undefined || !Number.isFinite(delta)) return '—';
  if (delta === 0) return '0 B';
  return `${delta > 0 ? '+' : ''}${delta} B`;
}

/**
 * Normalizes a raw Firestore document snapshot into the canonical ShelfSense record shape.
 */
export function normalizeDocument(collectionName, id, rawData = {}) {
  const data = rawData && typeof rawData === 'object' ? rawData : {};

  if (collectionName === COLLECTION_NAMES.BOOKS) {
    const rawSlot = data.slot ?? data.switch ?? null;
    const parsedSlot = toFiniteInt(rawSlot, null);
    const rawBookId = data['book-id'] ?? data.bookId ?? data.book_id ?? null;
    const parsedBookId = toFiniteInt(rawBookId, null);
    return {
      id: String(id),
      active: Boolean(data.active),
      name: String(data.title ?? data.name ?? ''),
      shelf: toFiniteInt(data.shelf ?? data.shelfNumber, 1),
      rack: toFiniteInt(data.rack ?? data.rackNumber, 1),
      slot: parsedSlot !== null && parsedSlot >= 1 && parsedSlot <= 3 ? parsedSlot : null,
      bookId: parsedBookId !== null && parsedBookId > 0 ? parsedBookId : null,
    };
  }

  if (collectionName === COLLECTION_NAMES.STUDENTS) {
    return {
      id: String(id),
      active: Boolean(data.active),
      name: String(data.name ?? ''),
    };
  }

  if (collectionName === COLLECTION_NAMES.SWITCHES_CONNECTION) {
    const docMatch = String(id).toUpperCase().match(/^SW([1-9]\d*)$/);
    const inferredSwitchId = docMatch ? Number(docMatch[1]) : 1;
    const rawPullup = String(data.pullup ?? 'INPUT_PULLUP').trim().toUpperCase();
    return {
      id: String(id),
      switchId: toFiniteInt(data.id, inferredSwitchId),
      pin: toFiniteInt(data.pin, null),
      pullup: SWITCH_PULLUP_MODES.includes(rawPullup) ? rawPullup : 'INPUT_PULLUP',
      shelf: toFiniteInt(data.shelf, 1),
      rack: toFiniteInt(data.rack, 1),
      slot: toFiniteInt(data.slot, 1),
      bookUID: data.bookUID ? normalizeUid(data.bookUID) : '',
      active: data.active === undefined ? true : Boolean(data.active),
      wiring: String(data.wiring ?? SWITCH_WIRING_DEFAULT),
    };
  }

  if (isLibraryLogCollection(collectionName)) {
    const fallbackCategory = inferLogCategoryFromPath(collectionName);
    return {
      id: String(id),
      _collectionPath: LIBRARY_LOG_SUBCOLLECTIONS.includes(collectionName)
        ? collectionName
        : `library_logs/records/${String(data.category || 'anonymous')}`,
      eventType: String(data.eventType ?? ''),
      category: String(data.category ?? fallbackCategory),
      action: String(data.action ?? ''),
      studentName: String(data.studentName ?? ''),
      studentUID: String(data.studentUID ?? ''),
      studentScanStatus: String(data.studentScanStatus ?? 'N/A'),
      loginTime: String(data.loginTime ?? ''),
      bookTitle: String(data.bookTitle ?? ''),
      bookUID: String(data.bookUID ?? ''),
      bookScanStatus: String(data.bookScanStatus ?? 'N/A'),
      shelf: toFiniteInt(data.shelf, 0),
      rack: toFiniteInt(data.rack, 0),
      returnStatus: String(data.returnStatus ?? 'N/A'),
      switchInfo: String(data.switchInfo ?? 'None'),
      timestamp: String(data.timestamp ?? ''),
      statusNote: String(data.statusNote ?? ''),
    };
  }

  if (collectionName === COLLECTION_NAMES.COMMANDS_LOG) {
    const freeHeapBefore = toFiniteInt(data.freeHeapBefore, null);
    const freeHeapAfter = toFiniteInt(data.freeHeapAfter, null);
    return {
      id: String(id),
      actionSummary: String(data.actionSummary ?? ''),
      command: String(data.command ?? ''),
      docId: String(data.docId ?? id),
      executionStatus: String(data.executionStatus ?? ''),
      freeHeapAfter,
      freeHeapBefore,
      heapDelta: computeHeapDelta(freeHeapBefore, freeHeapAfter),
      serialOutput: String(data.serialOutput ?? ''),
      stateAfter: String(data.stateAfter ?? ''),
      stateBefore: String(data.stateBefore ?? ''),
      systemMode: String(data.systemMode ?? ''),
      timestamp: String(data.timestamp ?? ''),
    };
  }

  return { id: String(id), ...data };
}

/**
 * Validates input for creating or updating a document in `book_names`.
 * Writes exact ESP32 schema keys: `name`, `shelf`, `rack`, `active`, optional `book-id` (1..255),
 * and optional legacy `slot` (1..3 — ignored for reserved SW1–SW6).
 */
export function validateBookInput(
  input = {},
  { requireUid = true, existingBooks = null, currentDocId = '' } = {}
) {
  const errors = {};
  const warnings = {};
  let uid = '';

  if (requireUid) {
    const uidCheck = validateHexUid(input.uid ?? input.id);
    if (!uidCheck.valid) {
      errors.uid = uidCheck.error;
    } else {
      uid = uidCheck.value;
    }
  }

  const name = String(input.name ?? input.title ?? '').trim();
  if (!name) {
    errors.name = 'Book title is required.';
  }

  const rawShelf =
    input.shelf === undefined || input.shelf === null || String(input.shelf).trim() === ''
      ? 1
      : input.shelf;
  const shelfNum = Number(rawShelf);
  if (!Number.isInteger(shelfNum) || shelfNum < 1 || shelfNum > 999) {
    errors.shelf = 'Shelf must be a positive integer (current hardware uses shelf = 1).';
  } else if (shelfNum !== 1) {
    warnings.shelf = 'Current hardware is 1 shelf (shelf = 1): Rack 1 (Bottom), Rack 2 (Top).';
  }

  const rackNum = Number(input.rack);
  if (!Number.isInteger(rackNum) || rackNum < 1 || rackNum > 999) {
    errors.rack = 'Rack must be a positive integer (1 = Bottom, 2 = Top).';
  }

  const rawSlot = input.slot;
  const hasSlot = rawSlot !== null && rawSlot !== undefined && String(rawSlot).trim() !== '';
  let slotValue = null;
  if (hasSlot) {
    const parsedSlot = Number(rawSlot);
    if (!Number.isInteger(parsedSlot) || parsedSlot < 1 || parsedSlot > 3) {
      errors.slot = 'Slot must be an integer between 1 and 3 (or leave unset).';
    } else {
      slotValue = parsedSlot;
    }
  }

  const rawBookId = input['book-id'] ?? input.bookId ?? input.book_id;
  const bookIdStr =
    rawBookId === null || rawBookId === undefined ? '' : String(rawBookId).trim();
  let bookIdValue = null;
  if (bookIdStr !== '' && bookIdStr !== '0') {
    const parsedBookId = Number(bookIdStr);
    if (!Number.isInteger(parsedBookId) || parsedBookId < 1 || parsedBookId > 255) {
      errors.bookId = 'book-id must be an integer between 1 and 255 (1–6 map to SW1–SW6; leave blank or 0 for unmapped).';
    } else {
      bookIdValue = parsedBookId;
    }
  }

  const active = Boolean(input.active);

  if (bookIdValue !== null && !errors.bookId) {
    if (Array.isArray(existingBooks) && active) {
      const excludeId = String(currentDocId || uid || '').trim().toUpperCase();
      const dup = existingBooks.find(
        (b) =>
          b &&
          b.active === true &&
          String(b.id ?? '').trim().toUpperCase() !== excludeId &&
          Number(b.bookId) === bookIdValue
      );
      if (dup) {
        errors.bookId = `book-id ${bookIdValue} is already assigned to active book "${dup.name || dup.id}" (${dup.id}). Firmware leaves the switch unassigned on duplicate active book-id.`;
      }
    }

    const mappedSw = getHardcodedSwitchForBookId(bookIdValue);
    if (
      mappedSw &&
      Number.isInteger(shelfNum) &&
      Number.isInteger(rackNum) &&
      (shelfNum !== mappedSw.shelf || rackNum !== mappedSw.rack)
    ) {
      warnings.location = `book-id ${bookIdValue} maps to ${mappedSw.docId} (Shelf ${mappedSw.shelf}, Rack ${mappedSw.rack} ${mappedSw.rack === 1 ? 'Bottom' : 'Top'}, Spot ${mappedSw.slot}). Firmware logs a WARN and uses ${mappedSw.docId}'s physical location for LED guidance.`;
    }
  }

  const ok = Object.keys(errors).length === 0;

  const payload = {
    active,
    name,
    shelf: Number.isInteger(shelfNum) ? shelfNum : 1,
    rack: Number.isInteger(rackNum) ? rackNum : 1,
  };
  if (slotValue !== null) {
    payload.slot = slotValue;
  }
  if (bookIdValue !== null) {
    payload['book-id'] = bookIdValue;
  }

  return {
    ok,
    errors,
    warnings,
    id: uid,
    hasSlot: slotValue !== null,
    hasBookId: bookIdValue !== null,
    payload,
  };
}

/**
 * Legacy validator for archived `switches_connection` docs (superseded by hardcoded
 * `HARDCODED_SWITCH_MAP` SW1–SW6 in ESP32 firmware 1910963).
 */
export function validateSwitchInput(
  input = {},
  {
    requireDocId = true,
    existingSwitches = null,
    currentDocId = '',
  } = {}
) {
  const errors = {};
  const maxSwitches = MAX_LIMIT_SWITCHES;

  const rawDocId = String(input.docId ?? '').trim().toUpperCase();
  let normalizedDocId = '';
  let docIndex = null;

  if (requireDocId || rawDocId) {
    const match = rawDocId.match(SWITCH_DOC_ID_REGEX);
    if (!match) {
      errors.docId = `Switch Doc ID must be SW1–SW${maxSwitches} (e.g. SW1).`;
    } else {
      docIndex = Number(match[1]);
      normalizedDocId = `SW${docIndex}`;
    }
  }

  const rawSwitchId = input.switchId ?? input.id ?? docIndex;
  const switchIdNum = Number(rawSwitchId);
  if (!Number.isInteger(switchIdNum) || switchIdNum < 1 || switchIdNum > maxSwitches) {
    errors.switchId = `Switch integer ID must be between 1 and ${maxSwitches}.`;
  }

  const rawPin = input.pin === null || input.pin === undefined ? '' : String(input.pin).trim();
  const pinNum = rawPin === '' ? NaN : Number(rawPin);
  const pinCheck = getSwitchPinConstraints(pinNum);
  if (rawPin === '') {
    errors.pin = 'GPIO pin is required.';
  } else if (!pinCheck.allowed) {
    errors.pin = pinCheck.reason;
  }

  const pullup = String(input.pullup ?? '').trim().toUpperCase();
  if (!SWITCH_PULLUP_MODES.includes(pullup)) {
    errors.pullup = 'Pull-up mode must be "INPUT_PULLUP" or "INPUT".';
  } else if (
    rawPin !== '' &&
    pinCheck.allowed &&
    pinCheck.requiredPullup &&
    pullup !== pinCheck.requiredPullup
  ) {
    errors.pullup = pinCheck.reason;
  }

  const shelfNum = Number(input.shelf);
  if (!Number.isInteger(shelfNum) || shelfNum !== 1) {
    errors.shelf = 'Shelf must be 1 on the current 1-shelf hardware build.';
  }

  const rackNum = Number(input.rack);
  if (!Number.isInteger(rackNum) || (rackNum !== 1 && rackNum !== 2)) {
    errors.rack = 'Rack must be 1 (Bottom) or 2 (Top).';
  }

  const slotNum = Number(input.slot);
  if (!Number.isInteger(slotNum) || slotNum < 1 || slotNum > 3) {
    errors.slot = 'Slot must be an integer between 1 and 3.';
  }

  const rawBookUid = String(input.bookUID ?? '').trim();
  let bookUID = '';
  if (rawBookUid) {
    const uidCheck = validateHexUid(rawBookUid);
    if (!uidCheck.valid) {
      errors.bookUID = uidCheck.error;
    } else {
      bookUID = uidCheck.value;
    }
  }

  const wiring = String(input.wiring ?? SWITCH_WIRING_DEFAULT).trim() || SWITCH_WIRING_DEFAULT;
  const active = input.active === undefined ? true : Boolean(input.active);

  if (Array.isArray(existingSwitches) && active) {
    const excludeDocId = currentDocId || normalizedDocId;
    if (!errors.pin) {
      const dupPinCheck = validateNoDuplicateSwitchPin(
        pinNum,
        active,
        existingSwitches,
        excludeDocId
      );
      if (!dupPinCheck.valid) {
        errors.pin = dupPinCheck.error;
      }
    }
    if (!errors.bookUID && bookUID) {
      const dupBookCheck = validateNoDuplicateSwitchBookUid(
        bookUID,
        active,
        existingSwitches,
        excludeDocId
      );
      if (!dupBookCheck.valid) {
        errors.bookUID = dupBookCheck.error;
      }
    }
  }

  const ok = Object.keys(errors).length === 0;

  return {
    ok,
    errors,
    id: normalizedDocId,
    payload: {
      id: Number.isInteger(switchIdNum) ? switchIdNum : 1,
      pin: Number.isInteger(pinNum) ? pinNum : null,
      pullup: SWITCH_PULLUP_MODES.includes(pullup) ? pullup : 'INPUT_PULLUP',
      shelf: Number.isInteger(shelfNum) ? shelfNum : 1,
      rack: Number.isInteger(rackNum) ? rackNum : 1,
      slot: Number.isInteger(slotNum) ? slotNum : 1,
      bookUID,
      active,
      wiring,
    },
  };
}

/**
 * Validates input for creating or updating a document in `student_names`.
 */
export function validateStudentInput(input = {}, { requireUid = true } = {}) {
  const errors = {};
  let uid = '';

  if (requireUid) {
    const uidCheck = validateHexUid(input.uid ?? input.id);
    if (!uidCheck.valid) {
      errors.uid = uidCheck.error;
    } else {
      uid = uidCheck.value;
    }
  }

  const name = String(input.name ?? '').trim();
  if (!name) {
    errors.name = 'Student name is required.';
  } else if (name.length > STUDENT_NAME_MAX_LENGTH) {
    errors.name = `Student name must be ${STUDENT_NAME_MAX_LENGTH} characters or fewer.`;
  }

  const active = Boolean(input.active);
  const ok = Object.keys(errors).length === 0;

  return {
    ok,
    errors,
    id: uid,
    payload: {
      active,
      name,
    },
  };
}

/**
 * Validates editable fields for `library_logs/records/*` updates.
 */
export function validateLibraryLogUpdate(input = {}) {
  const errors = {};
  const eventType = String(input.eventType ?? '').trim();
  const statusNote = String(input.statusNote ?? '').trim();
  const action = input.action !== undefined ? String(input.action).trim() : undefined;
  const returnStatus =
    input.returnStatus !== undefined ? String(input.returnStatus).trim() : undefined;

  if (!eventType) {
    errors.eventType = 'Event type cannot be empty.';
  }

  const payload = {
    eventType,
    statusNote,
  };
  if (action !== undefined) payload.action = action;
  if (returnStatus !== undefined && returnStatus !== '') payload.returnStatus = returnStatus;

  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    errors,
    payload,
  };
}

/**
 * Strips computed client-only properties (e.g. `heapDelta`, `id`, `_collectionPath`) before serializing raw Firestore doc data.
 */
export function toFirestoreSerializableDoc(collectionName, record) {
  if (!record || typeof record !== 'object') return {};
  if (collectionName === COLLECTION_NAMES.BOOKS) {
    const { id, _collectionPath, bookId, ...rest } = record;
    const out = { _docId: id, ...rest };
    if (Number.isInteger(bookId) && bookId > 0) {
      out['book-id'] = bookId;
    }
    return out;
  }
  if (collectionName === COLLECTION_NAMES.COMMANDS_LOG) {
    const { id, heapDelta, ...rest } = record;
    return { _docId: id, ...rest };
  }
  if (collectionName === COLLECTION_NAMES.SWITCHES_CONNECTION) {
    const { id, switchId, ...rest } = record;
    return { _docId: id, id: switchId, ...rest };
  }
  const { id, _collectionPath, ...rest } = record;
  return { _docId: id, ...rest };
}
