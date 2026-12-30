import React, { useMemo, useState } from 'react';
import { BookMarked, CheckCircle2, Layers, ShieldAlert } from 'lucide-react';

import { formatLocationSummary, formatRackLabel } from '../core/friendlyLabels.js';
import {
  HARDCODED_SWITCH_MAP,
  getHardcodedSwitchForBookId,
} from '../core/schemas.js';

const RACK_DISPLAY_ORDER = [2, 1]; // Rack 2 (Top) rendered above Rack 1 (Bottom)
const SPOT_POSITIONS = {
  1: 'Left',
  2: 'Middle',
  3: 'Right',
};

/**
 * Interactive Visual Smart Rack Map (strictly read-only).
 * Renders the single physical Shelf 1 cabinet (2 racks × 3 fixed spots = 6 books max)
 * ordered strictly by `book-id` (Option B mapping):
 * - Rack 2 (Top):    Left = #4, Middle = #5, Right = #6
 * - Rack 1 (Bottom): Left = #1, Middle = #2, Right = #3
 * Unmapped extra catalogue books (no `book-id` 1–6) are excluded from the cabinet
 * and summarized underneath.
 */
export default function SmartRackVisualizer({ rackGroups = [], loading = false, error = null }) {
  const [selectedRack, setSelectedRack] = useState('all');
  const [selectedBookId, setSelectedBookId] = useState(null);

  const { racks, unmappedCount, totalMappedBooks } = useMemo(() => {
    const allBooks = [];
    for (const rg of rackGroups) {
      for (const sg of rg?.shelves || []) {
        for (const book of sg?.books || []) {
          if (book) allBooks.push(book);
        }
      }
    }

    let extraCount = 0;
    const byBookId = new Map();
    for (const book of allBooks) {
      const mapping = getHardcodedSwitchForBookId(book.bookId);
      if (!mapping) {
        extraCount += 1;
        continue;
      }
      if (!byBookId.has(mapping.bookId)) byBookId.set(mapping.bookId, []);
      byBookId.get(mapping.bookId).push(book);
    }

    let mappedTotal = 0;
    const rackList = RACK_DISPLAY_ORDER.map((rackNum) => {
      const slots = HARDCODED_SWITCH_MAP.filter((sw) => sw.rack === rackNum)
        .sort((a, b) => a.bookId - b.bookId)
        .map((sw) => {
          const matches = byBookId.get(sw.bookId) || [];
          const activeMatches = matches.filter((b) => b.active === true);
          const book = activeMatches[0] || matches[0] || null;
          if (book) mappedTotal += 1;
          return {
            bookId: sw.bookId,
            shelf: sw.shelf,
            rack: sw.rack,
            slot: sw.slot,
            position: SPOT_POSITIONS[sw.slot] || `Spot ${sw.slot}`,
            book,
            duplicateCount: activeMatches.length > 1 ? activeMatches.length : 0,
          };
        });
      const bookCount = slots.filter((s) => Boolean(s.book)).length;
      return { rack: rackNum, slots, bookCount };
    });

    return {
      racks: allBooks.length === 0 ? [] : rackList,
      unmappedCount: extraCount,
      totalMappedBooks: mappedTotal,
    };
  }, [rackGroups]);

  const filterRacks = useMemo(
    () => [...racks].sort((a, b) => a.rack - b.rack),
    [racks]
  );

  const selectedSlot = useMemo(() => {
    if (!selectedBookId) return null;
    for (const rg of racks) {
      const found = rg.slots.find((s) => s.book?.id === selectedBookId);
      if (found) return found;
    }
    return null;
  }, [racks, selectedBookId]);

  const visibleRacks = useMemo(() => {
    if (selectedRack === 'all') return racks;
    return racks.filter((group) => String(group.rack) === String(selectedRack));
  }, [racks, selectedRack]);

  if (loading && racks.length === 0) {
    return (
      <div className="liquid-glass rounded-3xl p-6 animate-pulse space-y-4">
        <div className="h-6 w-52 rounded-lg bg-white/10" />
        <div className="h-80 rounded-2xl bg-white/5" />
      </div>
    );
  }

  return (
    <div className="liquid-glass rounded-3xl p-5 sm:p-7 space-y-6">
      {/* Header & Rack Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-cyan-300">
            <Layers className="h-4 w-4" />
            <span>Interactive Bookshelf</span>
          </div>
          <h3 className="mt-1 text-xl font-bold text-white">
            Find Any Book on the Shelf
          </h3>
          <p className="text-xs sm:text-sm text-slate-400">
            Shelf 1 holds 2 racks arranged by book ID: books 1–3 on Rack 1 (Bottom) and books 4–6 on Rack 2 (Top). Tap any book to view its spot.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSelectedRack('all')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
              selectedRack === 'all'
                ? 'bg-[#00f0ff]/20 border border-[#00f0ff]/50 text-cyan-200'
                : 'bg-white/[0.05] border border-white/10 text-slate-300 hover:bg-white/10'
            }`}
          >
            All Racks (2)
          </button>
          {filterRacks.map((group) => (
            <button
              key={group.rack}
              type="button"
              onClick={() => setSelectedRack(String(group.rack))}
              className={`rounded-full px-3.5 py-1.5 font-mono text-xs font-semibold transition-all ${
                String(selectedRack) === String(group.rack)
                  ? 'bg-[#00f0ff]/20 border border-[#00f0ff]/50 text-cyan-200'
                  : 'bg-white/[0.05] border border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              {formatRackLabel(group.rack)}
            </button>
          ))}
        </div>
      </div>

      {/* Selected Book Location Bar */}
      {selectedSlot?.book && (
        <div className="rounded-2xl bg-black/45 border border-cyan-300/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-400/15 border border-cyan-300/30 text-cyan-300">
              <BookMarked className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-white">
                  {selectedSlot.book.name}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    selectedSlot.book.active
                      ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/30'
                      : 'bg-rose-500/15 text-amber-200 border border-amber-400/30'
                  }`}
                >
                  {selectedSlot.book.active ? 'Available' : 'Unavailable'}
                </span>
                <span className="rounded-full bg-white/10 border border-white/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-200">
                  #{selectedSlot.bookId}
                </span>
                <span className="rounded-full bg-cyan-400/15 border border-cyan-300/35 px-2 py-0.5 text-[11px] font-semibold text-cyan-200">
                  Spot {selectedSlot.slot} ({selectedSlot.position})
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-300">
                Home location:{' '}
                <span className="font-semibold text-emerald-300">
                  {formatLocationSummary(
                    selectedSlot.shelf,
                    selectedSlot.rack,
                    selectedSlot.slot
                  )}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedBookId(null)}
            className="self-start sm:self-center shrink-0 rounded-full bg-white/[0.06] border border-white/15 px-3 py-1 text-xs font-medium text-slate-300 hover:bg-white/15 transition-colors"
          >
            Clear
          </button>
        </div>
      )}

      {/* Physical Single-Shelf Cabinet (Rack 2 Top above Rack 1 Bottom, 3 fixed spots each) */}
      {error ? (
        <div className="rounded-2xl border border-rose-400/35 bg-rose-500/10 p-6 text-center space-y-1.5">
          <p className="text-sm font-semibold text-rose-200">
            Couldn&apos;t load the live shelf map right now.
          </p>
          <p className="text-xs text-rose-300/90">
            Please check your connection or try again in a moment.
          </p>
        </div>
      ) : visibleRacks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-black/25 p-10 text-center">
          <p className="text-sm font-medium text-slate-300">
            No books are listed on the shelves yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Books added by the librarian will show up here automatically.
          </p>
        </div>
      ) : (
        <div className="max-w-3xl mx-auto space-y-3">
          {/* Single Shelf Header Above Cabinet */}
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-400/15 border border-cyan-300/30 font-mono text-xs font-bold text-cyan-300">
                S1
              </span>
              <h4 className="font-bold text-white text-base tracking-tight">
                Shelf 1
              </h4>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              {visibleRacks.length} {visibleRacks.length === 1 ? 'Rack' : 'Racks'} •{' '}
              {totalMappedBooks}/6 Assigned
            </span>
          </div>

          {/* Shelf Cabinet Frame */}
          <div className="shelf-cabinet rounded-2xl border-2 border-white/20 bg-[#050d14]/90 shadow-glass-lg overflow-hidden divide-y-2 divide-white/20">
            {visibleRacks.map((rackGroup) => (
              <div
                key={rackGroup.rack}
                className="shelf-bay-idle bg-gradient-to-b from-white/[0.03] to-black/25 px-3.5 sm:px-5 pt-4 pb-3"
              >
                {/* Fixed 3-Spot Row (Left • Middle • Right sorted by book-id) */}
                <div className="grid grid-cols-3 gap-2.5 sm:gap-4 items-end">
                  {rackGroup.slots.map((spot) => {
                    const book = spot.book;
                    if (!book) {
                      return (
                        <div
                          key={spot.bookId}
                          data-book-id={spot.bookId}
                          className="h-[140px] sm:h-[148px] rounded-xl border border-dashed border-white/15 bg-black/25 p-2.5 sm:p-3 flex flex-col justify-between text-left"
                        >
                          <div className="flex items-center justify-between gap-1 flex-wrap">
                            <span className="rounded bg-white/[0.06] border border-white/10 px-1.5 font-mono text-[10px] font-semibold text-slate-300">
                              #{spot.bookId}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              Spot {spot.slot}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-slate-500">
                            Open spot
                          </p>
                          <span className="text-[10px] text-slate-500 border-t border-white/10 pt-1.5">
                            {spot.position}
                          </span>
                        </div>
                      );
                    }

                    const isSelected = selectedSlot?.book?.id === book.id;
                    return (
                      <button
                        key={spot.bookId}
                        type="button"
                        data-book-id={spot.bookId}
                        onClick={() => setSelectedBookId(book.id)}
                        title={`${book.name} (#${spot.bookId})`}
                        className={`shelf-book-card group relative min-w-0 h-[140px] sm:h-[148px] rounded-xl border text-left flex flex-col justify-between p-2 sm:p-3 transition-all duration-200 hover:-translate-y-1.5 focus:outline-none ${
                          isSelected
                            ? 'shelf-book-selected -translate-y-1.5'
                            : book.active
                            ? 'shelf-book-available'
                            : 'shelf-book-unavailable'
                        }`}
                      >
                        {/* Left Book Binding Spine Accent */}
                        <span
                          aria-hidden="true"
                          className={`shelf-book-spine absolute inset-y-2 left-1.5 w-1 rounded-full ${
                            isSelected
                              ? 'shelf-spine-selected'
                              : book.active
                              ? 'shelf-spine-available'
                              : 'shelf-spine-unavailable'
                          }`}
                        />

                        {/* Top Status & Book ID Badge */}
                        <div className="pl-2.5 flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1 min-w-0 flex-wrap">
                            <span
                              className={`text-[10px] font-bold uppercase ${
                                book.active ? 'text-emerald-300' : 'text-amber-300'
                              }`}
                            >
                              {book.active ? 'IN' : 'OUT'}
                            </span>
                            <span className="rounded bg-white/10 border border-white/15 px-1 font-mono text-[9px] font-semibold text-slate-200">
                              #{spot.bookId}
                            </span>
                            <span className="hidden sm:inline rounded bg-cyan-400/20 border border-cyan-300/35 px-1 text-[9px] font-semibold text-cyan-200">
                              Spot {spot.slot}
                            </span>
                          </div>
                          {book.active ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                          ) : (
                            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                          )}
                        </div>

                        {/* Upright Book Title */}
                        <p className="pl-2.5 text-[11px] sm:text-xs font-semibold text-white leading-snug line-clamp-4 break-words">
                          {book.name || 'Book'}
                        </p>

                        {/* Position Label */}
                        <div className="pl-2.5 pt-1.5 border-t border-white/10">
                          <span className="block text-[10px] text-slate-300 truncate">
                            {spot.duplicateCount > 1
                              ? `${spot.duplicateCount} share #${spot.bookId}`
                              : `${spot.position} • Spot ${spot.slot}`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Rack Base Ledge Label */}
                <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-white/15">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-200">
                      {formatRackLabel(rackGroup.rack)}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      ({rackGroup.bookCount}/3 {rackGroup.bookCount === 1 ? 'book' : 'books'})
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400">
                    {rackGroup.rack === 1 ? 'Book IDs 1–3' : 'Book IDs 4–6'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {unmappedCount > 0 && (
            <p className="px-1 text-center text-xs text-slate-400">
              {unmappedCount} other catalogue{' '}
              {unmappedCount === 1 ? 'book is' : 'books are'} not assigned to a spot on Shelf 1 — browse all books in the table below.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
