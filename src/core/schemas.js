/**
 * Exact Cloud Firestore schema definitions, normalization helpers, and strict CRUD
 * validators for all ShelfSense collections & `library_logs/records/*` subcollections.
 * Pure, DOM-free module compatible with Web React and React Native.
 */

export const COLLECTION_NAMES = {
  BOOKS: 'book_names',
  STUDENTS: 'student_names',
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
    description: 'Registered RFID-tagged books mapped to shelf, rack & optional limit switch slot (1–4).',
    idLabel: 'RFID Tag UID',
  },
  [COLLECTION_NAMES.STUDENTS]: {
    id: COLLECTION_NAMES.STUDENTS,
    label: 'Students',
    title: 'Authorized Patrons',
    description: 'MIFARE Classic 1K student RFID cards authorized for library access.',
    idLabel: 'Card UID',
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
    { key: 'slot', label: 'Switch Slot', type: 'slot', sortable: true, defaultVisible: true },
    { key: 'active', label: 'Active', type: 'boolean', sortable: true, defaultVisible: true },
  ],
  [COLLECTION_NAMES.STUDENTS]: [
    { key: 'id', label: 'Card UID', type: 'uid', sortable: true, defaultVisible: true },
    { key: 'name', label: 'Student Name', type: 'string', sortable: true, defaultVisible: true },
    { key: 'active', label: 'Authorized', type: 'boolean', sortable: true, defaultVisible: true },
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
      slot: parsedSlot !== null && parsedSlot >= 1 && parsedSlot <= 4 ? parsedSlot : null,
    };
  }

  if (collectionName === COLLECTION_NAMES.STUDENTS) {
    return {
      id: String(id),
      active: Boolean(data.active),
      name: String(data.name ?? ''),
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
 * Writes exact ESP32 schema keys: `name`, `shelf`, `rack`, `active`, plus optional `slot` (1..4).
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

  const name = String(input.name ?? '').trim();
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
    if (!Number.isInteger(parsedSlot) || parsedSlot < 1 || parsedSlot > 4) {
      errors.slot = 'Switch slot must be an integer between 1 and 4 (or leave unset for auto).';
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
  const { id, _collectionPath, ...rest } = record;
  return { _docId: id, ...rest };
}
