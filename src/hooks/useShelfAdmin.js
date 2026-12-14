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
  validateBookInput,
  validateLibraryLogUpdate,
  validateStudentInput,
} from '../core/schemas.js';
import { useFirestoreCollection } from './useFirestoreCollection.js';

/**
 * Pure React orchestrator hook (DOM-free, React Native compatible) that streams all
 * four ShelfSense Firestore collections in real time and exposes passcode-gated CRUD actions.
 *
 * @param {{ storage?: object, db?: object, adminConfigOverride?: object }} [options]
 */
export function useShelfAdmin(options = {}) {
  const { storage, db = null, adminConfigOverride = null } = options;

  const books = useFirestoreCollection(COLLECTION_NAMES.BOOKS, { db });
  const students = useFirestoreCollection(COLLECTION_NAMES.STUDENTS, { db });
  const libraryLogs = useFirestoreCollection(COLLECTION_NAMES.LIBRARY_LOGS, { db });
  const commandsLog = useFirestoreCollection(COLLECTION_NAMES.COMMANDS_LOG, { db });

  const authStatus = useMemo(
    () => getAdminAuthStatus(adminConfigOverride),
    [adminConfigOverride]
  );

  const [session, setSession] = useState(() => readAdminSession(storage));
  const [mutationBusy, setMutationBusy] = useState(false);

  const isAdminUnlocked = Boolean(session?.unlocked && Date.now() < session.expiresAt);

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
        const check = validateBookInput(input, { requireUid: true });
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
        const check = validateBookInput(input, { requireUid: false });
        if (!check.ok) {
          const firstMsg = Object.values(check.errors)[0];
          const err = new Error(firstMsg || 'Invalid book update.');
          err.fieldErrors = check.errors;
          throw err;
        }
        return books.updateDocument(docId, check.payload);
      }),
    [books, runMutation]
  );

  const toggleBookActive = useCallback(
    (docId, currentActive) =>
      runMutation(() => books.updateDocument(docId, { active: !currentActive })),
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

  // ---- Library Logs CRUD ----
  const updateLibraryLog = useCallback(
    (docId, input) =>
      runMutation(async () => {
        const check = validateLibraryLogUpdate(input);
        if (!check.ok) {
          const firstMsg = Object.values(check.errors)[0];
          const err = new Error(firstMsg || 'Invalid library log update.');
          err.fieldErrors = check.errors;
          throw err;
        }
        return libraryLogs.updateDocument(docId, check.payload);
      }),
    [libraryLogs, runMutation]
  );

  const deleteLibraryLog = useCallback(
    (docId) => runMutation(() => libraryLogs.deleteDocument(docId)),
    [libraryLogs, runMutation]
  );

  const bulkDeleteLibraryLogs = useCallback(
    (docIds) => runMutation(() => libraryLogs.bulkDeleteDocuments(docIds)),
    [libraryLogs, runMutation]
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

    const sortedLogs = [...libraryLogs.data].sort((a, b) =>
      String(b.timestamp || b.id).localeCompare(String(a.timestamp || a.id))
    );
    const latestLog = sortedLogs[0] || null;
    const securityAlertCount = libraryLogs.data.filter(
      (log) => log.eventType === 'SECURITY_ALERT'
    ).length;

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
    const hasError = Boolean(
      books.error || students.error || libraryLogs.error || commandsLog.error
    );
    const isLoading =
      books.loading && students.loading && libraryLogs.loading && commandsLog.loading;
    const isConnected =
      books.isConnected ||
      students.isConnected ||
      libraryLogs.isConnected ||
      commandsLog.isConnected;
    const fromCache =
      books.fromCache &&
      students.fromCache &&
      libraryLogs.fromCache &&
      commandsLog.fromCache;

    const syncedTimes = [
      books.syncedAt,
      students.syncedAt,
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
      errorMessage:
        books.error || students.error || libraryLogs.error || commandsLog.error || null,
      lastSyncedAt,
      projectId: books.projectId,
      region: books.region || 'eur3',
    };
  }, [books, commandsLog, libraryLogs, students]);

  return {
    collections: {
      [COLLECTION_NAMES.BOOKS]: books,
      [COLLECTION_NAMES.STUDENTS]: students,
      [COLLECTION_NAMES.LIBRARY_LOGS]: libraryLogs,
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
      updateLibraryLog,
      deleteLibraryLog,
      bulkDeleteLibraryLogs,
      deleteCommandLog,
      bulkDeleteCommandLogs,
    },
  };
}
