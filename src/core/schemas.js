/**
 * Exact Cloud Firestore schema definitions, normalization helpers, and strict CRUD
 * validators for all four ShelfSense root collections.
 * Pure, DOM-free module compatible with Web React and React Native.
 */

export const COLLECTION_NAMES = {
  BOOKS: 'book_names',
  STUDENTS: 'student_names',
  LIBRARY_LOGS: 'library_logs',
  COMMANDS_LOG: 'commands-log',
};

export const HEX_UID_REGEX = /^[0-9A-F]{4,32}$/;
export const LOG_DOC_ID_REGEX = /^\d{4}-\d{2}-\d{2}_\d{6}$/;

export const LIBRARY_EVENT_TYPES = [
  'BOOK_PROCESSED',
  'SECURITY_ALERT',
  'SESSION_TIMEOUT',
];

export const COMMAND_EXECUTION_STATUSES = [
  'SUCCESS',
  'UNKNOWN_COMMAND',
  'ERROR',
];

export const COLLECTION_META = {
  [COLLECTION_NAMES.BOOKS]: {
    id: COLLECTION_NAMES.BOOKS,
    label: 'Books',
    title: 'Books Catalogue',
    description: 'Registered RFID-tagged books mapped to physical rack & shelf coordinates.',
    idLabel: 'RFID Tag UID',
  },
  [COLLECTION_NAMES.STUDENTS]: {
    id: COLLECTION_NAMES.STUDENTS,
    label: 'Students',
    title: 'Authorized Patrons',
    description: 'MIFARE Classic 1K student RFID cards authorized for library access.',
    idLabel: 'Card UID',
  },
  [COLLECTION_NAMES.LIBRARY_LOGS]: {
    id: COLLECTION_NAMES.LIBRARY_LOGS,
    label: 'Library Logs',
    title: 'Library Activity Logs',
    description: 'Chronological RFID transactions, verification confirmations, and security alerts.',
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
    { key: 'rack', label: 'Rack', type: 'number', sortable: true, defaultVisible: true },
    { key: 'shelf', label: 'Shelf', type: 'number', sortable: true, defaultVisible: true },
    { key: 'active', label: 'Active', type: 'boolean', sortable: true, defaultVisible: true },
  ],
  [COLLECTION_NAMES.STUDENTS]: [
    { key: 'id', label: 'Card UID', type: 'uid', sortable: true, defaultVisible: true },
    { key: 'name', label: 'Student Name', type: 'string', sortable: true, defaultVisible: true },
    { key: 'active', label: 'Authorized', type: 'boolean', sortable: true, defaultVisible: true },
  ],
  [COLLECTION_NAMES.LIBRARY_LOGS]: [
    { key: 'timestamp', label: 'Timestamp', type: 'timestamp', sortable: true, defaultVisible: true },
    { key: 'eventType', label: 'Event Type', type: 'badge', sortable: true, defaultVisible: true },
    { key: 'studentName', label: 'Student', type: 'string', sortable: true, defaultVisible: true },
    { key: 'studentUID', label: 'Student UID', type: 'uid', sortable: true, defaultVisible: true },
    { key: 'bookTitle', label: 'Book Title', type: 'string', sortable: true, defaultVisible: true },
    { key: 'bookUID', label: 'Book UID', type: 'uid', sortable: true, defaultVisible: false },
    { key: 'rack', label: 'Rack', type: 'number', sortable: true, defaultVisible: true },
    { key: 'shelf', label: 'Shelf', type: 'number', sortable: true, defaultVisible: true },
    { key: 'loginTime', label: 'Login Time', type: 'timestamp', sortable: true, defaultVisible: false },
    { key: 'statusNote', label: 'Status Note', type: 'string', sortable: true, defaultVisible: true },
    { key: 'id', label: 'Doc ID', type: 'string', sortable: true, defaultVisible: false },
  ],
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

  switch (collectionName) {
    case COLLECTION_NAMES.BOOKS:
      return {
        id: String(id),
        active: Boolean(data.active),
        name: String(data.name ?? ''),
        rack: toFiniteInt(data.rack, 1),
        shelf: toFiniteInt(data.shelf, 1),
      };

    case COLLECTION_NAMES.STUDENTS:
      return {
        id: String(id),
        active: Boolean(data.active),
        name: String(data.name ?? ''),
      };

    case COLLECTION_NAMES.LIBRARY_LOGS:
      return {
        id: String(id),
        bookTitle: String(data.bookTitle ?? ''),
        bookUID: String(data.bookUID ?? ''),
        eventType: String(data.eventType ?? ''),
        loginTime: String(data.loginTime ?? ''),
        rack: toFiniteInt(data.rack, null),
        shelf: toFiniteInt(data.shelf, null),
        statusNote: String(data.statusNote ?? ''),
        studentName: String(data.studentName ?? ''),
        studentUID: String(data.studentUID ?? ''),
        timestamp: String(data.timestamp ?? ''),
      };

    case COLLECTION_NAMES.COMMANDS_LOG: {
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

    default:
      return { id: String(id), ...data };
  }
}

/**
 * Validates input for creating or updating a document in `book_names`.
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

  const rackNum = Number(input.rack);
  if (!Number.isInteger(rackNum) || rackNum < 1 || rackNum > 999) {
    errors.rack = 'Rack must be a positive integer (1–999).';
  }

  const shelfNum = Number(input.shelf);
  if (!Number.isInteger(shelfNum) || shelfNum < 1 || shelfNum > 999) {
    errors.shelf = 'Shelf must be a positive integer (1–999).';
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
      rack: Number.isInteger(rackNum) ? rackNum : 1,
      shelf: Number.isInteger(shelfNum) ? shelfNum : 1,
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
 * Validates editable fields for `library_logs` updates.
 */
export function validateLibraryLogUpdate(input = {}) {
  const errors = {};
  const eventType = String(input.eventType ?? '').trim();
  const statusNote = String(input.statusNote ?? '').trim();

  if (!eventType) {
    errors.eventType = 'Event type cannot be empty.';
  }

  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    errors,
    payload: {
      eventType,
      statusNote,
    },
  };
}

/**
 * Strips computed client-only properties (e.g. `heapDelta`, `id`) before serializing raw Firestore doc data.
 */
export function toFirestoreSerializableDoc(collectionName, record) {
  if (!record || typeof record !== 'object') return {};
  if (collectionName === COLLECTION_NAMES.COMMANDS_LOG) {
    const { id, heapDelta, ...rest } = record;
    return { _docId: id, ...rest };
  }
  const { id, ...rest } = record;
  return { _docId: id, ...rest };
}
