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
export const LOG_DOC_ID_REGEX = /^\d{4}-\d{2}-\d{2}_\d{6}(_\d+)?$/;
export const SWITCH_DOC_ID_REGEX = /^SW([1-9]|1[0-2])$/;

export const SWITCH_PULLUP_MODES = ['INPUT_PULLUP', 'INPUT'];
export const SWITCH_WIRING_DEFAULT = 'SERIES_AND_C_NO';
export const INPUT_ONLY_GPIOS = [34, 35, 36, 39];
export const BOOT_PULLUP_REQUIRED_GPIOS = [12];
export const DISALLOWED_RESERVED_GPIOS = [
  0, 1, 3, 6, 7, 8, 9, 10, 11, 20, 24, 28, 29, 30, 31, 37, 38,
];
export const DISALLOWED_PERIPHERAL_GPIOS = [4, 5, 18, 19, 21, 22, 23, 25, 26, 27];
export const DEFAULT_SWITCH_GPIOS_30PIN = [
  13, 12, 14, 15, 16, 17, 32, 33, 34, 35, 36, 39,
];
export const SWITCH_CLI_COMMANDS = [
  'romsw',
  'uptsw',
  'clrsw',
  'clruptsw',
  'testswitches',
];

export const LIBRARY_EVENT_TYPES = [
  'STUDENT_SCAN_SUCCESS',
  'BOOK_RETURNED',
  'BOOK_PROCESSED',
  'BOOK_NOT_RETURNED',
  'WRONG_TAG_ORDER',
  'SECURITY_ALERT',
  'CARD_SUSPENDED',
  'BOOK_SUSPENDED',
  'SESSION_TIMEOUT',
];

export const RETURN_STATUS_TYPES = [
  'RETURNED_SWITCH_ACTIVE',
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
      'Registered RFID-tagged books mapped to shelf (1=L, 2=R), rack (1=Bot, 2=Top) & optional slot (1–3).',
    idLabel: 'RFID Tag UID',
  },
  [COLLECTION_NAMES.STUDENTS]: {
    id: COLLECTION_NAMES.STUDENTS,
    label: 'Students',
    title: 'Authorized Patrons',
    description: 'MIFARE Classic 1K student RFID cards authorized for library access.',
    idLabel: 'Card UID',
  },
  [COLLECTION_NAMES.SWITCHES_CONNECTION]: {
    id: COLLECTION_NAMES.SWITCHES_CONNECTION,
    label: 'Switches Connection',
    title: 'Physical Limit Switches Config',
    description:
      'GPIO & pull-up wiring map for SW1–SW12 (30-pin: 24 switches 2-in-series C+NO) or SW1–SW4 (38-pin).',
    idLabel: 'Switch Doc ID',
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
    title: 'Unreturned / Timed-Out Books',
    description: 'Student & book scanned, but book was not placed on target limit switch within 18s.',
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
    { key: 'name', label: 'Book Title', type: 'string', sortable: true, defaultVisible: true },
    { key: 'shelf', label: 'Shelf', type: 'number', sortable: true, defaultVisible: true },
    { key: 'rack', label: 'Rack', type: 'number', sortable: true, defaultVisible: true },
    { key: 'slot', label: 'Slot (1–3)', type: 'slot', sortable: true, defaultVisible: true },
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
 * Evaluates ESP32 GPIO safety & pull-up requirements for `switches_connection`.
 */
export function getSwitchPinConstraints(pin, { boardType = '30pin' } = {}) {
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

  const ledStripPin = boardType === '38pin' ? 13 : 2;
  if (pinNum === ledStripPin) {
    return {
      allowed: false,
      reason: `GPIO ${pinNum} is assigned to LED_STRIP_PIN on the ${
        boardType === '38pin' ? '38-pin' : '30-pin'
      } ESP32 board profile.`,
      requiredPullup: null,
    };
  }

  if (INPUT_ONLY_GPIOS.includes(pinNum)) {
    return {
      allowed: true,
      reason: `GPIO ${pinNum} is input-only (no internal pull-up): must use pullup = "INPUT" with an external 10kΩ resistor to 3.3V.`,
      requiredPullup: 'INPUT',
    };
  }

  if (BOOT_PULLUP_REQUIRED_GPIOS.includes(pinNum)) {
    return {
      allowed: true,
      reason: `GPIO ${pinNum} (MTDI strapping pin) must stay "INPUT_PULLUP" with no external pull-up resistor.`,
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
 * Normalizes a raw RFID hex UID by trimming whitespace and uppercasing.
 */
export function normalizeUid(raw) {
  return String(raw ?? '')
    .trim()
    .replace(/[\s:-]+/g, '')
    .toUpperCase();
}

/**
 * Validates that an RFID tag/card UID is an uppercase hexadecimal string (4–32 chars).
 */
export function validateHexUid(raw) {
  const normalized = normalizeUid(raw);
  if (!normalized) {
    return { valid: false, value: '', error: 'RFID UID is required.' };
  }
  if (!HEX_UID_REGEX.test(normalized)) {
    return {
      valid: false,
      value: normalized,
      error: 'UID must be 4–32 uppercase hexadecimal characters (0-9, A-F).',
    };
  }
  return { valid: true, value: normalized, error: null };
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
    return {
      id: String(id),
      active: Boolean(data.active),
      name: String(data.title ?? data.name ?? ''),
      shelf: toFiniteInt(data.shelf ?? data.shelfNumber, 1),
      rack: toFiniteInt(data.rack ?? data.rackNumber, 1),
      slot: parsedSlot !== null && parsedSlot >= 1 && parsedSlot <= 3 ? parsedSlot : null,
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
    const docMatch = String(id).toUpperCase().match(SWITCH_DOC_ID_REGEX);
    const inferredSwitchId = docMatch ? Number(docMatch[1]) : 1;
    const rawPullup = String(data.pullup ?? 'INPUT_PULLUP').trim().toUpperCase();
    return {
      id: String(id),
      switchId: toFiniteInt(data.id, inferredSwitchId),
      pin: toFiniteInt(data.pin, 13),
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
 * Writes exact ESP32 schema keys: `name`, `shelf`, `rack`, `active`, plus optional `slot` (1..3).
 */
export function validateBookInput(input = {}, { requireUid = true } = {}) {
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

  const name = String(input.name ?? input.title ?? '').trim();
  if (!name) {
    errors.name = 'Book title is required.';
  }

  const shelfNum = Number(input.shelf);
  if (!Number.isInteger(shelfNum) || shelfNum < 1 || shelfNum > 999) {
    errors.shelf = 'Shelf must be a positive integer (1–999).';
  }

  const rackNum = Number(input.rack);
  if (!Number.isInteger(rackNum) || rackNum < 1 || rackNum > 999) {
    errors.rack = 'Rack must be a positive integer (1–999).';
  }

  const rawSlot = input.slot;
  const hasSlot = rawSlot !== null && rawSlot !== undefined && String(rawSlot).trim() !== '';
  let slotValue = null;
  if (hasSlot) {
    const parsedSlot = Number(rawSlot);
    if (!Number.isInteger(parsedSlot) || parsedSlot < 1 || parsedSlot > 3) {
      errors.slot = 'Slot must be an integer between 1 and 3 (or leave unset for auto).';
    } else {
      slotValue = parsedSlot;
    }
  }

  const active = Boolean(input.active);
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

  return {
    ok,
    errors,
    id: uid,
    hasSlot: slotValue !== null,
    payload,
  };
}

/**
 * Validates input for creating or updating a document in `switches_connection`.
 * Enforces ESP32 GPIO safety rules, pull-up rules (`INPUT` for 34-39, `INPUT_PULLUP` for 12),
 * and `SW1`..`SW12` (30-pin) / `SW1`..`SW4` (38-pin) doc IDs.
 */
export function validateSwitchInput(
  input = {},
  { requireDocId = true, boardType = '30pin' } = {}
) {
  const errors = {};
  const maxSwitches = boardType === '38pin' ? 4 : 12;

  const rawDocId = String(input.docId ?? '').trim().toUpperCase();
  let normalizedDocId = '';
  let docIndex = null;

  if (requireDocId || rawDocId) {
    const match = rawDocId.match(SWITCH_DOC_ID_REGEX);
    if (!match) {
      errors.docId = `Switch Doc ID must be SW1–SW${maxSwitches} (e.g. SW1).`;
    } else {
      docIndex = Number(match[1]);
      if (docIndex > maxSwitches) {
        errors.docId = `For ${boardType} ESP32 boards, Doc ID must be SW1–SW${maxSwitches}.`;
      } else {
        normalizedDocId = `SW${docIndex}`;
      }
    }
  }

  const rawSwitchId = input.switchId ?? input.id ?? docIndex;
  const switchIdNum = Number(rawSwitchId);
  if (!Number.isInteger(switchIdNum) || switchIdNum < 1 || switchIdNum > maxSwitches) {
    errors.switchId = `Switch integer ID must be between 1 and ${maxSwitches}.`;
  }

  const pinNum = Number(input.pin);
  const pinCheck = getSwitchPinConstraints(pinNum, { boardType });
  if (!pinCheck.allowed) {
    errors.pin = pinCheck.reason;
  }

  const pullup = String(input.pullup ?? '').trim().toUpperCase();
  if (!SWITCH_PULLUP_MODES.includes(pullup)) {
    errors.pullup = 'Pull-up mode must be "INPUT_PULLUP" or "INPUT".';
  } else if (pinCheck.allowed && pinCheck.requiredPullup && pullup !== pinCheck.requiredPullup) {
    errors.pullup = pinCheck.reason;
  }

  const shelfNum = Number(input.shelf);
  if (!Number.isInteger(shelfNum) || (shelfNum !== 1 && shelfNum !== 2)) {
    errors.shelf = 'Shelf must be 1 (Left) or 2 (Right).';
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
  const ok = Object.keys(errors).length === 0;

  return {
    ok,
    errors,
    id: normalizedDocId,
    payload: {
      id: Number.isInteger(switchIdNum) ? switchIdNum : 1,
      pin: Number.isInteger(pinNum) ? pinNum : 13,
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
