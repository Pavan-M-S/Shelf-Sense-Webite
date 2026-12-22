/**
 * Pure, DOM-free sorting, multi-faceted filtering, instant search, pagination,
 * and CSV/JSON export serializer for all ShelfSense tables.
 */

import { COLLECTION_NAMES } from './schemas.js';

function compareValues(a, b) {
  const aMissing = a === null || a === undefined || a === '';
  const bMissing = b === null || b === undefined || b === '';
  if (aMissing && bMissing) return 0;
  if (aMissing) return 1;
  if (bMissing) return -1;

  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return Number(b) - Number(a); // true before false in ASC, reversed in DESC
  }

  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }

  return String(a).localeCompare(String(b), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

/**
 * Toggles a sort rule through ASC -> DESC -> NONE.
 * When `multiColumn` is true (e.g., Shift+Click), appends/updates within `sortRules`.
 */
export function toggleSortRule(sortRules = [], key, multiColumn = false) {
  const existingIndex = sortRules.findIndex((rule) => rule.key === key);
  const existing = existingIndex >= 0 ? sortRules[existingIndex] : null;

  let nextDirection = 'asc';
  if (existing?.direction === 'asc') {
    nextDirection = 'desc';
  } else if (existing?.direction === 'desc') {
    nextDirection = null;
  }

  if (!multiColumn) {
    return nextDirection ? [{ key, direction: nextDirection }] : [];
  }

  const copy = [...sortRules];
  if (existingIndex >= 0) {
    if (nextDirection) {
      copy[existingIndex] = { key, direction: nextDirection };
    } else {
      copy.splice(existingIndex, 1);
    }
  } else if (nextDirection) {
    copy.push({ key, direction: nextDirection });
  }
  return copy;
}

/**
 * Extracts dynamic dropdown facet options from live records.
 */
export function extractFacetOptions(rows = [], collectionName) {
  const racks = new Set();
  const shelves = new Set();
  const pullups = new Set();
  const categories = new Set();
  const eventTypes = new Set();
  const returnStatuses = new Set();
  const executionStatuses = new Set();
  const systemModes = new Set();

  for (const row of rows) {
    if (row.rack !== null && row.rack !== undefined && Number.isFinite(Number(row.rack))) {
      racks.add(Number(row.rack));
    }
    if (row.shelf !== null && row.shelf !== undefined && Number.isFinite(Number(row.shelf))) {
      shelves.add(Number(row.shelf));
    }
    if (row.pullup) pullups.add(String(row.pullup));
    if (row.category) categories.add(String(row.category));
    if (row.eventType) eventTypes.add(String(row.eventType));
    if (row.returnStatus) returnStatuses.add(String(row.returnStatus));
    if (row.executionStatus) executionStatuses.add(String(row.executionStatus));
    if (row.systemMode) systemModes.add(String(row.systemMode));
  }

  return {
    racks: Array.from(racks).sort((a, b) => a - b),
    shelves: Array.from(shelves).sort((a, b) => a - b),
    pullups: Array.from(pullups).sort(),
    categories: Array.from(categories).sort(),
    eventTypes: Array.from(eventTypes).sort(),
    returnStatuses: Array.from(returnStatuses).sort(),
    executionStatuses: Array.from(executionStatuses).sort(),
    systemModes: Array.from(systemModes).sort(),
    hasActiveFilter:
      collectionName === COLLECTION_NAMES.BOOKS ||
      collectionName === COLLECTION_NAMES.STUDENTS ||
      collectionName === COLLECTION_NAMES.SWITCHES_CONNECTION,
  };
}

/**
 * Filters, searches, sorts, and paginates rows in one deterministic pass.
 */
export function processTableRows(rows = [], options = {}) {
  const {
    collectionName = '',
    searchQuery = '',
    searchFields = null,
    filters = {},
    sortRules = [],
    page = 1,
    pageSize = 25,
  } = options;

  const trimmedQuery = String(searchQuery ?? '').trim().toLowerCase();

  // 1. Multi-faceted filtering + full-text search
  const filteredRows = rows.filter((row) => {
    if (filters.active === 'true' && row.active !== true) return false;
    if (filters.active === 'false' && row.active !== false) return false;

    if (filters.rack && filters.rack !== 'all') {
      if (Number(row.rack) !== Number(filters.rack)) return false;
    }

    if (filters.shelf && filters.shelf !== 'all') {
      if (Number(row.shelf) !== Number(filters.shelf)) return false;
    }

    if (filters.pullup && filters.pullup !== 'all') {
      if (String(row.pullup) !== String(filters.pullup)) return false;
    }

    if (filters.category && filters.category !== 'all') {
      if (String(row.category) !== String(filters.category)) return false;
    }

    if (filters.eventType && filters.eventType !== 'all') {
      if (String(row.eventType) !== String(filters.eventType)) return false;
    }

    if (filters.returnStatus && filters.returnStatus !== 'all') {
      if (String(row.returnStatus) !== String(filters.returnStatus)) return false;
    }

    if (filters.executionStatus && filters.executionStatus !== 'all') {
      if (String(row.executionStatus) !== String(filters.executionStatus)) return false;
    }

    if (filters.systemMode && filters.systemMode !== 'all') {
      if (String(row.systemMode) !== String(filters.systemMode)) return false;
    }

    if (trimmedQuery.length > 0) {
      const keysToSearch = Array.isArray(searchFields) && searchFields.length > 0
        ? searchFields
        : Object.keys(row);
      const matched = keysToSearch.some((fieldKey) => {
        const val = row[fieldKey];
        if (val === null || val === undefined) return false;
        return String(val).toLowerCase().includes(trimmedQuery);
      });
      if (!matched) return false;
    }

    return true;
  });

  // 2. Multi-column sorting
  const sortedRows = sortRules.length === 0
    ? filteredRows
    : [...filteredRows].sort((rowA, rowB) => {
        for (const rule of sortRules) {
          const cmp = compareValues(rowA[rule.key], rowB[rule.key]);
          if (cmp !== 0) {
            return rule.direction === 'desc' ? -cmp : cmp;
          }
        }
        return 0;
      });

  // 3. Pagination
  const totalCount = rows.length;
  const filteredCount = sortedRows.length;
  const isAll = pageSize === 'all' || pageSize === 'All' || !Number.isFinite(Number(pageSize));
  const numericPageSize = isAll ? Math.max(filteredCount, 1) : Math.max(1, Number(pageSize));
  const pageCount = isAll ? 1 : Math.max(1, Math.ceil(filteredCount / numericPageSize));
  const currentPage = Math.min(Math.max(1, Number(page) || 1), pageCount);

  const startIdx = isAll ? 0 : (currentPage - 1) * numericPageSize;
  const pageRows = isAll ? sortedRows : sortedRows.slice(startIdx, startIdx + numericPageSize);

  return {
    filteredRows,
    sortedRows,
    pageRows,
    totalCount,
    filteredCount,
    pageCount,
    currentPage,
    startIndex: filteredCount === 0 ? 0 : startIdx + 1,
    endIndex: Math.min(startIdx + pageRows.length, filteredCount),
    facetOptions: extractFacetOptions(rows, collectionName),
  };
}

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates an RFC-4180 CSV string for the provided rows and visible columns.
 */
export function buildCsvContent(rows = [], columns = []) {
  const activeCols = columns.length > 0
    ? columns
    : Object.keys(rows[0] || {}).map((key) => ({ key, label: key }));

  const headerLine = activeCols.map((col) => escapeCsvCell(col.label || col.key)).join(',');
  const bodyLines = rows.map((row) =>
    activeCols.map((col) => escapeCsvCell(row[col.key])).join(',')
  );

  return [headerLine, ...bodyLines].join('\n');
}

/**
 * Generates formatted JSON export content for the provided rows.
 */
export function buildJsonContent(rows = [], pretty = true) {
  return JSON.stringify(rows, null, pretty ? 2 : 0);
}
