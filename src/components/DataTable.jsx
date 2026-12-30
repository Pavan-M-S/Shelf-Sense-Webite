import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  FileJson,
  Filter,
  Pencil,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  SWITCH_CLI_COMMANDS,
  formatHeapDelta,
  getHardcodedSwitchForBookId,
  maskUid,
} from '../core/schemas.js';
import { getFriendlyEventInfo } from '../core/friendlyLabels.js';
import {
  buildCsvContent,
  buildJsonContent,
  processTableRows,
  toggleSortRule,
} from '../core/tableEngine.js';

function triggerFileDownload(filename, content, mimeType) {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function readPersistedVisibility(storageKey, columns) {
  const defaults = {};
  for (const col of columns) {
    defaults[col.key] = col.defaultVisible !== false;
  }
  if (!storageKey || typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(`shelfsense.cols.${storageKey}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

export default function DataTable({
  collectionName,
  columns = [],
  rows = [],
  loading = false,
  readOnly = true,
  storageKey = collectionName,
  maskUidKeys = [],
  defaultSort = [],
  onInspectRow,
  onToggleActive,
  onDeleteRow,
  onBulkDelete,
  editingRowId = null,
  onStartEdit,
  onCancelEdit,
  renderEditCells,
  emptyMessage = 'No records match the current search or filters.',
  enableExports = true,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({
    active: 'all',
    rack: 'all',
    shelf: 'all',
    pullup: 'all',
    category: 'all',
    eventType: 'all',
    returnStatus: 'all',
    executionStatus: 'all',
    systemMode: 'all',
  });
  const [sortRules, setSortRules] = useState(defaultSort);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [density, setDensity] = useState('comfortable');
  const [columnMenuOpen, setColumnMenuOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [visibleCols, setVisibleCols] = useState(() =>
    readPersistedVisibility(storageKey, columns)
  );

  // Sync defaults when switching collections
  useEffect(() => {
    setVisibleCols(readPersistedVisibility(storageKey, columns));
    setSearchQuery('');
    setFilters({
      active: 'all',
      rack: 'all',
      shelf: 'all',
      pullup: 'all',
      category: 'all',
      eventType: 'all',
      returnStatus: 'all',
      executionStatus: 'all',
      systemMode: 'all',
    });
    setSortRules(defaultSort);
    setPage(1);
    setSelectedIds(new Set());
    setColumnMenuOpen(false);
  }, [storageKey, collectionName]); // eslint-disable-line react-hooks/exhaustive-deps

  // Persist column visibility
  useEffect(() => {
    if (!storageKey || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        `shelfsense.cols.${storageKey}`,
        JSON.stringify(visibleCols)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [storageKey, visibleCols]);

  const getRowSelectionKey = (row) =>
    row?._collectionPath ? `${row._collectionPath}::${row.id}` : String(row?.id ?? '');

  // Clear stale selections if rows disappear from Firestore
  useEffect(() => {
    const idSet = new Set(rows.map((r) => getRowSelectionKey(r)));
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set();
      for (const id of prev) {
        if (idSet.has(id)) next.add(id);
      }
      return next.size === prev.size ? prev : next;
    });
  }, [rows]);

  const activeColumns = useMemo(
    () => columns.filter((col) => visibleCols[col.key] !== false),
    [columns, visibleCols]
  );

  const searchFields = useMemo(
    () =>
      columns
        .filter((col) => !maskUidKeys.includes(col.key))
        .map((col) => col.key),
    [columns, maskUidKeys]
  );

  const processed = useMemo(
    () =>
      processTableRows(rows, {
        collectionName,
        searchQuery,
        searchFields,
        filters,
        sortRules,
        page,
        pageSize,
      }),
    [collectionName, filters, page, pageSize, rows, searchFields, searchQuery, sortRules]
  );

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      filters.active !== 'all' ||
      filters.rack !== 'all' ||
      filters.shelf !== 'all' ||
      filters.pullup !== 'all' ||
      filters.category !== 'all' ||
      filters.eventType !== 'all' ||
      filters.returnStatus !== 'all' ||
      filters.executionStatus !== 'all' ||
      filters.systemMode !== 'all'
  );

  const resetFilters = () => {
    setSearchQuery('');
    setFilters({
      active: 'all',
      rack: 'all',
      shelf: 'all',
      pullup: 'all',
      category: 'all',
      eventType: 'all',
      returnStatus: 'all',
      executionStatus: 'all',
      systemMode: 'all',
    });
    setPage(1);
  };

  const handleHeaderSort = (col, e) => {
    if (!col.sortable) return;
    setSortRules((prev) => toggleSortRule(prev, col.key, Boolean(e.shiftKey)));
    setPage(1);
  };

  const toggleColumn = (key) => {
    setVisibleCols((prev) => {
      const currentlyShown = columns.filter((c) => prev[c.key] !== false).length;
      if (prev[key] !== false && currentlyShown <= 1) {
        return prev; // Always keep at least 1 column visible
      }
      return { ...prev, [key]: prev[key] === false };
    });
  };

  const pageIds = processed.pageRows.map((r) => getRowSelectionKey(r));
  const allPageSelected =
    pageIds.length > 0 && pageIds.every((key) => selectedIds.has(key));

  const toggleSelectPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        pageIds.forEach((key) => next.delete(key));
      } else {
        pageIds.forEach((key) => next.add(key));
      }
      return next;
    });
  };

  const toggleSelectRow = (rowKey) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(rowKey)) next.delete(rowKey);
      else next.add(rowKey);
      return next;
    });
  };

  const getExportSafeRows = () => {
    if (!readOnly || maskUidKeys.length === 0) return processed.sortedRows;
    return processed.sortedRows.map((row) => {
      const clone = { ...row };
      for (const key of maskUidKeys) {
        if (clone[key]) clone[key] = maskUid(clone[key]);
      }
      return clone;
    });
  };

  const handleExportCsv = () => {
    const safeRows = getExportSafeRows();
    const csv = buildCsvContent(safeRows, activeColumns);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    triggerFileDownload(`${collectionName}-${stamp}.csv`, csv, 'text/csv;charset=utf-8;');
  };

  const handleExportJson = () => {
    const safeRows = getExportSafeRows();
    const json = buildJsonContent(safeRows, true);
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    triggerFileDownload(
      `${collectionName}-${stamp}.json`,
      json,
      'application/json;charset=utf-8;'
    );
  };

  const cellPad = density === 'compact' ? 'px-3 py-2 text-xs' : 'px-4 py-3 text-xs sm:text-sm';

  const renderCellContent = (row, col) => {
    const rawValue = row[col.key];
    const displayValue = maskUidKeys.includes(col.key) ? maskUid(rawValue) : rawValue;

    if (col.type === 'boolean') {
      const isTrue = Boolean(rawValue);
      if (!readOnly && onToggleActive) {
        return (
          <button
            type="button"
            onClick={() => onToggleActive(row)}
            title="Click to toggle active status in Firestore"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold transition-all ${
              isTrue
                ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/35 hover:bg-emerald-400/25'
                : 'bg-rose-500/15 text-rose-200 border border-rose-400/35 hover:bg-rose-500/25'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isTrue ? 'bg-emerald-300' : 'bg-rose-300'
              }`}
            />
            {isTrue ? 'true' : 'false'}
          </button>
        );
      }

      return (
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
            isTrue
              ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/30'
              : 'bg-amber-500/15 text-amber-200 border border-amber-400/30'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isTrue ? 'bg-emerald-300' : 'bg-amber-300'
            }`}
          />
          {isTrue
            ? collectionName === 'book_names'
              ? 'Available'
              : 'Active'
            : collectionName === 'book_names'
            ? 'Unavailable'
            : 'Paused'}
        </span>
      );
    }

    if (col.type === 'uid') {
      return (
        <span className="font-mono text-[11px] sm:text-xs text-cyan-200 bg-black/40 border border-white/10 rounded-md px-2 py-0.5 whitespace-nowrap">
          {displayValue || '—'}
        </span>
      );
    }

    if (col.type === 'friendlyEvent') {
      const info = getFriendlyEventInfo(rawValue);
      const toneClass =
        info.tone === 'positive'
          ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/30'
          : info.tone === 'alert'
          ? 'bg-rose-500/15 text-rose-200 border border-rose-400/35'
          : info.tone === 'info'
          ? 'bg-cyan-400/15 text-cyan-200 border border-cyan-300/30'
          : info.tone === 'warning'
          ? 'bg-amber-400/15 text-amber-200 border border-amber-400/30'
          : 'bg-white/[0.06] text-slate-200 border border-white/15';
      return (
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${toneClass}`}
        >
          {info.label}
        </span>
      );
    }

    if (col.type === 'badge') {
      const val = String(rawValue || 'UNKNOWN');
      const isPositive =
        val === 'SUCCESS' ||
        val === 'COMPLETED' ||
        val === 'TRIGGERED' ||
        val === 'BOOK_RETURNED' ||
        val === 'BOOK_PROCESSED' ||
        val === 'STUDENT_SCAN_SUCCESS';
      const isAlert =
        val === 'SECURITY_ALERT' ||
        val === 'BOOK_WRONG_SHELF' ||
        val === 'CARD_SUSPENDED' ||
        val === 'BOOK_SUSPENDED' ||
        val === 'ERROR';
      return (
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap ${
            isPositive
              ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/30'
              : isAlert
              ? 'bg-rose-500/15 text-rose-200 border border-rose-400/35'
              : 'bg-amber-400/15 text-amber-200 border border-amber-400/30'
          }`}
        >
          {val}
        </span>
      );
    }

    if (col.type === 'statusBadge') {
      const val = String(rawValue || 'N/A');
      const isPositive =
        val === 'successful' ||
        val === 'SUCCESS' ||
        val === 'INPUT_PULLUP' ||
        val === 'RETURNED_SWITCH_ACTIVE' ||
        val === 'GUIDANCE_ONLY_NO_SWITCH';
      const isWaiting = val === 'WAITING' || val === 'WAITING_BOOK_SCAN';
      const isAlert =
        val === 'anonymous' ||
        val === 'UNRECOGNIZED' ||
        val === 'SUSPENDED' ||
        val === 'WRONG_SHELF_PLACED' ||
        val === 'FAILED';
      const isWarning =
        val === 'unsuccessful' ||
        val === 'INPUT' ||
        val === 'NOT_RETURNED_TIMEOUT' ||
        val === 'TIMEOUT' ||
        val === 'ABANDONED_BEFORE_BOOK' ||
        val === 'WRONG_ORDER' ||
        val === 'SCANNED_EARLY';
      const isNeutral = val === 'N/A' || !val;

      const styleClass = isPositive
        ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/30'
        : isWaiting
        ? 'bg-cyan-400/15 text-cyan-200 border border-cyan-300/30'
        : isAlert
        ? 'bg-rose-500/15 text-rose-200 border border-rose-400/35'
        : isWarning
        ? 'bg-amber-400/15 text-amber-200 border border-amber-400/30'
        : isNeutral
        ? 'bg-white/[0.04] text-slate-400 border border-white/10'
        : 'bg-white/[0.06] text-slate-200 border border-white/15';

      return (
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap ${styleClass}`}
        >
          {val}
        </span>
      );
    }

    if (col.type === 'switchBadge') {
      const sw = getHardcodedSwitchForBookId(row.bookId);
      if (!sw) {
        return (
          <span className="inline-flex items-center rounded-full bg-white/[0.04] border border-white/10 px-2 py-0.5 font-mono text-[10px] text-slate-400 whitespace-nowrap">
            Unmapped
          </span>
        );
      }
      const isMismatch =
        row.active && (Number(row.shelf) !== sw.shelf || Number(row.rack) !== sw.rack);
      return (
        <span
          title={`${sw.docId} • GPIO ${sw.pin} • S${sw.shelf} R${sw.rack} Spot ${sw.slot} • LEDs ${sw.ledRange}`}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap border ${
            isMismatch
              ? 'bg-amber-400/15 text-amber-200 border-amber-400/35'
              : 'bg-emerald-400/15 text-emerald-300 border-emerald-400/35'
          }`}
        >
          <span>{sw.docId}</span>
          <span className="opacity-75">• G{sw.pin}</span>
          {isMismatch && <span className="text-amber-300">⚠</span>}
        </span>
      );
    }

    if (col.type === 'slot') {
      const slotNum = Number(rawValue);
      if (!Number.isFinite(slotNum) || slotNum < 1) {
        return (
          <span className="inline-flex items-center rounded-full bg-white/[0.04] border border-white/10 px-2 py-0.5 text-[11px] text-slate-400">
            {readOnly ? 'Any' : 'Auto'}
          </span>
        );
      }
      return (
        <span className="inline-flex items-center rounded-full bg-cyan-400/15 border border-cyan-300/35 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-200 whitespace-nowrap">
          {readOnly ? `Spot ${slotNum}` : `Slot #${slotNum}`}
        </span>
      );
    }

    if (col.type === 'delta') {
      const num = typeof rawValue === 'number' ? rawValue : null;
      return (
        <span
          className={`inline-flex rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold whitespace-nowrap ${
            num === null
              ? 'text-slate-500'
              : num < 0
              ? 'bg-amber-400/15 text-amber-200 border border-amber-400/25'
              : 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/25'
          }`}
        >
          {formatHeapDelta(num)}
        </span>
      );
    }

    if (col.type === 'code') {
      const rawStr = String(rawValue || '').trim();
      const isSwitchCmd =
        col.key === 'command' && SWITCH_CLI_COMMANDS.includes(rawStr.toLowerCase());
      return (
        <code
          className={`font-mono text-xs rounded px-1.5 py-0.5 max-w-[200px] inline-block truncate align-bottom ${
            isSwitchCmd
              ? 'text-emerald-200 bg-emerald-400/15 border border-emerald-400/30'
              : 'text-cyan-200 bg-white/[0.04]'
          }`}
        >
          {rawStr || '—'}
        </code>
      );
    }

    if (col.type === 'timestamp') {
      return (
        <span className="font-mono text-xs text-slate-300 whitespace-nowrap">
          {rawValue || '—'}
        </span>
      );
    }

    if (col.type === 'number') {
      return (
        <span className="font-mono text-xs text-slate-200">
          {rawValue ?? '—'}
        </span>
      );
    }

    return (
      <span className="text-slate-200 line-clamp-2 max-w-[280px]">
        {rawValue || '—'}
      </span>
    );
  };

  const facets = processed.facetOptions;

  return (
    <div className="space-y-3">
      {/* Toolbar: Search, Facet Filters, Viewing Controls, Exports */}
      <div className="rounded-2xl bg-black/35 border border-white/10 p-3 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Instant Search */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder={
                readOnly
                  ? 'Search books, students, or notes...'
                  : 'Search UID, title, student, command, note...'
              }
              className="w-full rounded-xl bg-black/50 border border-white/15 pl-10 pr-9 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Right Viewing Controls (simplified in public read-only view) */}
          <div className="flex flex-wrap items-center gap-2 relative">
            {!readOnly && (
              <>
                {/* Density Switcher */}
                <button
                  type="button"
                  onClick={() =>
                    setDensity((d) => (d === 'compact' ? 'comfortable' : 'compact'))
                  }
                  title="Toggle row spacing density"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.05] border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-300" />
                  <span>{density === 'compact' ? 'Compact' : 'Comfortable'}</span>
                </button>

                {/* Column Visibility Picker */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setColumnMenuOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.05] border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors"
                  >
                    <Columns3 className="h-3.5 w-3.5 text-cyan-300" />
                    <span>Columns ({activeColumns.length}/{columns.length})</span>
                  </button>

                  {columnMenuOpen && (
                    <div className="liquid-glass-strong liquid-glass-dialog absolute right-0 mt-2 w-56 rounded-2xl p-3 z-30 space-y-1.5">
                      <div className="flex items-center justify-between pb-1.5 mb-1 border-b border-white/10">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                          Visible Columns
                        </span>
                        <button
                          type="button"
                          onClick={() => setColumnMenuOpen(false)}
                          className="text-slate-400 hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="max-h-60 overflow-y-auto space-y-1">
                        {columns.map((col) => {
                          const checked = visibleCols[col.key] !== false;
                          return (
                            <label
                              key={col.key}
                              className="flex items-center gap-2 rounded-lg px-2 py-1 text-xs text-slate-200 hover:bg-white/10 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleColumn(col.key)}
                                className="rounded border-white/30 bg-black/50 text-cyan-400 focus:ring-cyan-400/30"
                              />
                              <span>{col.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {enableExports && (
              <>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={processed.filteredCount === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.05] border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 disabled:opacity-40 transition-colors"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-300" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  disabled={processed.filteredCount === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.05] border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 disabled:opacity-40 transition-colors"
                >
                  <FileJson className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Export JSON</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Multi-Faceted Filter Strip */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-slate-400 mr-1">
            <Filter className="h-3 w-3" />
            Filters:
          </span>

          {facets.hasActiveFilter && (
            <div className="inline-flex items-center rounded-xl bg-black/40 border border-white/10 p-0.5">
              {[
                { id: 'all', label: 'All' },
                { id: 'true', label: readOnly ? 'Available' : 'Active: true' },
                { id: 'false', label: readOnly ? 'Unavailable' : 'Active: false' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => {
                    setFilters((f) => ({ ...f, active: pill.id }));
                    setPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    readOnly ? '' : 'font-mono '
                  }${
                    filters.active === pill.id
                      ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-300/30'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          )}

          {facets.racks.length > 0 && (
            <select
              aria-label="Filter by Rack"
              value={filters.rack}
              onChange={(e) => {
                setFilters((f) => ({ ...f, rack: e.target.value }));
                setPage(1);
              }}
              className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-400/60"
            >
              <option value="all">All Racks</option>
              {facets.racks.map((r) => (
                <option key={r} value={r}>
                  Rack {r}
                </option>
              ))}
            </select>
          )}

          {facets.shelves.length > 0 && (
            <select
              aria-label="Filter by Shelf"
              value={filters.shelf}
              onChange={(e) => {
                setFilters((f) => ({ ...f, shelf: e.target.value }));
                setPage(1);
              }}
              className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-400/60"
            >
              <option value="all">All Shelves</option>
              {facets.shelves.map((s) => (
                <option key={s} value={s}>
                  Shelf {s}
                </option>
              ))}
            </select>
          )}

          {facets.pullups?.length > 0 && (
            <select
              aria-label="Filter by Pull-Up Mode"
              value={filters.pullup}
              onChange={(e) => {
                setFilters((f) => ({ ...f, pullup: e.target.value }));
                setPage(1);
              }}
              className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-400/60"
            >
              <option value="all">All Pull-Up Modes</option>
              {facets.pullups.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          )}

          {!readOnly && facets.categories?.length > 0 && (
            <select
              aria-label="Filter by Log Category"
              value={filters.category}
              onChange={(e) => {
                setFilters((f) => ({ ...f, category: e.target.value }));
                setPage(1);
              }}
              className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-400/60"
            >
              <option value="all">All Categories</option>
              {facets.categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          )}

          {!readOnly && facets.returnStatuses?.length > 0 && (
            <select
              aria-label="Filter by Return Status"
              value={filters.returnStatus}
              onChange={(e) => {
                setFilters((f) => ({ ...f, returnStatus: e.target.value }));
                setPage(1);
              }}
              className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-400/60"
            >
              <option value="all">All Return Statuses</option>
              {facets.returnStatuses.map((rs) => (
                <option key={rs} value={rs}>
                  {rs}
                </option>
              ))}
            </select>
          )}

          {facets.eventTypes.length > 0 && (
            <select
              aria-label="Filter by Event Type"
              value={filters.eventType}
              onChange={(e) => {
                setFilters((f) => ({ ...f, eventType: e.target.value }));
                setPage(1);
              }}
              className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-400/60"
            >
              <option value="all">{readOnly ? 'All Activity Types' : 'All Event Types'}</option>
              {facets.eventTypes.map((evt) => (
                <option key={evt} value={evt}>
                  {readOnly ? getFriendlyEventInfo(evt).label : evt}
                </option>
              ))}
            </select>
          )}

          {facets.executionStatuses.length > 0 && (
            <select
              aria-label="Filter by Execution Status"
              value={filters.executionStatus}
              onChange={(e) => {
                setFilters((f) => ({ ...f, executionStatus: e.target.value }));
                setPage(1);
              }}
              className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-400/60"
            >
              <option value="all">All Statuses</option>
              {facets.executionStatuses.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          )}

          {facets.systemModes.length > 0 && (
            <select
              aria-label="Filter by System Mode"
              value={filters.systemMode}
              onChange={(e) => {
                setFilters((f) => ({ ...f, systemMode: e.target.value }));
                setPage(1);
              }}
              className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-cyan-400/60"
            >
              <option value="all">All Modes</option>
              {facets.systemModes.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-400/30 px-2.5 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/25 transition-colors"
            >
              <X className="h-3 w-3" />
              Reset
            </button>
          )}

          <span className="ml-auto text-[11px] text-slate-400">
            {readOnly ? 'Tap any column heading to sort' : 'Click header to sort • Shift+Click for multi-sort'}
          </span>
        </div>
      </div>

      {/* Admin Bulk Action Bar */}
      {!readOnly && selectedIds.size > 0 && onBulkDelete && (
        <div className="liquid-glass rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 border border-rose-400/35">
          <span className="text-xs font-medium text-slate-200">
            <span className="font-mono font-bold text-cyan-300">{selectedIds.size}</span>{' '}
            {selectedIds.size === 1 ? 'document' : 'documents'} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="rounded-full px-3 py-1 text-xs text-slate-300 hover:bg-white/10"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => {
                const selectedRows = processed.sortedRows.filter((r) =>
                  selectedIds.has(getRowSelectionKey(r))
                );
                onBulkDelete(
                  selectedRows.map((r) => r.id),
                  selectedRows
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 border border-rose-400/40 px-3.5 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Bulk Delete ({selectedIds.size})
            </button>
          </div>
        </div>
      )}

      {/* Table Surface */}
      <div className="rounded-2xl bg-black/40 border border-white/12 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 bg-white/[0.03]">
                {!readOnly && (
                  <th className="w-10 px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label="Select all rows on current page"
                      checked={allPageSelected}
                      onChange={toggleSelectPage}
                      className="rounded border-white/30 bg-black/60 text-cyan-400 focus:ring-cyan-400/30"
                    />
                  </th>
                )}

                {activeColumns.map((col) => {
                  const sortIdx = sortRules.findIndex((r) => r.key === col.key);
                  const activeSort = sortIdx >= 0 ? sortRules[sortIdx] : null;
                  return (
                    <th
                      key={col.key}
                      onClick={(e) => handleHeaderSort(col, e)}
                      className={`px-4 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-300 whitespace-nowrap select-none ${
                        col.sortable
                          ? 'cursor-pointer hover:text-cyan-200 hover:bg-white/[0.04] transition-colors'
                          : ''
                      }`}
                    >
                      <div className="inline-flex items-center gap-1.5">
                        <span>{col.label}</span>
                        {col.sortable && (
                          <span className="inline-flex items-center gap-0.5 text-slate-400">
                            {activeSort?.direction === 'asc' ? (
                              <ArrowUp className="h-3.5 w-3.5 text-cyan-300" />
                            ) : activeSort?.direction === 'desc' ? (
                              <ArrowDown className="h-3.5 w-3.5 text-cyan-300" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 opacity-50" />
                            )}
                            {sortRules.length > 1 && activeSort && (
                              <span className="text-[9px] text-cyan-300 font-bold">
                                {sortIdx + 1}
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}

                <th className="px-4 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-300 text-right whitespace-nowrap">
                  {readOnly ? 'Details' : 'Actions'}
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/[0.06]">
              {loading && rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={activeColumns.length + (readOnly ? 1 : 2)}
                    className="px-6 py-10 text-center text-xs text-slate-400"
                  >
                    {readOnly ? 'Loading live library updates...' : 'Streaming live Cloud Firestore snapshot...'}
                  </td>
                </tr>
              ) : processed.pageRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={activeColumns.length + (readOnly ? 1 : 2)}
                    className="px-6 py-10 text-center text-sm text-slate-400"
                  >
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                processed.pageRows.map((row) => {
                  const rowKey = getRowSelectionKey(row);
                  const isEditing =
                    !readOnly && (editingRowId === rowKey || editingRowId === row.id);
                  const isSelected = !readOnly && selectedIds.has(rowKey);

                  if (isEditing && renderEditCells) {
                    return (
                      <tr
                        key={rowKey}
                        className="bg-cyan-500/[0.08] border-l-2 border-l-cyan-400"
                      >
                        {renderEditCells(row, activeColumns)}
                      </tr>
                    );
                  }

                  return (
                    <tr
                      key={rowKey}
                      className={`transition-colors hover:bg-white/[0.04] ${
                        isSelected ? 'bg-cyan-500/[0.07]' : ''
                      }`}
                    >
                      {!readOnly && (
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            aria-label={`Select row ${row.id}`}
                            checked={isSelected}
                            onChange={() => toggleSelectRow(rowKey)}
                            className="rounded border-white/30 bg-black/60 text-cyan-400 focus:ring-cyan-400/30"
                          />
                        </td>
                      )}

                      {activeColumns.map((col) => (
                        <td key={col.key} className={cellPad}>
                          {renderCellContent(row, col)}
                        </td>
                      ))}

                      <td className={`${cellPad} text-right whitespace-nowrap`}>
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {onInspectRow && (
                            <button
                              type="button"
                              onClick={() => onInspectRow(row)}
                              title={readOnly ? 'View details' : 'View Raw JSON / State Inspector'}
                              className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] border border-white/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-400/15 hover:border-cyan-300/35 transition-colors"
                            >
                              {!readOnly && <FileJson className="h-3.5 w-3.5" />}
                              <span>{readOnly ? 'Details' : 'JSON'}</span>
                            </button>
                          )}

                          {!readOnly && onStartEdit && (
                            <button
                              type="button"
                              onClick={() => onStartEdit(row)}
                              title="Edit document"
                              className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] border border-white/10 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/15 transition-colors"
                            >
                              <Pencil className="h-3.5 w-3.5 text-amber-300" />
                              <span className="hidden sm:inline">Edit</span>
                            </button>
                          )}

                          {!readOnly && onDeleteRow && (
                            <button
                              type="button"
                              onClick={() => onDeleteRow(row)}
                              title="Delete document"
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 border border-rose-400/25 px-2.5 py-1 text-xs text-rose-200 hover:bg-rose-500/25 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Pagination & Page Size */}
        <div className="border-t border-white/10 bg-white/[0.02] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span>
              Showing{' '}
              <span className="font-mono font-semibold text-white">
                {processed.startIndex}–{processed.endIndex}
              </span>{' '}
              of{' '}
              <span className="font-mono font-semibold text-white">
                {processed.filteredCount}
              </span>
              {processed.filteredCount !== processed.totalCount && (
                <span> (filtered from {processed.totalCount})</span>
              )}
            </span>

            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                const val = e.target.value;
                setPageSize(val === 'all' ? 'all' : Number(val));
                setPage(1);
              }}
              className="rounded-lg bg-black/50 border border-white/15 px-2 py-1 font-mono text-xs text-slate-200 focus:outline-none focus:border-cyan-400/60"
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value="all">All rows</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={processed.currentPage <= 1}
              onClick={() => setPage(Math.max(1, processed.currentPage - 1))}
              className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] border border-white/10 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/10 disabled:opacity-35 transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>

            <span className="px-2.5 font-mono text-xs text-slate-300">
              Page {processed.currentPage} / {processed.pageCount}
            </span>

            <button
              type="button"
              disabled={processed.currentPage >= processed.pageCount}
              onClick={() => setPage(Math.min(processed.pageCount, processed.currentPage + 1))}
              className="inline-flex items-center gap-1 rounded-lg bg-white/[0.05] border border-white/10 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/10 disabled:opacity-35 transition-colors"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
