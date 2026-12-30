import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  clearAdminSession,
  createAdminSession,
  getAdminAuthStatus,
  readAdminSession,
  verifyAdminPasscode,
} from '../core/authGuard.js';
import {
  COLLECTION_NAMES,
  HARDCODED_SWITCH_MAP,
  computeSwitchMappings,
  computeWrongShelfTelemetry,
  validateBookInput,
  validateLibraryLogUpdate,
  validateNoDuplicateSwitchBookUid,
  validateNoDuplicateSwitchPin,
  validateStudentInput,
  validateSwitchInput,
} from '../core/schemas.js';
import { useFirestoreCollection } from './useFirestoreCollection.js';

/**
 * Pure React orchestrator hook (DOM-free, React Native compatible) that streams all
 * ShelfSense Firestore collections & log subcollections in real time and exposes
 * passcode-gated CRUD actions.
 *
 * @param {{ storage?: object, db?: object, adminConfigOverride?: object }} [options]
 */
export function useShelfAdmin(options = {}) {
  const {
    storage,
    db = null,
    adminConfigOverride = null,
    enableAdminCollections = null,
  } = options;

  const authStatus = useMemo(
    () => getAdminAuthStatus(adminConfigOverride),
    [adminConfigOverride]
  );

  const [session, setSession] = useState(() => readAdminSession(storage));
  const [mutationBusy, setMutationBusy] = useState(false);

  const isAdminUnlocked = Boolean(session?.unlocked && Date.now() < session.expiresAt);
  const adminStreamsEnabled =
    enableAdminCollections !== null ? Boolean(enableAdminCollections) : isAdminUnlocked;

  const books = useFirestoreCollection(COLLECTION_NAMES.BOOKS, { db });
  const students = useFirestoreCollection(COLLECTION_NAMES.STUDENTS, { db });
  const switches = useFirestoreCollection(COLLECTION_NAMES.SWITCHES_CONNECTION, {
    db,
    enabled: adminStreamsEnabled,
  });
  const successfulLogs = useFirestoreCollection(
    COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL,
    { db }
  );
  const unsuccessfulLogs = useFirestoreCollection(
    COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL,
    { db }
  );
  const anonymousLogs = useFirestoreCollection(
    COLLECTION_NAMES.LIBRARY_LOGS_ANONYMOUS,
    { db }
  );
  const commandsLog = useFirestoreCollection(COLLECTION_NAMES.COMMANDS_LOG, {
    db,
    enabled: adminStreamsEnabled,
  });

  const libraryLogs = useMemo(() => {
    const merged = [
      ...successfulLogs.data,
      ...unsuccessfulLogs.data,
      ...anonymousLogs.data,
    ].sort((a, b) =>
      String(b.timestamp || b.id).localeCompare(String(a.timestamp || a.id))
    );

    const syncedAtCandidates = [
      successfulLogs.syncedAt,
      unsuccessfulLogs.syncedAt,
      anonymousLogs.syncedAt,
    ].filter(Boolean);
    const syncedAt = syncedAtCandidates.length > 0 ? Math.max(...syncedAtCandidates) : null;

    return {
      data: merged,
      loading:
        successfulLogs.loading &&
        unsuccessfulLogs.loading &&
        anonymousLogs.loading,
      error:
        successfulLogs.error ||
        unsuccessfulLogs.error ||
        anonymousLogs.error ||
        null,
      isConnected:
        successfulLogs.isConnected ||
        unsuccessfulLogs.isConnected ||
        anonymousLogs.isConnected,
      fromCache:
        successfulLogs.fromCache &&
        unsuccessfulLogs.fromCache &&
        anonymousLogs.fromCache,
      isConfigured: books.isConfigured,
      syncedAt,
      projectId: successfulLogs.projectId || books.projectId,
      region: successfulLogs.region || books.region || 'eur3',
    };
  }, [anonymousLogs, books.isConfigured, books.projectId, books.region, successfulLogs, unsuccessfulLogs]);

  const getLogHookByPath = useCallback(
    (collectionPath) => {
      if (collectionPath === COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL) return successfulLogs;
      if (collectionPath === COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL) return unsuccessfulLogs;
      if (collectionPath === COLLECTION_NAMES.LIBRARY_LOGS_ANONYMOUS) return anonymousLogs;
      return null;
    },
    [anonymousLogs, successfulLogs, unsuccessfulLogs]
  );

  const resolveLogHook = useCallback(
    (docId, explicitCollectionPath = null) => {
      const directHook = getLogHookByPath(explicitCollectionPath);
      if (directHook) return directHook;

      const cleanId = String(docId ?? '').trim();
      for (const candidate of [successfulLogs, unsuccessfulLogs, anonymousLogs]) {
        if (candidate.data.some((row) => row.id === cleanId)) {
          return candidate;
        }
      }
      throw new Error(
        `Could not resolve Firestore log subcollection for document "${cleanId}".`
      );
    },
    [anonymousLogs, getLogHookByPath, successfulLogs, unsuccessfulLogs]
  );

  // Enforce automatic session timeout
  useEffect(() => {
    if (!session?.unlocked || !session?.expiresAt) return undefined;
    const remainingMs = session.expiresAt - Date.now();
    if (remainingMs <= 0) {
      clearAdminSession(storage);
      setSession(null);
      return undefined;
    }
    const timer = setTimeout(() => {
      clearAdminSession(storage);
      setSession(null);
    }, Math.min(remainingMs, 2147483647));
    return () => clearTimeout(timer);
  }, [session, storage]);

  const unlockAdmin = useCallback(
    (passcode) => {
      const result = verifyAdminPasscode(passcode, adminConfigOverride);
      if (result.valid) {
        const nextSession = createAdminSession(result.sessionTimeoutMinutes, storage);
        setSession(nextSession);
      }
      return result;
    },
    [adminConfigOverride, storage]
  );

  const lockAdmin = useCallback(() => {
    clearAdminSession(storage);
    setSession(null);
  }, [storage]);

  const assertUnlocked = useCallback(() => {
    const activeSession = readAdminSession(storage);
    const valid = Boolean(
      (session?.unlocked && Date.now() < session.expiresAt) ||
        (activeSession?.unlocked && Date.now() < activeSession.expiresAt)
    );
    if (!valid) {
      throw new Error('Admin session locked or expired. Re-authenticate to write to Firestore.');
    }
  }, [session, storage]);

  const runMutation = useCallback(
    async (task) => {
      assertUnlocked();
      setMutationBusy(true);
      try {
        return await task();
      } finally {
        setMutationBusy(false);
      }
    },
    [assertUnlocked]
  );

  // ---- Books CRUD ----
  const createBook = useCallback(
    (input) =>
      runMutation(async () => {
        const check = validateBookInput(input, {
          requireUid: true,
          existingBooks: books.data,
        });
        if (!check.ok) {
          const firstMsg = Object.values(check.errors)[0];
          const err = new Error(firstMsg || 'Invalid book input.');
          err.fieldErrors = check.errors;
          throw err;
        }
        return books.addDocument(check.id, check.payload, { overwrite: false });
      }),
    [books, runMutation]
  );

  const updateBook = useCallback(
    (docId, input) =>
      runMutation(async () => {
        const check = validateBookInput(input, {
          requireUid: false,
          existingBooks: books.data,
          currentDocId: docId,
        });
        if (!check.ok) {
          const firstMsg = Object.values(check.errors)[0];
          const err = new Error(firstMsg || 'Invalid book update.');
          err.fieldErrors = check.errors;
          throw err;
        }
        const deleteFields = [];
        if (!check.hasSlot) deleteFields.push('slot');
        if (!check.hasBookId) deleteFields.push('book-id');
        return books.updateDocument(docId, check.payload, {
          deleteFields,
        });
      }),
    [books, runMutation]
  );

  const toggleBookActive = useCallback(
    (docId, currentActive) =>
      runMutation(async () => {
        const nextActive = !currentActive;
        if (nextActive) {
          const target = books.data.find((b) => b.id === docId);
          if (target && Number.isInteger(target.bookId) && target.bookId > 0) {
            const dup = books.data.find(
              (b) =>
                b &&
                b.id !== docId &&
                b.active === true &&
                Number(b.bookId) === target.bookId
            );
            if (dup) {
              const msg = `book-id ${target.bookId} is already assigned to active book "${dup.name || dup.id}" (${dup.id}). Firmware leaves the switch unassigned on duplicate active book-id.`;
              const err = new Error(msg);
              err.fieldErrors = { bookId: msg };
              throw err;
            }
          }
        }
        return books.updateDocument(docId, { active: nextActive });
      }),
    [books, runMutation]
  );

  const deleteBook = useCallback(
    (docId) => runMutation(() => books.deleteDocument(docId)),
    [books, runMutation]
  );

  const bulkDeleteBooks = useCallback(
    (docIds) => runMutation(() => books.bulkDeleteDocuments(docIds)),
    [books, runMutation]
  );

  // ---- Students CRUD ----
  const createStudent = useCallback(
    (input) =>
      runMutation(async () => {
        const check = validateStudentInput(input, { requireUid: true });
        if (!check.ok) {
          const firstMsg = Object.values(check.errors)[0];
          const err = new Error(firstMsg || 'Invalid student input.');
          err.fieldErrors = check.errors;
          throw err;
        }
        return students.addDocument(check.id, check.payload, { overwrite: false });
      }),
    [runMutation, students]
  );

  const updateStudent = useCallback(
    (docId, input) =>
      runMutation(async () => {
        const check = validateStudentInput(input, { requireUid: false });
        if (!check.ok) {
          const firstMsg = Object.values(check.errors)[0];
          const err = new Error(firstMsg || 'Invalid student update.');
          err.fieldErrors = check.errors;
          throw err;
        }
        return students.updateDocument(docId, check.payload);
      }),
    [runMutation, students]
  );

  const toggleStudentActive = useCallback(
    (docId, currentActive) =>
      runMutation(() => students.updateDocument(docId, { active: !currentActive })),
    [runMutation, students]
  );

  const deleteStudent = useCallback(
    (docId) => runMutation(() => students.deleteDocument(docId)),
    [runMutation, students]
  );

  const bulkDeleteStudents = useCallback(
    (docIds) => runMutation(() => students.bulkDeleteDocuments(docIds)),
    [runMutation, students]
  );

  // ---- Switches Connection CRUD (`switches_connection`) ----
  const createSwitch = useCallback(
    (input, optionsArg = {}) =>
      runMutation(async () => {
        const check = validateSwitchInput(input, {
          requireDocId: true,
          boardType: optionsArg.boardType || '38pin',
          existingSwitches: switches.data,
        });
        if (!check.ok) {
          const firstMsg = Object.values(check.errors)[0];
          const err = new Error(firstMsg || 'Invalid switch configuration.');
          err.fieldErrors = check.errors;
          throw err;
        }
        return switches.addDocument(check.id, check.payload, { overwrite: false });
      }),
    [runMutation, switches]
  );

  const updateSwitch = useCallback(
    (docId, input, optionsArg = {}) =>
      runMutation(async () => {
        const check = validateSwitchInput(
          { ...input, docId },
          {
            requireDocId: true,
            boardType: optionsArg.boardType || '38pin',
            existingSwitches: switches.data,
            currentDocId: docId,
          }
        );
        if (!check.ok) {
          const firstMsg = Object.values(check.errors)[0];
          const err = new Error(firstMsg || 'Invalid switch update.');
          err.fieldErrors = check.errors;
          throw err;
        }
        return switches.updateDocument(docId, check.payload);
      }),
    [runMutation, switches]
  );

  const toggleSwitchActive = useCallback(
    (docId, currentActive) =>
      runMutation(async () => {
        const nextActive = !currentActive;
        if (nextActive) {
          const target = switches.data.find((sw) => sw.id === docId);
          if (target) {
            const dupPin = validateNoDuplicateSwitchPin(
              target.pin,
              true,
              switches.data,
              docId
            );
            if (!dupPin.valid) {
              const err = new Error(dupPin.error);
              err.fieldErrors = { pin: dupPin.error };
              throw err;
            }
            const dupBook = validateNoDuplicateSwitchBookUid(
              target.bookUID,
              true,
              switches.data,
              docId
            );
            if (!dupBook.valid) {
              const err = new Error(dupBook.error);
              err.fieldErrors = { bookUID: dupBook.error };
              throw err;
            }
          }
        }
        return switches.updateDocument(docId, { active: nextActive });
      }),
    [runMutation, switches]
  );

  const deleteSwitch = useCallback(
    (docId) => runMutation(() => switches.deleteDocument(docId)),
    [runMutation, switches]
  );

  const bulkDeleteSwitches = useCallback(
    (docIds) => runMutation(() => switches.bulkDeleteDocuments(docIds)),
    [runMutation, switches]
  );

  // ---- Library Logs CRUD (across library_logs/records/{successful,unsuccessful,anonymous}) ----
  const updateLibraryLog = useCallback(
    (docId, input, collectionPath = null) =>
      runMutation(async () => {
        const check = validateLibraryLogUpdate(input);
        if (!check.ok) {
          const firstMsg = Object.values(check.errors)[0];
          const err = new Error(firstMsg || 'Invalid library log update.');
          err.fieldErrors = check.errors;
          throw err;
        }
        const targetHook = resolveLogHook(docId, collectionPath);
        return targetHook.updateDocument(docId, check.payload);
      }),
    [resolveLogHook, runMutation]
  );

  const deleteLibraryLog = useCallback(
    (docId, collectionPath = null) =>
      runMutation(() => {
        const targetHook = resolveLogHook(docId, collectionPath);
        return targetHook.deleteDocument(docId);
      }),
    [resolveLogHook, runMutation]
  );

  const bulkDeleteLibraryLogs = useCallback(
    (items, defaultCollectionPath = null) =>
      runMutation(async () => {
        const buckets = new Map();
        for (const item of items || []) {
          const id = typeof item === 'object' && item !== null ? item.id : item;
          const explicitPath =
            typeof item === 'object' && item !== null
              ? item._collectionPath || defaultCollectionPath
              : defaultCollectionPath;
          const cleanId = String(id ?? '').trim();
          if (!cleanId) continue;

          const targetHook = resolveLogHook(cleanId, explicitPath);
          if (!buckets.has(targetHook)) {
            buckets.set(targetHook, []);
          }
          buckets.get(targetHook).push(cleanId);
        }

        let deleted = 0;
        for (const [targetHook, bucketIds] of buckets.entries()) {
          deleted += await targetHook.bulkDeleteDocuments(bucketIds);
        }
        return deleted;
      }),
    [resolveLogHook, runMutation]
  );

  // ---- Commands Log CRUD ----
  const deleteCommandLog = useCallback(
    (docId) => runMutation(() => commandsLog.deleteDocument(docId)),
    [commandsLog, runMutation]
  );

  const bulkDeleteCommandLogs = useCallback(
    (docIds) => runMutation(() => commandsLog.bulkDeleteDocuments(docIds)),
    [commandsLog, runMutation]
  );

  // ---- Live Aggregated Telemetry ----
  const telemetry = useMemo(() => {
    const totalBooks = books.data.length;
    const activeBooks = books.data.filter((b) => b.active).length;
    const unavailableBooks = totalBooks - activeBooks;
    const totalStudents = students.data.length;
    const activeStudents = students.data.filter((s) => s.active).length;

    const sortedLogs = libraryLogs.data;
    const latestLog = sortedLogs[0] || null;
    const securityAlertCount = libraryLogs.data.filter(
      (log) => log.eventType === 'SECURITY_ALERT'
    ).length;
    const successfulLogsCount = successfulLogs.data.length;
    const unsuccessfulLogsCount = unsuccessfulLogs.data.length;
    const anonymousLogsCount = anonymousLogs.data.length;
    const returnedBooksCount = successfulLogs.data.filter(
      (log) => log.eventType === 'BOOK_RETURNED'
    ).length;
    const { wrongShelfCount, latestWrongShelfAlert } = computeWrongShelfTelemetry(
      successfulLogs.data,
      unsuccessfulLogs.data
    );
    const notReturnedCount = unsuccessfulLogs.data.length;
    const switchMappings = computeSwitchMappings(books.data);
    const totalSwitches = HARDCODED_SWITCH_MAP.length;
    const activeSwitches = switchMappings.filter((m) => m.status === 'BOUND').length;

    // Group books physically by Rack -> Shelf -> sorted Books
    const rackMap = new Map();
    for (const book of books.data) {
      const rackNum = Number.isFinite(Number(book.rack)) ? Number(book.rack) : 1;
      const shelfNum = Number.isFinite(Number(book.shelf)) ? Number(book.shelf) : 1;
      if (!rackMap.has(rackNum)) {
        rackMap.set(rackNum, new Map());
      }
      const shelfMap = rackMap.get(rackNum);
      if (!shelfMap.has(shelfNum)) {
        shelfMap.set(shelfNum, []);
      }
      shelfMap.get(shelfNum).push(book);
    }

    const rackGroups = Array.from(rackMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([rack, shelfMap]) => ({
        rack,
        shelves: Array.from(shelfMap.entries())
          .sort(([a], [b]) => a - b)
          .map(([shelf, items]) => ({
            shelf,
            books: [...items].sort((a, b) =>
              String(a.name || a.id).localeCompare(String(b.name || b.id), undefined, {
                numeric: true,
              })
            ),
          })),
      }));

    const isConfigured = books.isConfigured;
    const publicHasError = Boolean(
      books.error || students.error || libraryLogs.error
    );
    const hasError = Boolean(
      books.error ||
        students.error ||
        libraryLogs.error ||
        commandsLog.error
    );
    const isLoading = books.loading || students.loading || libraryLogs.loading;
    const isConnected =
      books.isConnected ||
      students.isConnected ||
      switches.isConnected ||
      libraryLogs.isConnected ||
      commandsLog.isConnected;
    const fromCache =
      books.fromCache &&
      students.fromCache &&
      libraryLogs.fromCache;

    const syncedTimes = [
      books.syncedAt,
      students.syncedAt,
      switches.syncedAt,
      libraryLogs.syncedAt,
      commandsLog.syncedAt,
    ].filter(Boolean);
    const lastSyncedAt = syncedTimes.length > 0 ? Math.max(...syncedTimes) : null;

    return {
      totalBooks,
      activeBooks,
      unavailableBooks,
      activeRatio: totalBooks > 0 ? activeBooks / totalBooks : 1,
      totalStudents,
      activeStudents,
      totalSwitches,
      activeSwitches,
      switchMappings,
      totalLibraryLogs: libraryLogs.data.length,
      totalCommandLogs: commandsLog.data.length,
      securityAlertCount,
      latestLog,
      sortedLogs,
      rackGroups,
      isConfigured,
      isLoading,
      isConnected,
      fromCache,
      hasError,
      publicHasError,
      errorMessage:
        books.error ||
        students.error ||
        libraryLogs.error ||
        commandsLog.error ||
        null,
      publicErrorMessage:
        books.error || students.error || libraryLogs.error || null,
      successfulLogsCount,
      unsuccessfulLogsCount,
      anonymousLogsCount,
      returnedBooksCount,
      notReturnedCount,
      wrongShelfCount,
      latestWrongShelfAlert,
      logsError: libraryLogs.error,
      booksError: books.error,
      switchesError: switches.error,
      lastSyncedAt,
      projectId: books.projectId,
      region: books.region || 'eur3',
    };
  }, [anonymousLogs.data, books, commandsLog, libraryLogs, students, successfulLogs.data, switches, unsuccessfulLogs.data]);

  return {
    collections: {
      [COLLECTION_NAMES.BOOKS]: books,
      [COLLECTION_NAMES.STUDENTS]: students,
      [COLLECTION_NAMES.SWITCHES_CONNECTION]: switches,
      [COLLECTION_NAMES.LIBRARY_LOGS]: libraryLogs,
      [COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL]: successfulLogs,
      [COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL]: unsuccessfulLogs,
      [COLLECTION_NAMES.LIBRARY_LOGS_ANONYMOUS]: anonymousLogs,
      [COLLECTION_NAMES.COMMANDS_LOG]: commandsLog,
    },
    telemetry,
    adminAuth: {
      configured: authStatus.configured,
      sessionTimeoutMinutes: authStatus.sessionTimeoutMinutes,
      isUnlocked: isAdminUnlocked,
      expiresAt: session?.expiresAt || null,
      mutationBusy,
      unlockAdmin,
      lockAdmin,
    },
    actions: {
      createBook,
      updateBook,
      toggleBookActive,
      deleteBook,
      bulkDeleteBooks,
      createStudent,
      updateStudent,
      toggleStudentActive,
      deleteStudent,
      bulkDeleteStudents,
      createSwitch,
      updateSwitch,
      toggleSwitchActive,
      deleteSwitch,
      bulkDeleteSwitches,
      updateLibraryLog,
      deleteLibraryLog,
      bulkDeleteLibraryLogs,
      deleteCommandLog,
      bulkDeleteCommandLogs,
    },
  };
}
