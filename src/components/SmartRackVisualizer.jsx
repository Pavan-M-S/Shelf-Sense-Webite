import React, { useEffect, useMemo, useState } from 'react';
import { BookMarked, CheckCircle2, Layers, ShieldAlert, Sparkles } from 'lucide-react';

import { formatLocationSummary, formatRackLabel } from '../core/friendlyLabels.js';
import { getHardcodedSwitchForBookId } from '../core/schemas.js';

// 15-light strip layout matching the physical shelf hardware:
// [1 margin] [3 Slot1] [2 gap] [3 Slot2] [2 gap] [3 Slot3] [1 margin]
const RACK_LED_COUNT = 15;
const SLOT_LED_RANGES = {
  1: [1, 3],
  2: [6, 8],
  3: [11, 13],
};

function getLedRole(index) {
  if (index >= 1 && index <= 3) return { type: 'slot', slot: 1 };
  if (index >= 6 && index <= 8) return { type: 'slot', slot: 2 };
  if (index >= 11 && index <= 13) return { type: 'slot', slot: 3 };
  if (index === 0 || index === 14) return { type: 'margin', slot: null };
  return { type: 'gap', slot: null };
}

function getLedPixelPresentation(index, { targetSlot, isZoneLit }) {
  const [start, end] = SLOT_LED_RANGES[targetSlot] || SLOT_LED_RANGES[1];
  const isTargetLed = isZoneLit && index >= start && index <= end;

  if (isZoneLit) {
    if (isTargetLed) {
      return {
        className: 'shelf-led-target-green',
        style: undefined,
        title: `Spot ${targetSlot} — Target light (solid green)`,
      };
    }
    const dist = Math.min(Math.abs(index - start), Math.abs(index - end));
    const maxDist = 11;
    const falloff = Math.max(0.1, 0.72 * Math.pow(1 - dist / maxDist, 1.35));
    return {
      className: 'shelf-led-breathe',
      style: {
        '--led-white-alpha': falloff.toFixed(2),
      },
      title: `Soft white guide light leading to spot ${targetSlot}`,
    };
  }

  const role = getLedRole(index);
  return {
    className:
      role.type === 'slot'
        ? 'bg-white/[0.12]'
        : 'bg-white/[0.05]',
    style: undefined,
    title:
      role.type === 'slot'
        ? `Spot ${role.slot} (ready)`
        : `Guide strip (ready)`,
  };
}

/**
 * Interactive Visual Smart Rack Map (strictly read-only).
 * Renders the single physical ShelfSense shelf cabinet (Shelf 1) with 2 racks stacked
 * bottom-up (Rack 2 Top above Rack 1 Bottom) and 3 spots per rack (6 books / 30 LEDs = 2 × 15).
 */
export default function SmartRackVisualizer({ rackGroups = [], loading = false, error = null }) {
  const [selectedRack, setSelectedRack] = useState('all');
  const [selectedBookId, setSelectedBookId] = useState(null);
  const [previewLitRack, setPreviewLitRack] = useState(null);
  const [previewSlotOverride, setPreviewSlotOverride] = useState(null);

  const normalizedRacks = useMemo(() => {
    const rackMap = new Map();
    for (const rg of rackGroups) {
      const rackNum = Number(rg?.rack) >= 1 ? Number(rg.rack) : 1;
      if (!rackMap.has(rackNum)) rackMap.set(rackNum, []);
      for (const sg of rg?.shelves || []) {
        for (const book of sg?.books || []) {
          const targetRack = Number(book?.rack) >= 1 ? Number(book.rack) : rackNum;
          if (!rackMap.has(targetRack)) rackMap.set(targetRack, []);
          rackMap.get(targetRack).push(book);
        }
      }
    }
    if (rackMap.size === 0) return [];
    if (!rackMap.has(1)) rackMap.set(1, []);
    if (!rackMap.has(2)) rackMap.set(2, []);
    // Sort top-down inside Shelf 1 cabinet: Rack 2 (Top) above Rack 1 (Bottom); any legacy rack > 2 below
    return Array.from(rackMap.entries())
      .sort(([a], [b]) => {
        if (a <= 2 && b <= 2) return b - a;
        return a - b;
      })
      .map(([rack, books]) => ({
        rack,
        books: [...books].sort((a, b) => {
          const slotA =
            getHardcodedSwitchForBookId(a.bookId)?.slot ?? a.slot ?? 99;
          const slotB =
            getHardcodedSwitchForBookId(b.bookId)?.slot ?? b.slot ?? 99;
          if (slotA !== slotB) return slotA - slotB;
          return String(a.name || a.id).localeCompare(String(b.name || b.id), undefined, {
            numeric: true,
          });
        }),
      }));
  }, [rackGroups]);

  const filterRacks = useMemo(
    () => [...normalizedRacks].sort((a, b) => a.rack - b.rack),
    [normalizedRacks]
  );

  const selectedBook = useMemo(() => {
    if (!selectedBookId) return null;
    for (const rg of normalizedRacks) {
      const found = rg.books.find((b) => b.id === selectedBookId);
      if (found) return found;
    }
    return null;
  }, [normalizedRacks, selectedBookId]);

  useEffect(() => {
    if (!previewLitRack) return undefined;
    const timer = setTimeout(() => {
      setPreviewLitRack(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [previewLitRack]);

  const visibleRacks = useMemo(() => {
    if (selectedRack === 'all') return normalizedRacks;
    return normalizedRacks.filter((group) => String(group.rack) === String(selectedRack));
  }, [normalizedRacks, selectedRack]);

  const activeSlotNumber = useMemo(() => {
    if (previewSlotOverride >= 1 && previewSlotOverride <= 3) return previewSlotOverride;
    const mapped = getHardcodedSwitchForBookId(selectedBook?.bookId);
    if (mapped?.slot >= 1 && mapped?.slot <= 3) return mapped.slot;
    if (selectedBook?.slot >= 1 && selectedBook?.slot <= 3) return selectedBook.slot;
    return 1;
  }, [previewSlotOverride, selectedBook]);

  const handleSelectBook = (book) => {
    setSelectedBookId(book.id);
    setPreviewSlotOverride(null);
    setPreviewLitRack(String(book.rack >= 1 ? book.rack : 1));
  };

  if (loading && normalizedRacks.length === 0) {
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
            Shelf 1 holds 2 racks with 3 guided spots each (30 lights total). Tap any book to preview its green spot and soft white guide lights.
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
            All Racks ({normalizedRacks.length || 2})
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

      {/* Selected Book Coordinate Inspection Bar */}
      {selectedBook && (
        <div className="rounded-2xl bg-black/45 border border-cyan-300/30 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-400/15 border border-cyan-300/30 text-cyan-300">
              <BookMarked className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-white">{selectedBook.name}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    selectedBook.active
                      ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/30'
                      : 'bg-rose-500/15 text-amber-200 border border-amber-400/30'
                  }`}
                >
                  {selectedBook.active ? 'Available' : 'Unavailable'}
                </span>
                {selectedBook.bookId && (
                  <span className="rounded-full bg-white/10 border border-white/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-200">
                    #{selectedBook.bookId}
                  </span>
                )}
                <span className="rounded-full bg-cyan-400/15 border border-cyan-300/35 px-2 py-0.5 text-[11px] font-semibold text-cyan-200">
                  Spot {activeSlotNumber}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-300">
                Home location:{' '}
                <span className="font-semibold text-emerald-300">
                  {formatLocationSummary(
                    selectedBook.shelf || 1,
                    selectedBook.rack || 1,
                    getHardcodedSwitchForBookId(selectedBook.bookId)?.slot ||
                      selectedBook.slot ||
                      activeSlotNumber
                  )}
                </span>{' '}
                — Lights up green with soft white guide lights on the shelf.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center rounded-full bg-black/40 border border-white/15 p-0.5 text-[11px]">
              {[1, 2, 3].map((slotNum) => (
                <button
                  key={slotNum}
                  type="button"
                  onClick={() => {
                    setPreviewSlotOverride(slotNum);
                    setPreviewLitRack(String(selectedBook.rack >= 1 ? selectedBook.rack : 1));
                  }}
                  className={`rounded-full px-2.5 py-1 transition-colors ${
                    activeSlotNumber === slotNum
                      ? 'bg-emerald-400/25 text-emerald-200 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Spot {slotNum}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setPreviewLitRack(String(selectedBook.rack >= 1 ? selectedBook.rack : 1));
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-400/30 transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Show Light
            </button>
          </div>
        </div>
      )}

      {/* Physical Single-Shelf Cabinet (Rack 2 Top above Rack 1 Bottom) */}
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
        <div className="max-w-3xl mx-auto space-y-2.5">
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
              {visibleRacks.length} {visibleRacks.length === 1 ? 'Rack' : 'Racks'} • 30 Lights (2 × 15)
            </span>
          </div>

          {/* Shelf Cabinet Frame */}
          <div className="shelf-cabinet rounded-2xl border-2 border-white/20 bg-[#050d14]/90 shadow-glass-lg overflow-hidden divide-y-2 divide-white/20">
            {visibleRacks.map((rackGroup) => {
              const isZoneLit = previewLitRack === String(rackGroup.rack);
              const bookCount = rackGroup.books.length;
              const isDense = bookCount >= 5;

              return (
                <div
                  key={rackGroup.rack}
                  className={`relative px-3.5 sm:px-4 pt-7 pb-3 transition-all duration-300 ${
                    isZoneLit
                      ? 'shelf-bay-lit'
                      : 'shelf-bay-idle bg-gradient-to-b from-white/[0.03] to-black/25'
                  }`}
                >
                  {/* 15-light guide strip matching physical rack hardware */}
                  <div
                    aria-label={`Shelf guide light strip for ${formatRackLabel(rackGroup.rack)}`}
                    className="absolute inset-x-3 top-2 flex items-center justify-between gap-1 rounded-full bg-black/45 border border-white/10 px-1.5 py-1"
                  >
                    {Array.from({ length: RACK_LED_COUNT }, (_, ledIdx) => {
                      const pixel = getLedPixelPresentation(ledIdx, {
                        targetSlot: activeSlotNumber,
                        isZoneLit,
                      });
                      return (
                        <span
                          key={ledIdx}
                          data-led-index={ledIdx}
                          title={pixel.title}
                          style={pixel.style}
                          className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${pixel.className}`}
                        />
                      );
                    })}
                  </div>

                  {/* Upright Books or Empty Rack Placeholder */}
                  <div className="min-h-[152px] flex flex-wrap items-end justify-center sm:flex-nowrap sm:justify-evenly gap-2.5 sm:gap-3 pt-2 pb-3">
                    {rackGroup.books.length === 0 ? (
                      <div className="w-full py-10 text-center rounded-xl border border-dashed border-white/10 bg-black/20">
                        <p className="text-xs text-slate-400">
                          3 open guided spots on {formatRackLabel(rackGroup.rack)}
                        </p>
                      </div>
                    ) : (
                      rackGroup.books.map((book) => {
                        const isSelected = selectedBook?.id === book.id;
                        const displaySlot =
                          getHardcodedSwitchForBookId(book.bookId)?.slot ?? book.slot ?? null;
                        return (
                          <button
                            key={book.id}
                            type="button"
                            onClick={() => handleSelectBook(book)}
                            title={`${book.name} (${book.id})`}
                            className={`shelf-book-card group relative min-w-[84px] flex-1 basis-[calc(33.333%-0.5rem)] sm:basis-auto sm:min-w-0 max-w-[144px] h-[140px] sm:h-[148px] rounded-xl border text-left flex flex-col justify-between transition-all duration-200 hover:-translate-y-1.5 focus:outline-none ${
                              isDense ? 'p-2' : 'p-2.5 sm:p-3'
                            } ${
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

                            {/* Top Status & Optional Book ID / Spot Badge */}
                            <div className="pl-2.5 flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1 min-w-0 flex-wrap">
                                <span
                                  className={`text-[10px] font-bold uppercase ${
                                    book.active ? 'text-emerald-300' : 'text-amber-300'
                                  }`}
                                >
                                  {book.active ? 'IN' : 'OUT'}
                                </span>
                                {book.bookId && (
                                  <span className="rounded bg-white/10 border border-white/15 px-1 font-mono text-[9px] font-semibold text-slate-200">
                                    #{book.bookId}
                                  </span>
                                )}
                                {displaySlot && (
                                  <span className="rounded bg-cyan-400/20 border border-cyan-300/35 px-1 text-[9px] font-semibold text-cyan-200">
                                    Spot {displaySlot}
                                  </span>
                                )}
                                {Number(book.shelf) > 1 && (
                                  <span className="rounded bg-amber-400/15 border border-amber-300/35 px-1 font-mono text-[9px] text-amber-200">
                                    Legacy S{book.shelf}
                                  </span>
                                )}
                              </div>
                              {book.active ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                              ) : (
                                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                              )}
                            </div>

                            {/* Upright Book Title */}
                            <p
                              className={`pl-2.5 font-semibold text-white leading-snug line-clamp-4 break-words ${
                                isDense ? 'text-[10.5px]' : 'text-xs'
                              }`}
                            >
                              {book.name || 'Book'}
                            </p>

                            {/* Friendly Location Hint */}
                            <div className="pl-2.5 pt-1.5 border-t border-white/10">
                              <span className="block text-[10px] text-slate-300 truncate">
                                {displaySlot ? `Tap • Spot ${displaySlot}` : 'Tap to locate'}
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Rack Base Ledge & Bottom-Left Label */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/15">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-200">
                        {formatRackLabel(rackGroup.rack)}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        ({rackGroup.books.length}{' '}
                        {rackGroup.books.length === 1 ? 'book' : 'books'})
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                        isZoneLit
                          ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/40'
                          : 'bg-white/[0.04] text-slate-400 border border-white/10'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" />
                      {isZoneLit ? `Spot ${activeSlotNumber} Lit` : 'Ready'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
