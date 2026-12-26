import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookPlus,
  Check,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  Globe,
  LockOpen,
  Moon,
  Palette,
  Plus,
  ShieldCheck,
  Sun,
  Terminal,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import DataTable from '../components/DataTable.jsx';
import RawDocDrawer from '../components/RawDocDrawer.jsx';
import {
  COLLECTION_COLUMNS,
  COLLECTION_META,
  COLLECTION_NAMES,
  DEFAULT_SWITCH_GPIOS_30PIN,
  DEFAULT_SWITCH_GPIOS_38PIN,
  LIBRARY_EVENT_TYPES,
  MAX_LIMIT_SWITCHES,
  NVS_MAX_UID_LENGTH,
  RETURN_STATUS_TYPES,
  SWITCH_CLI_COMMANDS,
  SWITCH_PULLUP_MODES,
  SWITCH_WIRING_DEFAULT,
  getSwitchPinConstraints,
  isLibraryLogCollection,
  validateNoDuplicateSwitchBookUid,
  validateNoDuplicateSwitchPin,
} from '../core/schemas.js';
import {
  DARK_THEMES,
  DEFAULT_THEME_BY_MODE,
  LIGHT_THEMES,
  THEME_MODES,
  getThemeById,
  getThemesForMode,
} from '../core/themes.js';

const ADMIN_TABS = [
  { id: COLLECTION_NAMES.BOOKS, label: 'Books', keyName: 'book_names' },
  { id: COLLECTION_NAMES.STUDENTS, label: 'Students', keyName: 'student_names' },
  {
    id: COLLECTION_NAMES.SWITCHES_CONNECTION,
    label: 'Switches Connection',
    keyName: 'switches_connection',
  },
  {
    id: COLLECTION_NAMES.LIBRARY_LOGS_SUCCESSFUL,
    label: 'Successful Logs',
    keyName: 'library_logs/records/successful',
  },
  {
    id: COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL,
    label: 'Unsuccessful Logs',
    keyName: 'library_logs/records/unsuccessful',
  },
  {
    id: COLLECTION_NAMES.LIBRARY_LOGS_ANONYMOUS,
    label: 'Anonymous & Alerts',
    keyName: 'library_logs/records/anonymous',
  },
  {
    id: COLLECTION_NAMES.LIBRARY_LOGS,
    label: 'All Library Logs',
    keyName: 'library_logs/records/all',
  },
  { id: COLLECTION_NAMES.COMMANDS_LOG, label: 'Commands Log', keyName: 'commands-log' },
];

export default function DeveloperAdminPanel({
  collections,
  telemetry,
  adminAuth,
  actions,
  onSwitchToCustomer,
  activeThemePref,
  onPreviewTheme,
  globalThemeDefault,
  onPublishGlobalTheme,
}) {
  const [activeTab, setActiveTab] = useState(COLLECTION_NAMES.BOOKS);
  const [inspectedDoc, setInspectedDoc] = useState(null);
  const [toast, setToast] = useState(null);
  const [dismissedAlertId, setDismissedAlertId] = useState(null);
  const [themePanelOpen, setThemePanelOpen] = useState(false);
  const [draftMode, setDraftMode] = useState(
    () => globalThemeDefault?.mode || THEME_MODES.DARK
  );
  const [draftThemeId, setDraftThemeId] = useState(
    () => globalThemeDefault?.themeId || DEFAULT_THEME_BY_MODE[THEME_MODES.DARK]
  );
  const [publishingTheme, setPublishingTheme] = useState(false);

  // Sync draft studio with Firestore global theme updates when panel is collapsed or reloaded
  useEffect(() => {
    if (!themePanelOpen && globalThemeDefault?.mode) {
      setDraftMode(globalThemeDefault.mode);
      setDraftThemeId(
        globalThemeDefault.themeId || DEFAULT_THEME_BY_MODE[globalThemeDefault.mode]
      );
    }
  }, [globalThemeDefault?.mode, globalThemeDefault?.themeId, themePanelOpen]);

  // Add Book Form State
  const [bookFormOpen, setBookFormOpen] = useState(false);
  const [bookForm, setBookForm] = useState({
    uid: '',
    name: '',
    shelf: '1',
    rack: '1',
    slot: '',
    active: true,
  });

  // Add Student Form State
  const [studentFormOpen, setStudentFormOpen] = useState(false);
  const [studentForm, setStudentForm] = useState({
    uid: '',
    name: '',
    active: true,
  });

  // Add Switch Form State (`switches_connection`)
  const [switchFormOpen, setSwitchFormOpen] = useState(false);
  const [boardProfile, setBoardProfile] = useState('38pin');
  const [switchForm, setSwitchForm] = useState({
    docId: 'SW1',
    switchId: '1',
    pin: '32',
    pullup: 'INPUT_PULLUP',
    shelf: '1',
    rack: '1',
    slot: '1',
    bookUID: '',
    wiring: SWITCH_WIRING_DEFAULT,
    active: true,
  });

  // Inline Edit State
  const [editingRowId, setEditingRowId] = useState(null);
  const [editDraft, setEditDraft] = useState({});

  // Delete Confirmation Modal State
  const [deleteTarget, setDeleteTarget] = useState(null); // { mode: 'single' | 'bulk', ids: string[], label: string }

  const toastTimerRef = useRef(null);

  useEffect(
    () => () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    },
    []
  );

  const notify = (type, message) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, message, ts: Date.now() });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4300);
  };

  const activeCollection = collections[activeTab];
  const rows = activeCollection?.data || [];
  const columns = COLLECTION_COLUMNS[activeTab] || [];
  const allSwitches = collections[COLLECTION_NAMES.SWITCHES_CONNECTION]?.data || [];

  const activeWrongShelfAlert = telemetry?.latestWrongShelfAlert || null;
  const wrongShelfCount = telemetry?.wrongShelfCount ?? 0;
  const showWrongShelfBanner = Boolean(
    activeWrongShelfAlert && activeWrongShelfAlert.id !== dismissedAlertId
  );

  // Live duplicate-pin and duplicate-bookUID checks for Add Switch form
  const addSwitchPinDup = useMemo(
    () =>
      validateNoDuplicateSwitchPin(
        switchForm.pin,
        switchForm.active,
        allSwitches,
        switchForm.docId
      ),
    [allSwitches, switchForm.active, switchForm.docId, switchForm.pin]
  );

  const addSwitchBookDup = useMemo(
    () =>
      validateNoDuplicateSwitchBookUid(
        switchForm.bookUID,
        switchForm.active,
        allSwitches,
        switchForm.docId
      ),
    [allSwitches, switchForm.active, switchForm.bookUID, switchForm.docId]
  );

  const editSwitchConflictError = useMemo(() => {
    if (activeTab !== COLLECTION_NAMES.SWITCHES_CONNECTION || !editingRowId) return null;
    const currentId = editingRowId.includes('::')
      ? editingRowId.split('::').pop()
      : editingRowId;
    const pinDup = validateNoDuplicateSwitchPin(
      editDraft.pin,
      Boolean(editDraft.active),
      allSwitches,
      currentId
    );
    if (!pinDup.valid) return pinDup.error;
    const bookDup = validateNoDuplicateSwitchBookUid(
      editDraft.bookUID,
      Boolean(editDraft.active),
      allSwitches,
      currentId
    );
    if (!bookDup.valid) return bookDup.error;
    return null;
  }, [activeTab, allSwitches, editDraft.active, editDraft.bookUID, editDraft.pin, editingRowId]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    setEditingRowId(null);
    setEditDraft({});
    setInspectedDoc(null);
  };

  // ---- Add Book ----
  const handleCreateBook = async (e) => {
    e.preventDefault();
    try {
      const createdId = await actions.createBook({
        uid: bookForm.uid,
        name: bookForm.name,
        shelf: Number(bookForm.shelf),
        rack: Number(bookForm.rack),
        slot: bookForm.slot,
        active: bookForm.active,
      });
      setBookForm({ uid: '', name: '', shelf: '1', rack: '1', slot: '', active: true });
      setBookFormOpen(false);
      notify('success', `Added book "${createdId}" to Firestore book_names.`);
    } catch (err) {
      notify('error', err?.message || 'Failed to add book.');
    }
  };

  // ---- Add Student ----
  const handleCreateStudent = async (e) => {
    e.preventDefault();
    try {
      const createdId = await actions.createStudent({
        uid: studentForm.uid,
        name: studentForm.name,
        active: studentForm.active,
      });
      setStudentForm({ uid: '', name: '', active: true });
      setStudentFormOpen(false);
      notify('success', `Registered student card "${createdId}" in student_names.`);
    } catch (err) {
      notify('error', err?.message || 'Failed to add student.');
    }
  };

  // ---- Add Switch ----
  const handleCreateSwitch = async (e) => {
    e.preventDefault();
    try {
      const createdId = await actions.createSwitch(
        {
          docId: switchForm.docId,
          switchId: Number(switchForm.switchId),
          pin: Number(switchForm.pin),
          pullup: switchForm.pullup,
          shelf: Number(switchForm.shelf),
          rack: Number(switchForm.rack),
          slot: Number(switchForm.slot),
          bookUID: switchForm.bookUID,
          wiring: switchForm.wiring,
          active: switchForm.active,
        },
        { boardType: boardProfile }
      );
      notify('success', `Configured switch "${createdId}" in Firestore switches_connection.`);
      setSwitchFormOpen(false);
    } catch (err) {
      notify('error', err?.message || 'Failed to add switch configuration.');
    }
  };

  // ---- Inline Edit Start & Save ----
  const handleStartEdit = (row) => {
    const rowKey = row._collectionPath ? `${row._collectionPath}::${row.id}` : row.id;
    setEditingRowId(rowKey);
    if (activeTab === COLLECTION_NAMES.BOOKS) {
      setEditDraft({
        name: row.name,
        shelf: String(row.shelf ?? 1),
        rack: String(row.rack ?? 1),
        slot: row.slot ? String(row.slot) : '',
        active: Boolean(row.active),
      });
    } else if (activeTab === COLLECTION_NAMES.STUDENTS) {
      setEditDraft({
        name: row.name,
        active: Boolean(row.active),
      });
    } else if (activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION) {
      setEditDraft({
        switchId: String(row.switchId ?? 1),
        pin: row.pin !== null && row.pin !== undefined ? String(row.pin) : '',
        pullup: row.pullup ?? 'INPUT_PULLUP',
        shelf: String(row.shelf ?? 1),
        rack: String(row.rack ?? 1),
        slot: String(row.slot ?? 1),
        bookUID: row.bookUID ?? '',
        wiring: row.wiring ?? SWITCH_WIRING_DEFAULT,
        active: Boolean(row.active),
      });
    } else if (isLibraryLogCollection(activeTab)) {
      setEditDraft({
        eventType: row.eventType,
        action: row.action ?? '',
        returnStatus: row.returnStatus ?? 'N/A',
        statusNote: row.statusNote,
      });
    }
  };

  const handleSaveEdit = async (row) => {
    try {
      if (activeTab === COLLECTION_NAMES.BOOKS) {
        await actions.updateBook(row.id, {
          name: editDraft.name,
          shelf: Number(editDraft.shelf),
          rack: Number(editDraft.rack),
          slot: editDraft.slot,
          active: Boolean(editDraft.active),
        });
      } else if (activeTab === COLLECTION_NAMES.STUDENTS) {
        await actions.updateStudent(row.id, {
          name: editDraft.name,
          active: Boolean(editDraft.active),
        });
      } else if (activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION) {
        await actions.updateSwitch(
          row.id,
          {
            switchId: Number(editDraft.switchId),
            pin: Number(editDraft.pin),
            pullup: editDraft.pullup,
            shelf: Number(editDraft.shelf),
            rack: Number(editDraft.rack),
            slot: Number(editDraft.slot),
            bookUID: editDraft.bookUID,
            wiring: editDraft.wiring,
            active: Boolean(editDraft.active),
          },
          { boardType: boardProfile }
        );
      } else if (isLibraryLogCollection(activeTab)) {
        await actions.updateLibraryLog(
          row.id,
          {
            eventType: editDraft.eventType,
            action: editDraft.action,
            returnStatus: editDraft.returnStatus,
            statusNote: editDraft.statusNote,
          },
          row._collectionPath || activeTab
        );
      }
      setEditingRowId(null);
      setEditDraft({});
      notify('success', `Updated document "${row.id}" in ${row._collectionPath || activeTab}.`);
    } catch (err) {
      notify('error', err?.message || 'Failed to save changes.');
    }
  };

  // ---- One-Click Active Toggle ----
  const handleToggleActive = async (row) => {
    try {
      if (activeTab === COLLECTION_NAMES.BOOKS) {
        await actions.toggleBookActive(row.id, row.active);
        notify('success', `Book "${row.id}" active set to ${!row.active}.`);
      } else if (activeTab === COLLECTION_NAMES.STUDENTS) {
        await actions.toggleStudentActive(row.id, row.active);
        notify('success', `Student "${row.id}" active set to ${!row.active}.`);
      } else if (activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION) {
        await actions.toggleSwitchActive(row.id, row.active);
        notify('success', `Switch "${row.id}" active set to ${!row.active}.`);
      }
    } catch (err) {
      notify('error', err?.message || 'Failed to toggle active state.');
    }
  };

  // ---- Delete / Bulk Delete ----
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      const { mode, ids, rows: targetRows } = deleteTarget;
      if (activeTab === COLLECTION_NAMES.BOOKS) {
        if (mode === 'single') await actions.deleteBook(ids[0]);
        else await actions.bulkDeleteBooks(ids);
      } else if (activeTab === COLLECTION_NAMES.STUDENTS) {
        if (mode === 'single') await actions.deleteStudent(ids[0]);
        else await actions.bulkDeleteStudents(ids);
      } else if (activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION) {
        if (mode === 'single') await actions.deleteSwitch(ids[0]);
        else await actions.bulkDeleteSwitches(ids);
      } else if (isLibraryLogCollection(activeTab)) {
        if (mode === 'single') {
          await actions.deleteLibraryLog(
            ids[0],
            targetRows?.[0]?._collectionPath || activeTab
          );
        } else {
          await actions.bulkDeleteLibraryLogs(targetRows || ids, activeTab);
        }
      } else if (activeTab === COLLECTION_NAMES.COMMANDS_LOG) {
        if (mode === 'single') await actions.deleteCommandLog(ids[0]);
        else await actions.bulkDeleteCommandLogs(ids);
      }

      notify(
        'success',
        mode === 'single'
          ? `Deleted "${ids[0]}" from ${activeTab}.`
          : `Deleted ${ids.length} documents from ${activeTab}.`
      );
      setDeleteTarget(null);
      if (editingRowId) {
        const rawEditId = editingRowId.includes('::')
          ? editingRowId.split('::').pop()
          : editingRowId;
        if (ids.includes(editingRowId) || ids.includes(rawEditId)) {
          setEditingRowId(null);
          setEditDraft({});
        }
      }
    } catch (err) {
      notify('error', err?.message || 'Delete operation failed.');
    }
  };

  // ---- Inline Edit Cell Renderer ----
  const renderEditCells = (row, visibleColumns) => {
    return (
      <>
        <td className="px-3 py-2.5 text-slate-500 font-mono text-[10px]">EDIT</td>
        {visibleColumns.map((col) => {
          if (col.key === 'id') {
            return (
              <td key={col.key} className="px-4 py-2.5 font-mono text-xs text-cyan-200">
                {row.id}
              </td>
            );
          }
          if (activeTab === COLLECTION_NAMES.BOOKS && col.key === 'name') {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <input
                  type="text"
                  value={editDraft.name ?? ''}
                  onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))}
                  className="w-full min-w-[180px] rounded-lg bg-black/60 border border-cyan-400/50 px-2.5 py-1 text-xs text-white focus:outline-none"
                />
              </td>
            );
          }
          if (activeTab === COLLECTION_NAMES.BOOKS && (col.key === 'rack' || col.key === 'shelf')) {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={editDraft[col.key] ?? 1}
                  onChange={(e) => setEditDraft((d) => ({ ...d, [col.key]: e.target.value }))}
                  className="w-20 rounded-lg bg-black/60 border border-cyan-400/50 px-2 py-1 font-mono text-xs text-white focus:outline-none"
                />
              </td>
            );
          }
          if (activeTab === COLLECTION_NAMES.BOOKS && col.key === 'slot') {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <select
                  aria-label="Edit book slot"
                  value={editDraft.slot ?? ''}
                  onChange={(e) => setEditDraft((d) => ({ ...d, slot: e.target.value }))}
                  className="w-24 rounded-lg bg-black/60 border border-cyan-400/50 px-2 py-1 font-mono text-xs text-white focus:outline-none"
                >
                  <option value="">Auto</option>
                  <option value="1">Slot #1</option>
                  <option value="2">Slot #2</option>
                  <option value="3">Slot #3</option>
                </select>
              </td>
            );
          }
          if (activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION && col.key === 'switchId') {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <input
                  type="number"
                  min={1}
                  max={MAX_LIMIT_SWITCHES}
                  value={editDraft.switchId ?? 1}
                  onChange={(e) => setEditDraft((d) => ({ ...d, switchId: e.target.value }))}
                  className="w-16 rounded-lg bg-black/60 border border-cyan-400/50 px-2 py-1 font-mono text-xs text-white focus:outline-none"
                />
              </td>
            );
          }
          if (activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION && col.key === 'pin') {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <input
                  type="number"
                  min={0}
                  max={39}
                  value={editDraft.pin ?? ''}
                  onChange={(e) => {
                    const nextPin = e.target.value;
                    if (String(nextPin).trim() === '') {
                      setEditDraft((d) => ({ ...d, pin: nextPin }));
                      return;
                    }
                    const c = getSwitchPinConstraints(Number(nextPin), { boardType: boardProfile });
                    setEditDraft((d) => ({
                      ...d,
                      pin: nextPin,
                      pullup: c.requiredPullup || d.pullup,
                    }));
                  }}
                  className="w-20 rounded-lg bg-black/60 border border-cyan-400/50 px-2 py-1 font-mono text-xs text-white focus:outline-none"
                />
              </td>
            );
          }
          if (activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION && col.key === 'pullup') {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <select
                  value={editDraft.pullup ?? 'INPUT_PULLUP'}
                  onChange={(e) => setEditDraft((d) => ({ ...d, pullup: e.target.value }))}
                  className="w-36 rounded-lg bg-black/60 border border-cyan-400/50 px-2 py-1 font-mono text-xs text-white focus:outline-none"
                >
                  {SWITCH_PULLUP_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </td>
            );
          }
          if (
            activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION &&
            (col.key === 'shelf' || col.key === 'rack')
          ) {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <input
                  type="number"
                  min={1}
                  max={2}
                  value={editDraft[col.key] ?? 1}
                  onChange={(e) => setEditDraft((d) => ({ ...d, [col.key]: e.target.value }))}
                  className="w-16 rounded-lg bg-black/60 border border-cyan-400/50 px-2 py-1 font-mono text-xs text-white focus:outline-none"
                />
              </td>
            );
          }
          if (activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION && col.key === 'slot') {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <select
                  value={editDraft.slot ?? '1'}
                  onChange={(e) => setEditDraft((d) => ({ ...d, slot: e.target.value }))}
                  className="w-24 rounded-lg bg-black/60 border border-cyan-400/50 px-2 py-1 font-mono text-xs text-white focus:outline-none"
                >
                  <option value="1">Slot #1</option>
                  <option value="2">Slot #2</option>
                  <option value="3">Slot #3</option>
                </select>
              </td>
            );
          }
          if (activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION && col.key === 'bookUID') {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <input
                  type="text"
                  placeholder="Auto (optional)"
                  value={editDraft.bookUID ?? ''}
                  onChange={(e) =>
                    setEditDraft((d) => ({ ...d, bookUID: e.target.value.toUpperCase() }))
                  }
                  className="w-36 rounded-lg bg-black/60 border border-cyan-400/50 px-2.5 py-1 font-mono text-xs text-white focus:outline-none"
                />
              </td>
            );
          }
          if (activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION && col.key === 'wiring') {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <input
                  type="text"
                  value={editDraft.wiring ?? SWITCH_WIRING_DEFAULT}
                  onChange={(e) => setEditDraft((d) => ({ ...d, wiring: e.target.value }))}
                  className="w-40 rounded-lg bg-black/60 border border-cyan-400/50 px-2.5 py-1 font-mono text-xs text-white focus:outline-none"
                />
              </td>
            );
          }
          if (activeTab === COLLECTION_NAMES.STUDENTS && col.key === 'name') {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <input
                  type="text"
                  value={editDraft.name ?? ''}
                  onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))}
                  className="w-full min-w-[160px] rounded-lg bg-black/60 border border-cyan-400/50 px-2.5 py-1 text-xs text-white focus:outline-none"
                />
              </td>
            );
          }
          if (col.key === 'active') {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => setEditDraft((d) => ({ ...d, active: !d.active }))}
                  className={`rounded-full px-3 py-1 font-mono text-[11px] font-semibold border ${
                    editDraft.active
                      ? 'bg-emerald-400/20 border-emerald-400/40 text-emerald-200'
                      : 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                  }`}
                >
                  {editDraft.active ? 'true' : 'false'}
                </button>
              </td>
            );
          }
          if (isLibraryLogCollection(activeTab) && col.key === 'eventType') {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <input
                  type="text"
                  list="library-event-types"
                  value={editDraft.eventType ?? ''}
                  onChange={(e) => setEditDraft((d) => ({ ...d, eventType: e.target.value }))}
                  className="w-44 rounded-lg bg-black/60 border border-cyan-400/50 px-2.5 py-1 font-mono text-xs text-white focus:outline-none"
                />
                <datalist id="library-event-types">
                  {LIBRARY_EVENT_TYPES.map((evt) => (
                    <option key={evt} value={evt} />
                  ))}
                </datalist>
              </td>
            );
          }
          if (isLibraryLogCollection(activeTab) && col.key === 'action') {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <input
                  type="text"
                  value={editDraft.action ?? ''}
                  onChange={(e) => setEditDraft((d) => ({ ...d, action: e.target.value }))}
                  className="w-full min-w-[180px] rounded-lg bg-black/60 border border-cyan-400/50 px-2.5 py-1 text-xs text-white focus:outline-none"
                />
              </td>
            );
          }
          if (isLibraryLogCollection(activeTab) && col.key === 'returnStatus') {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <select
                  value={editDraft.returnStatus ?? 'N/A'}
                  onChange={(e) => setEditDraft((d) => ({ ...d, returnStatus: e.target.value }))}
                  className="w-44 rounded-lg bg-black/60 border border-cyan-400/50 px-2 py-1 font-mono text-xs text-white focus:outline-none"
                >
                  {RETURN_STATUS_TYPES.map((rs) => (
                    <option key={rs} value={rs}>
                      {rs}
                    </option>
                  ))}
                </select>
              </td>
            );
          }
          if (isLibraryLogCollection(activeTab) && col.key === 'statusNote') {
            return (
              <td key={col.key} className="px-4 py-2.5">
                <input
                  type="text"
                  value={editDraft.statusNote ?? ''}
                  onChange={(e) => setEditDraft((d) => ({ ...d, statusNote: e.target.value }))}
                  className="w-full min-w-[220px] rounded-lg bg-black/60 border border-cyan-400/50 px-2.5 py-1 text-xs text-white focus:outline-none"
                />
              </td>
            );
          }
          return (
            <td key={col.key} className="px-4 py-2.5 font-mono text-xs text-slate-400">
              {String(row[col.key] ?? '—')}
            </td>
          );
        })}
        <td className="px-4 py-2.5 text-right whitespace-nowrap">
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled={adminAuth.mutationBusy}
              onClick={() => handleSaveEdit(row)}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-400/20 border border-emerald-400/40 px-2.5 py-1 text-xs font-semibold text-emerald-200 hover:bg-emerald-400/30 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              Save
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingRowId(null);
                setEditDraft({});
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 border border-white/15 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/15"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>
          </div>
        </td>
      </>
    );
  };

  const defaultSort = useMemo(() => {
    if (isLibraryLogCollection(activeTab) || activeTab === COLLECTION_NAMES.COMMANDS_LOG) {
      return [{ key: 'timestamp', direction: 'desc' }];
    }
    if (activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION) {
      return [{ key: 'switchId', direction: 'asc' }];
    }
    if (activeTab === COLLECTION_NAMES.BOOKS) {
      return [
        { key: 'rack', direction: 'asc' },
        { key: 'shelf', direction: 'asc' },
      ];
    }
    return [{ key: 'name', direction: 'asc' }];
  }, [activeTab]);

  const activeMeta = COLLECTION_META[activeTab];
  const currentDefaultTheme = getThemeById(
    globalThemeDefault?.mode || THEME_MODES.DARK,
    globalThemeDefault?.themeId
  );
  const draftThemes = getThemesForMode(draftMode);

  const handlePublishGlobalTheme = async () => {
    if (!onPublishGlobalTheme) return;
    setPublishingTheme(true);
    try {
      const saved = await onPublishGlobalTheme(draftMode, draftThemeId);
      const chosen = getThemeById(saved.mode, saved.themeId);
      notify(
        'success',
        `Global default theme set to ${saved.mode === THEME_MODES.LIGHT ? 'Light' : 'Dark'} • ${chosen.name} for all visitors.`
      );
    } catch (err) {
      notify(
        'error',
        err?.message?.includes('permission')
          ? 'Firestore denied writing to site_settings/theme. Allow read/write on site_settings/{docId} in Firestore Rules.'
          : err?.message || 'Failed to save global default theme.'
      );
    } finally {
      setPublishingTheme(false);
    }
  };

  return (
    <main className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 pt-24 sm:pt-28 pb-20 space-y-6">
      {/* Top Admin Control Header Bar */}
      <section className="liquid-glass rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 border border-emerald-400/35 px-3 py-1 font-mono text-[11px] font-bold tracking-wider text-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              ADMIN WRITE MODE UNLOCKED
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              Project: <strong className="text-cyan-200">{telemetry.projectId || 'shelf-sense-f86ba'}</strong> ({telemetry.region})
            </span>
            {adminAuth.expiresAt && (
              <span className="font-mono text-[11px] text-slate-400">
                • Expires {new Date(adminAuth.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            ShelfSense Developer Control Panel
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Real-time Cloud Firestore <code className="font-mono text-cyan-300">onSnapshot</code>{' '}
            CRUD workspace across hardware, switch GPIO maps, and split log subcollections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setDraftMode(globalThemeDefault?.mode || THEME_MODES.DARK);
              setDraftThemeId(
                globalThemeDefault?.themeId || DEFAULT_THEME_BY_MODE[THEME_MODES.DARK]
              );
              setThemePanelOpen((v) => !v);
            }}
            className="liquid-glass-pill inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white hover:bg-white/15 transition-colors"
          >
            <Palette className="h-4 w-4 text-cyan-300" />
            <span>Default Theme</span>
          </button>

          <button
            type="button"
            onClick={onSwitchToCustomer}
            className="liquid-glass-pill inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white hover:bg-white/15 transition-colors"
          >
            <Eye className="h-4 w-4 text-cyan-300" />
            <span>Switch to Customer View</span>
          </button>

          <button
            type="button"
            onClick={adminAuth.lockAdmin}
            className="inline-flex items-center gap-2 rounded-full bg-rose-500/20 border border-rose-400/40 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 transition-colors"
          >
            <LockOpen className="h-4 w-4" />
            <span>Lock Admin Session</span>
          </button>
        </div>
      </section>

      {/* Live Wrong-Shelf Alert Banner (dismissible per alert ID) */}
      {showWrongShelfBanner && (
        <section
          role="alert"
          aria-live="assertive"
          className="rounded-2xl border border-rose-400/60 bg-rose-500/20 px-4 sm:px-5 py-4 text-rose-100 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-500/30 border border-rose-300/50 text-rose-200 animate-pulse">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-rose-500/35 border border-rose-300/55 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                  LIVE WRONG-SHELF ALERT
                </span>
                <span className="font-mono text-[11px] text-rose-200">
                  BOOK_WRONG_SHELF • {wrongShelfCount} total in unsuccessful
                </span>
              </div>
              <p className="text-sm font-bold text-white">
                &ldquo;{activeWrongShelfAlert.bookTitle || activeWrongShelfAlert.bookUID || 'Scanned Book'}&rdquo; placed on wrong slot — belongs on{' '}
                <span className="font-mono text-emerald-200">
                  Shelf {activeWrongShelfAlert.shelf ?? '—'} • Rack {activeWrongShelfAlert.rack ?? '—'}
                </span>
              </p>
              <p className="text-xs text-rose-100/90">
                Patron: <strong className="text-white">{activeWrongShelfAlert.studentName || 'Student'}</strong>
                {activeWrongShelfAlert.switchInfo && activeWrongShelfAlert.switchInfo !== 'None'
                  ? ` • ${activeWrongShelfAlert.switchInfo}`
                  : ''}
                {activeWrongShelfAlert.timestamp ? ` • ${activeWrongShelfAlert.timestamp}` : ''}
                {activeWrongShelfAlert.statusNote ? ` — ${activeWrongShelfAlert.statusNote}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleTabChange(COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL)}
              className="rounded-full bg-white/15 border border-white/25 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/25 transition-colors"
            >
              View Logs
            </button>
            <button
              type="button"
              onClick={() => setDismissedAlertId(activeWrongShelfAlert.id)}
              aria-label="Dismiss wrong-shelf alert"
              className="rounded-full bg-black/30 border border-rose-300/35 p-1.5 text-rose-200 hover:text-white hover:bg-black/50 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* Firestore Error Alert */}
      {(activeCollection?.error || telemetry.hasError) && (
        <div className="rounded-2xl border border-rose-400/45 bg-rose-500/15 px-4 py-3 text-xs sm:text-sm text-rose-200 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300 mt-0.5" />
          <div>
            <p className="font-semibold">
              Firestore Error ({activeTab}): {activeCollection?.error || telemetry.errorMessage}
            </p>
            <p className="text-xs text-rose-100/80 mt-0.5">
              {activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION ? (
                <>
                  Add <code className="font-mono text-white">match /switches_connection/&#123;switchId&#125; &#123; allow read, write: if true; &#125;</code> in Firebase Console → Firestore Rules for{' '}
                  <code className="font-mono text-white">{telemetry.projectId || 'shelf-sense-f86ba'}</code>.
                </>
              ) : isLibraryLogCollection(activeTab) ? (
                <>
                  Ensure <code className="font-mono text-white">match /library_logs/&#123;document=**&#125; &#123; allow read, write: if true; &#125;</code> is enabled in Firebase Console → Firestore Rules.
                </>
              ) : (
                <>
                  Check Firebase Console → Firestore Database → Rules for project{' '}
                  <code className="font-mono text-white">{telemetry.projectId || 'shelf-sense-f86ba'}</code>.
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Live Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`liquid-glass-strong rounded-2xl px-4 py-3 flex items-center justify-between gap-3 border ${
            toast.type === 'success'
              ? 'border-emerald-400/45 text-emerald-200'
              : 'border-rose-400/45 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-rose-300 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Global Default Theme For All Visitors Studio */}
      {themePanelOpen && (
        <section className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-400/15 border border-cyan-300/30 text-cyan-300">
                <Globe className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white">
                  Default Theme for All Visitors
                </h2>
                <p className="text-xs text-slate-400">
                  Saved in Firestore (<code className="font-mono text-cyan-300">site_settings/theme</code>). Global default:{' '}
                  <strong className="text-white">
                    {globalThemeDefault?.mode === THEME_MODES.LIGHT ? 'Light' : 'Dark'} • {currentDefaultTheme.name}
                  </strong>
                  {activeThemePref && (
                    <span className="ml-2 text-cyan-300">
                      • Previewing:{' '}
                      {activeThemePref.mode === THEME_MODES.LIGHT ? 'Light' : 'Dark'} •{' '}
                      {getThemeById(activeThemePref.mode, activeThemePref.themeId).name}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onPreviewTheme && (
                <button
                  type="button"
                  onClick={() => onPreviewTheme(draftMode, draftThemeId)}
                  className="liquid-glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 transition-colors"
                >
                  <Eye className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Preview Live</span>
                </button>
              )}
              <button
                type="button"
                disabled={publishingTheme}
                onClick={handlePublishGlobalTheme}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-slate-950 bg-gradient-to-r from-[#00f0ff] to-[#34d399] hover:brightness-110 disabled:opacity-50 transition-all shadow-cyan-pulse"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{publishingTheme ? 'Saving...' : 'Set Default for All'}</span>
              </button>
              <button
                type="button"
                onClick={() => setThemePanelOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 max-w-xs p-1 rounded-2xl bg-black/35 border border-white/10">
            <button
              type="button"
              onClick={() => {
                setDraftMode(THEME_MODES.DARK);
                const nextId = DEFAULT_THEME_BY_MODE[THEME_MODES.DARK];
                setDraftThemeId(nextId);
                if (onPreviewTheme) onPreviewTheme(THEME_MODES.DARK, nextId);
              }}
              className={`inline-flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition-all ${
                draftMode === THEME_MODES.DARK
                  ? 'bg-gradient-to-r from-[#00f0ff]/25 to-[#34d399]/20 border border-cyan-300/50 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Moon className="h-3.5 w-3.5 text-cyan-300" />
              <span>Dark ({DARK_THEMES.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setDraftMode(THEME_MODES.LIGHT);
                const nextId = DEFAULT_THEME_BY_MODE[THEME_MODES.LIGHT];
                setDraftThemeId(nextId);
                if (onPreviewTheme) onPreviewTheme(THEME_MODES.LIGHT, nextId);
              }}
              className={`inline-flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold transition-all ${
                draftMode === THEME_MODES.LIGHT
                  ? 'bg-gradient-to-r from-[#00f0ff]/25 to-[#34d399]/20 border border-cyan-300/50 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sun className="h-3.5 w-3.5 text-amber-300" />
              <span>Light ({LIGHT_THEMES.length})</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {draftThemes.map((t) => {
              const selected = t.id === draftThemeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setDraftThemeId(t.id);
                    if (onPreviewTheme) onPreviewTheme(draftMode, t.id);
                  }}
                  className={`text-left rounded-xl border p-2.5 transition-all ${
                    selected
                      ? 'border-cyan-300 bg-cyan-400/15 shadow-cyan-pulse'
                      : 'border-white/10 bg-black/30 hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      <span className="h-3.5 w-3.5 rounded-full border border-white/25" style={{ backgroundColor: t.bg }} />
                      <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: t.accent }} />
                      <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: t.accent2 }} />
                    </div>
                    {selected && <Check className="h-3 w-3 text-cyan-300" />}
                  </div>
                  <p className="mt-1.5 text-[11px] font-semibold text-white truncate">{t.name}</p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Collection Switcher Tabs with Live Document Badges */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {ADMIN_TABS.map((tab) => {
          const colState = collections[tab.id];
          const count = colState?.data?.length ?? 0;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={`text-left rounded-2xl p-4 transition-all border ${
                active
                  ? 'liquid-glass border-cyan-300/55 shadow-cyan-pulse'
                  : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-cyan-300">{tab.keyName}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                    active
                      ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-300/40'
                      : 'bg-black/40 text-slate-300 border border-white/10'
                  }`}
                >
                  {colState?.loading ? '…' : count}
                </span>
              </div>
              <p className="mt-1.5 text-sm sm:text-base font-bold text-white">{tab.label}</p>
              {tab.id === COLLECTION_NAMES.LIBRARY_LOGS_UNSUCCESSFUL && (
                <p className="mt-1 font-mono text-[10px] text-rose-300">
                  {wrongShelfCount} wrong-shelf {wrongShelfCount === 1 ? 'alert' : 'alerts'}
                </p>
              )}
            </button>
          );
        })}
      </section>

      {/* Main Collection Workspace Card */}
      <section className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-cyan-400/15 border border-cyan-300/30 text-cyan-300">
              {activeTab === COLLECTION_NAMES.COMMANDS_LOG ? (
                <Terminal className="h-5 w-5" />
              ) : (
                <Database className="h-5 w-5" />
              )}
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white">
                {activeMeta.title}{' '}
                <code className="font-mono text-xs text-cyan-300 font-normal">
                  ({activeTab})
                </code>
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">{activeMeta.description}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === COLLECTION_NAMES.BOOKS && (
              <button
                type="button"
                onClick={() => setBookFormOpen((v) => !v)}
                className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-slate-950 bg-gradient-to-r from-[#00f0ff] to-[#34d399] hover:brightness-110 transition-all shadow-cyan-pulse"
              >
                <BookPlus className="h-4 w-4" />
                <span>{bookFormOpen ? 'Close Add Book' : 'Add Book'}</span>
              </button>
            )}

            {activeTab === COLLECTION_NAMES.STUDENTS && (
              <button
                type="button"
                onClick={() => setStudentFormOpen((v) => !v)}
                className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-slate-950 bg-gradient-to-r from-[#00f0ff] to-[#34d399] hover:brightness-110 transition-all shadow-cyan-pulse"
              >
                <UserPlus className="h-4 w-4" />
                <span>{studentFormOpen ? 'Close Add Student' : 'Add Student'}</span>
              </button>
            )}

            {activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="ESP32 Board Profile"
                  value={boardProfile}
                  onChange={(e) => setBoardProfile(e.target.value)}
                  className="rounded-full bg-black/50 border border-white/15 px-3 py-2 font-mono text-[11px] text-cyan-200 focus:outline-none focus:border-cyan-400"
                >
                  <option value="38pin">38-pin ESP32 (SW1–16 • Strip GPIO 13)</option>
                  <option value="30pin">30-pin ESP32 (SW1–16 • Strip GPIO 2)</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSwitchFormOpen((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-slate-950 bg-gradient-to-r from-[#00f0ff] to-[#34d399] hover:brightness-110 transition-all shadow-cyan-pulse"
                >
                  <Plus className="h-4 w-4" />
                  <span>{switchFormOpen ? 'Close Switch Form' : 'Add Switch'}</span>
                </button>
              </div>
            )}

            {activeTab === COLLECTION_NAMES.COMMANDS_LOG && (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] border border-white/15 px-3 py-1.5 font-mono text-[11px] text-emerald-300">
                <Cpu className="h-3.5 w-3.5" />
                <span>
                  CLI: {SWITCH_CLI_COMMANDS.join(', ')} • Click JSON for state diff
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Hardware Pin & Pull-Up Safety Notes for `switches_connection` */}
        {activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION && (
          <div className="rounded-2xl border border-cyan-400/25 bg-cyan-500/[0.07] p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                ESP32 Limit-Switch Wiring &amp; Pull-Up Rules ({boardProfile === '38pin' ? '38-Pin Active' : '30-Pin'} • SW1–SW16 Cap • Hardware SW1–SW4 • 2-in-Series C+NO)
              </span>
              <span className="font-mono text-[10px] text-emerald-300">
                15s auto-sync (odd cycles / 30s: S+B+SW; even cycles: students only)
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs text-slate-300">
              <div className="rounded-xl bg-black/35 border border-white/10 p-2.5">
                <strong className="text-amber-200 font-mono">GPIOs 34, 35, 36, 39:</strong> Input-only pins force{' '}
                <code className="font-mono text-amber-300">pullup = &quot;INPUT&quot;</code> with an external 10kΩ pull-up to 3.3V.
              </div>
              <div className="rounded-xl bg-black/35 border border-white/10 p-2.5">
                <strong className="text-emerald-200 font-mono">GPIO 12 &amp; .h Fallback:</strong> Stay{' '}
                <code className="font-mono text-emerald-300">&quot;INPUT_PULLUP&quot;</code>. 2-pass resolution uses safe <code className="font-mono text-cyan-200">.h</code> baseline when Firestore pins are missing, unsafe, or duplicated.
              </div>
              <div className="rounded-xl bg-black/35 border border-white/10 p-2.5">
                <strong className="text-rose-200 font-mono">Blocked Pins:</strong> 0, 1, 3, 4, 5, 6–11, 18–27, 28–31, 37, 38 + Strip (
                <code className="font-mono text-white">{boardProfile === '38pin' ? 'GPIO 13' : 'GPIO 2'}</code>).
              </div>
            </div>
            <p className="font-mono text-[10px] text-slate-400">
              Diff-only offline NVS writes preserve Flash wear. Serial CLI: <code className="text-emerald-300">nvs update</code> (diff-only sync of all 3 collections), <code className="text-emerald-300">time now</code> (replaces removed 30s clock broadcast), <code className="text-cyan-300">uptsw</code>, <code className="text-cyan-300">romsw</code>, <code className="text-cyan-300">testswitches</code>.
            </p>
          </div>
        )}

        {/* Inline Edit Conflict Guard Banner for `switches_connection` */}
        {activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION && editSwitchConflictError && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-400/45 bg-rose-500/15 px-4 py-2.5 font-mono text-xs text-rose-200 flex items-center gap-2"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-300" />
            <span>{editSwitchConflictError}</span>
          </div>
        )}

        {/* Add Switch Drawer / Bar */}
        {activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION && switchFormOpen && (
          <form
            onSubmit={handleCreateSwitch}
            className="rounded-2xl bg-black/45 border border-cyan-300/30 p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Configure Limit Switch Slot (`switches_connection` • Doc ID SW1–SW{MAX_LIMIT_SWITCHES})
              </span>
              <button
                type="button"
                onClick={() => setSwitchFormOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {(() => {
              const trimmedPin = String(switchForm.pin ?? '').trim();
              if (!trimmedPin) return null;
              const pinCheck = getSwitchPinConstraints(Number(trimmedPin), {
                boardType: boardProfile,
              });
              if (pinCheck.reason) {
                return (
                  <p
                    className={`rounded-xl px-3 py-2 font-mono text-[11px] border ${
                      pinCheck.allowed
                        ? 'bg-amber-400/10 border-amber-400/30 text-amber-200'
                        : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                    }`}
                  >
                    {pinCheck.reason}
                  </p>
                );
              }
              return null;
            })()}

            {!addSwitchPinDup.valid && (
              <p
                role="alert"
                className="rounded-xl px-3 py-2 font-mono text-[11px] border bg-rose-500/15 border-rose-400/35 text-rose-200"
              >
                {addSwitchPinDup.error}
              </p>
            )}

            {!addSwitchBookDup.valid && (
              <p
                role="alert"
                className="rounded-xl px-3 py-2 font-mono text-[11px] border bg-rose-500/15 border-rose-400/35 text-rose-200"
              >
                {addSwitchBookDup.error}
              </p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-2">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Doc ID (SW1–SW{MAX_LIMIT_SWITCHES})
                </label>
                <input
                  type="text"
                  required
                  placeholder="SW1"
                  value={switchForm.docId}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    const numMatch = val.match(/^SW(\d+)/);
                    setSwitchForm((f) => ({
                      ...f,
                      docId: val,
                      switchId: numMatch ? numMatch[1] : f.switchId,
                    }));
                  }}
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="lg:col-span-1">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  ID #
                </label>
                <input
                  type="number"
                  min={1}
                  max={MAX_LIMIT_SWITCHES}
                  required
                  value={switchForm.switchId}
                  onChange={(e) => setSwitchForm((f) => ({ ...f, switchId: e.target.value }))}
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="lg:col-span-1">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  GPIO Pin
                </label>
                <input
                  type="number"
                  min={0}
                  max={39}
                  list="safe-switch-gpios"
                  required
                  value={switchForm.pin}
                  onChange={(e) => {
                    const nextPin = e.target.value;
                    if (String(nextPin).trim() === '') {
                      setSwitchForm((f) => ({ ...f, pin: nextPin }));
                      return;
                    }
                    const c = getSwitchPinConstraints(Number(nextPin), { boardType: boardProfile });
                    setSwitchForm((f) => ({
                      ...f,
                      pin: nextPin,
                      pullup: c.requiredPullup || f.pullup,
                    }));
                  }}
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                />
                <datalist id="safe-switch-gpios">
                  {(boardProfile === '38pin'
                    ? DEFAULT_SWITCH_GPIOS_38PIN
                    : DEFAULT_SWITCH_GPIOS_30PIN
                  ).map((g) => (
                    <option key={g} value={g} />
                  ))}
                </datalist>
              </div>

              <div className="lg:col-span-2">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Pull-Up Mode
                </label>
                <select
                  value={switchForm.pullup}
                  onChange={(e) => setSwitchForm((f) => ({ ...f, pullup: e.target.value }))}
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-2.5 py-2 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                >
                  {SWITCH_PULLUP_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-1">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Shelf
                </label>
                <select
                  value={switchForm.shelf}
                  onChange={(e) => setSwitchForm((f) => ({ ...f, shelf: e.target.value }))}
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-2 py-2 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value="1">1 (L)</option>
                  <option value="2">2 (R)</option>
                </select>
              </div>

              <div className="lg:col-span-1">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Rack
                </label>
                <select
                  value={switchForm.rack}
                  onChange={(e) => setSwitchForm((f) => ({ ...f, rack: e.target.value }))}
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-2 py-2 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value="1">1 (B)</option>
                  <option value="2">2 (T)</option>
                </select>
              </div>

              <div className="lg:col-span-1">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Slot
                </label>
                <select
                  value={switchForm.slot}
                  onChange={(e) => setSwitchForm((f) => ({ ...f, slot: e.target.value }))}
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-2 py-2 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value="1">1</option>
                  <option value="2">2</option>
                  <option value="3">3</option>
                </select>
              </div>

              <div className="lg:col-span-2">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Pinned Book UID (Opt)
                </label>
                <input
                  type="text"
                  placeholder="Blank = auto"
                  value={switchForm.bookUID}
                  onChange={(e) =>
                    setSwitchForm((f) => ({ ...f, bookUID: e.target.value.toUpperCase() }))
                  }
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="lg:col-span-1">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Active
                </label>
                <button
                  type="button"
                  onClick={() => setSwitchForm((f) => ({ ...f, active: !f.active }))}
                  className={`w-full rounded-xl px-2.5 py-2 font-mono text-xs font-semibold border ${
                    switchForm.active
                      ? 'bg-emerald-400/20 border-emerald-400/40 text-emerald-200'
                      : 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                  }`}
                >
                  {switchForm.active ? 'true' : 'false'}
                </button>
              </div>
            </div>

            <p className="font-mono text-[10px] text-amber-200/90">
              If <code className="text-cyan-300">bookUID</code> is set here, leave <code className="text-cyan-300">slot</code> blank in <code className="text-cyan-300">book_names</code> so Pass 1a pinning stays unambiguous.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <label className="font-mono text-[10px] uppercase text-slate-400 whitespace-nowrap">
                  Wiring:
                </label>
                <input
                  type="text"
                  value={switchForm.wiring}
                  onChange={(e) => setSwitchForm((f) => ({ ...f, wiring: e.target.value }))}
                  className="w-48 rounded-lg bg-black/60 border border-white/15 px-2.5 py-1.5 font-mono text-xs text-cyan-200 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <button
                type="submit"
                disabled={adminAuth.mutationBusy || !addSwitchPinDup.valid || !addSwitchBookDup.valid}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-400/25 border border-cyan-300/50 px-5 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-400/35 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Save Switch Config
              </button>
            </div>
          </form>
        )}

        {/* Add Book Drawer / Bar */}
        {activeTab === COLLECTION_NAMES.BOOKS && bookFormOpen && (
          <form
            onSubmit={handleCreateBook}
            className="rounded-2xl bg-black/45 border border-cyan-300/30 p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Register New Book RFID Tag (`setDoc` by Hex UID)
              </span>
              <button
                type="button"
                onClick={() => setBookFormOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-3">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  RFID Tag UID (Hex Doc ID)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 53DF90CD530001"
                  value={bookForm.uid}
                  onChange={(e) =>
                    setBookForm((f) => ({ ...f, uid: e.target.value.toUpperCase() }))
                  }
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="lg:col-span-3">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Book Title (`name`)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Geronimo Stilton - Fabumouse Vacation"
                  value={bookForm.name}
                  onChange={(e) => setBookForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="lg:col-span-1">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Shelf (1L/2R)
                </label>
                <input
                  type="number"
                  min={1}
                  max={999}
                  required
                  value={bookForm.shelf}
                  onChange={(e) => setBookForm((f) => ({ ...f, shelf: e.target.value }))}
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="lg:col-span-1">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Rack (1B/2T)
                </label>
                <input
                  type="number"
                  min={1}
                  max={999}
                  required
                  value={bookForm.rack}
                  onChange={(e) => setBookForm((f) => ({ ...f, rack: e.target.value }))}
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="lg:col-span-1">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Slot (Opt)
                </label>
                <select
                  aria-label="Slot (optional, 1-3)"
                  value={bookForm.slot}
                  onChange={(e) => setBookForm((f) => ({ ...f, slot: e.target.value }))}
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-2 py-2 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
                >
                  <option value="">Auto</option>
                  <option value="1">Slot #1</option>
                  <option value="2">Slot #2</option>
                  <option value="3">Slot #3</option>
                </select>
              </div>

              <div className="lg:col-span-1">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Active
                </label>
                <button
                  type="button"
                  onClick={() => setBookForm((f) => ({ ...f, active: !f.active }))}
                  className={`w-full rounded-xl px-3 py-2 font-mono text-xs font-semibold border ${
                    bookForm.active
                      ? 'bg-emerald-400/20 border-emerald-400/40 text-emerald-200'
                      : 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                  }`}
                >
                  {bookForm.active ? 'true' : 'false'}
                </button>
              </div>

              <div className="lg:col-span-2">
                <button
                  type="submit"
                  disabled={adminAuth.mutationBusy}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-400/25 border border-cyan-300/50 px-4 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-400/35 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Save Book
                </button>
              </div>
            </div>
            <p className="font-mono text-[10px] text-slate-400">
              ESP32 Schema: UID max <code className="text-cyan-300">{NVS_MAX_UID_LENGTH}</code> hex chars (NVS key limit) •{' '}
              <code className="text-cyan-300">shelf</code> (1=Left, 2=Right) •{' '}
              <code className="text-cyan-300">rack</code> (1=Bottom, 2=Top) • Optional{' '}
              <code className="text-cyan-300">slot</code> (1–3; omit when pinning via <code className="text-cyan-300">switches_connection.bookUID</code>).
            </p>
          </form>
        )}

        {/* Add Student Drawer / Bar */}
        {activeTab === COLLECTION_NAMES.STUDENTS && studentFormOpen && (
          <form
            onSubmit={handleCreateStudent}
            className="rounded-2xl bg-black/45 border border-cyan-300/30 p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Register Student RFID Card (`setDoc` by Hex UID)
              </span>
              <button
                type="button"
                onClick={() => setStudentFormOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Card UID (Hex Doc ID)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. C94B8554"
                  value={studentForm.uid}
                  onChange={(e) =>
                    setStudentForm((f) => ({ ...f, uid: e.target.value.toUpperCase() }))
                  }
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Student Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. S.Abdul Rehan"
                  value={studentForm.name}
                  onChange={(e) => setStudentForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                  Authorized
                </label>
                <button
                  type="button"
                  onClick={() => setStudentForm((f) => ({ ...f, active: !f.active }))}
                  className={`w-full rounded-xl px-3 py-2 font-mono text-xs font-semibold border ${
                    studentForm.active
                      ? 'bg-emerald-400/20 border-emerald-400/40 text-emerald-200'
                      : 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                  }`}
                >
                  {studentForm.active ? 'true' : 'false'}
                </button>
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={adminAuth.mutationBusy}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-400/25 border border-cyan-300/50 px-4 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-400/35 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Save Student
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Universal Interactive Developer DataTable */}
        <DataTable
          collectionName={activeTab}
          storageKey={`admin.${activeTab}`}
          columns={columns}
          rows={rows}
          loading={activeCollection?.loading}
          readOnly={false}
          defaultSort={defaultSort}
          editingRowId={editingRowId}
          onStartEdit={
            activeTab === COLLECTION_NAMES.COMMANDS_LOG ? undefined : handleStartEdit
          }
          onCancelEdit={() => {
            setEditingRowId(null);
            setEditDraft({});
          }}
          renderEditCells={renderEditCells}
          onToggleActive={
            activeTab === COLLECTION_NAMES.BOOKS ||
            activeTab === COLLECTION_NAMES.STUDENTS ||
            activeTab === COLLECTION_NAMES.SWITCHES_CONNECTION
              ? handleToggleActive
              : undefined
          }
          onInspectRow={(row) => setInspectedDoc(row)}
          onDeleteRow={(row) =>
            setDeleteTarget({
              mode: 'single',
              ids: [row.id],
              rows: [row],
              label: row.name || row.action || row.bookTitle || row.command || row.id,
            })
          }
          onBulkDelete={(ids, selectedRows) =>
            setDeleteTarget({
              mode: 'bulk',
              ids,
              rows: selectedRows || ids.map((id) => ({ id })),
              label: `${ids.length} selected documents`,
            })
          }
          emptyMessage={`No documents found in Firestore "${activeTab}".`}
        />
      </section>

      {/* Delete Confirmation Liquid Glass Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
        >
          <div className="liquid-glass-strong liquid-glass-dialog w-full max-w-md rounded-3xl p-6 space-y-4 border border-rose-400/35">
            <div className="flex items-center gap-3 text-rose-200">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-500/20 border border-rose-400/35">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-rose-300">
                  Irreversible Firestore Write
                </p>
                <h3 className="text-lg font-bold text-white">
                  Confirm {deleteTarget.mode === 'bulk' ? 'Bulk Deletion' : 'Document Deletion'}
                </h3>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              You are about to permanently delete{' '}
              <strong className="text-white">{deleteTarget.label}</strong> from collection{' '}
              <code className="font-mono text-cyan-300">{activeTab}</code>.
              {deleteTarget.mode === 'single' && (
                <span className="block mt-1 font-mono text-xs text-slate-400">
                  Doc ID: {deleteTarget.ids[0]}
                </span>
              )}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-full px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={adminAuth.mutationBusy}
                onClick={handleConfirmDelete}
                className="rounded-full bg-rose-500/80 hover:bg-rose-500 px-5 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50"
              >
                {adminAuth.mutationBusy ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Raw JSON & ESP32 Serial State Diff Inspector Drawer */}
      <RawDocDrawer
        doc={inspectedDoc}
        collectionName={activeTab}
        onClose={() => setInspectedDoc(null)}
      />
    </main>
  );
}
