import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BookMarked, CheckCircle2, Layers, ShieldAlert, Sparkles } from 'lucide-react';

// Exact 15-LED rack strip layout matching ESP32 firmware `renderBookSlotWithGradient()`:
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

function getLedPixelPresentation(index, { targetSlot, isZoneLit, isWrongShelfSim }) {
  const [start, end] = SLOT_LED_RANGES[targetSlot] || SLOT_LED_RANGES[1];
  const isTargetLed = isZoneLit && index >= start && index <= end;

  if (isWrongShelfSim) {
    if (isTargetLed) {
      return {
        className: 'shelf-led-target-green',
        style: undefined,
        title: `LED ${index} — Target Slot ${targetSlot} (Solid Green)`,
      };
    }
    return {
      className: 'shelf-led-wrong-blink',
      style: undefined,
      title: `LED ${index} — Wrong-Shelf Alarm (Blinking Red)`,
    };
  }

  if (isZoneLit) {
    if (isTargetLed) {
      return {
        className: 'shelf-led-target-green',
        style: undefined,
        title: `LED ${index} — Target Slot ${targetSlot} (Solid Green)`,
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
      title: `LED ${index} — Breathing Faint-White Distance Gradient (d=${dist})`,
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
        ? `LED ${index} — Slot ${role.slot} (Standby)`
        : `LED ${index} — ${role.type === 'margin' ? 'Margin' : 'Gap'} (Standby)`,
  };
}

/**
 * Interactive Visual Smart Rack Map (strictly read-only).
 * Renders physical library racks side-by-side with shelves stacked bottom-up
 * (Shelf 1 at the bottom, Shelf 2+ above) and Firestore books standing upright
 * on each shelf bay with a 15-LED WS2812B slot gradient preview and optional
 * Wrong-Shelf Alert simulation (60 LEDs blinking red + target 3 LEDs green).
 */
export default function SmartRackVisualizer({ rackGroups = [], loading = false, error = null }) {
  const [selectedRack, setSelectedRack] = useState('all');
  const [selectedBookId, setSelectedBookId] = useState(null);
  const [previewLitSlot, setPreviewLitSlot] = useState(null);
  const [previewSlotOverride, setPreviewSlotOverride] = useState(null);
  const [wrongShelfSim, setWrongShelfSim] = useState(false);

  const selectedBook = useMemo(() => {
    if (!selectedBookId) return null;
    for (const rg of rackGroups) {
      for (const sg of rg.shelves) {
        const found = sg.books.find((b) => b.id === selectedBookId);
        if (found) return found;
      }
    }
    return null;
  }, [rackGroups, selectedBookId]);

  useEffect(() => {
    if (!previewLitSlot || wrongShelfSim) return undefined;
    const timer = setTimeout(() => {
      setPreviewLitSlot(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [previewLitSlot, wrongShelfSim]);

  const visibleRacks = useMemo(() => {
    if (selectedRack === 'all') return rackGroups;
    return rackGroups.filter((group) => String(group.rack) === String(selectedRack));
  }, [rackGroups, selectedRack]);

  const defaultTargetSlotKey = useMemo(() => {
    if (selectedBook) return `${selectedBook.rack}-${selectedBook.shelf}`;
    const firstRack = rackGroups[0];
    const firstShelf = firstRack?.shelves?.[0];
    if (firstRack && firstShelf) return `${firstRack.rack}-${firstShelf.shelf}`;
    return '1-1';
  }, [rackGroups, selectedBook]);

  const activeSlotNumber = useMemo(() => {
    if (previewSlotOverride >= 1 && previewSlotOverride <= 3) return previewSlotOverride;
    if (selectedBook?.slot >= 1 && selectedBook?.slot <= 3) return selectedBook.slot;
    return 1;
  }, [previewSlotOverride, selectedBook]);

  const handleSelectBook = (book) => {
    setSelectedBookId(book.id);
    setPreviewSlotOverride(null);
    setPreviewLitSlot(`${book.rack}-${book.shelf}`);
  };

  if (loading && rackGroups.length === 0) {
    return (
      <div className="liquid-glass rounded-3xl p-6 animate-pulse space-y-4">
        <div className="h-6 w-52 rounded-lg bg-white/10" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-72 rounded-2xl bg-white/5" />
          <div className="h-72 rounded-2xl bg-white/5" />
        </div>
      </div>
    );
  }

  return (
    <div className="liquid-glass rounded-3xl p-5 sm:p-7 space-y-6">
      {/* Header & Rack Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-cyan-300">
            <Layers className="h-4 w-4" />
            <span>Physical Rack Topology</span>
          </div>
          <h3 className="mt-1 text-xl font-bold text-white">
            Interactive Smart Rack &amp; Shelf Map
          </h3>
          <p className="text-xs sm:text-sm text-slate-400">
            Live physical bookshelf layout from Firestore <code className="font-mono text-cyan-300">book_names</code> (Shelf 1 at bottom, stacking upward). Click any upright book to preview its 15-LED rack strip (<code className="font-mono text-emerald-300">[1 margin] [3 Slot1] [2 gap] [3 Slot2] [2 gap] [3 Slot3] [1 margin]</code>).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={wrongShelfSim}
            onClick={() => {
              setWrongShelfSim((prev) => {
                const next = !prev;
                if (next && !previewLitSlot) {
                  setPreviewLitSlot(defaultTargetSlotKey);
                }
                return next;
              });
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all ${
              wrongShelfSim
                ? 'bg-rose-500/30 border-rose-300/65 text-rose-100 animate-pulse'
                : 'bg-rose-500/10 border-rose-400/30 text-rose-200 hover:bg-rose-500/20'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>
              {wrongShelfSim ? 'Stop Wrong-Shelf Alert' : 'Simulate Wrong-Shelf Alert'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedRack('all')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
              selectedRack === 'all'
                ? 'bg-[#00f0ff]/20 border border-[#00f0ff]/50 text-cyan-200'
                : 'bg-white/[0.05] border border-white/10 text-slate-300 hover:bg-white/10'
            }`}
          >
            All Racks ({rackGroups.length})
          </button>
          {rackGroups.map((group) => (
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
              Rack {group.rack}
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
                <span className="font-mono text-[11px] rounded-md bg-white/10 px-2 py-0.5 text-cyan-200">
                  UID {selectedBook.id}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    selectedBook.active
                      ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/30'
                      : 'bg-rose-500/15 text-amber-200 border border-amber-400/30'
                  }`}
                >
                  {selectedBook.active ? 'Available' : 'Unavailable'}
                </span>
                {selectedBook.slot && (
                  <span className="rounded-full bg-cyan-400/15 border border-cyan-300/35 px-2 py-0.5 font-mono text-[10px] font-semibold text-cyan-200">
                    Slot #{selectedBook.slot}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-300">
                Mapped to{' '}
                <span className="font-mono text-emerald-300">
                  Shelf {selectedBook.shelf} • Rack {selectedBook.rack}
                  {selectedBook.slot ? ` • Slot #${selectedBook.slot}` : ` • Auto (Previewing Slot #${activeSlotNumber})`}
                </span>{' '}
                — Lights 3 target LEDs solid green with a breathing faint-white distance gradient across the 15-LED rack strip.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center rounded-full bg-black/40 border border-white/15 p-0.5 font-mono text-[10px]">
              {[1, 2, 3].map((slotNum) => (
                <button
                  key={slotNum}
                  type="button"
                  onClick={() => {
                    setPreviewSlotOverride(slotNum);
                    setPreviewLitSlot(`${selectedBook.rack}-${selectedBook.shelf}`);
                  }}
                  className={`rounded-full px-2 py-1 transition-colors ${
                    activeSlotNumber === slotNum
                      ? 'bg-emerald-400/25 text-emerald-200 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  S{slotNum}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setWrongShelfSim(false);
                setPreviewLitSlot(`${selectedBook.rack}-${selectedBook.shelf}`);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 px-3.5 py-1.5 font-mono text-xs font-semibold text-emerald-200 hover:bg-emerald-400/30 transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Highlight Slot #{activeSlotNumber}
            </button>
          </div>
        </div>
      )}

      {/* Physical Bookshelf Cabinets Grid */}
      {error ? (
        <div className="rounded-2xl border border-rose-400/35 bg-rose-500/10 p-6 text-center space-y-1.5">
          <p className="text-sm font-semibold text-rose-200">
            Unable to load <code className="font-mono">book_names</code> from Cloud Firestore
          </p>
          <p className="font-mono text-xs text-rose-300/90">{error}</p>
        </div>
      ) : visibleRacks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-black/25 p-10 text-center">
          <p className="text-sm font-medium text-slate-300">
            No registered books found in Firestore <code className="font-mono text-cyan-300">book_names</code>.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Books added in Firestore or via Developer Admin Panel appear here in real time.
          </p>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 gap-6 ${
            visibleRacks.length === 1 ? 'max-w-2xl mx-auto' : 'lg:grid-cols-2'
          }`}
        >
          {visibleRacks.map((rackGroup) => {
            // Stack shelves bottom-up: highest shelf number on top, Shelf 1 at the bottom
            const bottomUpShelves = [...rackGroup.shelves].sort(
              (a, b) => Number(b.shelf) - Number(a.shelf)
            );

            return (
              <div key={rackGroup.rack} className="space-y-2.5">
                {/* Rack Title Above Cabinet */}
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-400/15 border border-cyan-300/30 font-mono text-xs font-bold text-cyan-300">
                      R{rackGroup.rack}
                    </span>
                    <h4 className="font-bold text-white text-base tracking-tight">
                      Rack {rackGroup.rack}
                    </h4>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400">
                    {rackGroup.shelves.length}{' '}
                    {rackGroup.shelves.length === 1 ? 'Shelf' : 'Shelves'}
                  </span>
                </div>

                {/* Bookshelf Cabinet Frame */}
                <div className="shelf-cabinet rounded-2xl border-2 border-white/20 bg-[#050d14]/90 shadow-glass-lg overflow-hidden divide-y-2 divide-white/20">
                  {bottomUpShelves.map((shelfGroup) => {
                    const slotKey = `${rackGroup.rack}-${shelfGroup.shelf}`;
                    const isZoneLit =
                      wrongShelfSim
                        ? (previewLitSlot || defaultTargetSlotKey) === slotKey
                        : previewLitSlot === slotKey;
                    const bookCount = shelfGroup.books.length;
                    const isDense = bookCount >= 5;

                    return (
                      <div
                        key={slotKey}
                        className={`relative px-3.5 sm:px-4 pt-7 pb-3 transition-all duration-300 ${
                          wrongShelfSim
                            ? 'shelf-bay-wrong-alert'
                            : isZoneLit
                            ? 'shelf-bay-lit'
                            : 'shelf-bay-idle bg-gradient-to-b from-white/[0.03] to-black/25'
                        }`}
                      >
                        {/* 15-LED WS2812B Rack Strip along top inner shelf lip:
                            [1 margin] [3 Slot1] [2 gap] [3 Slot2] [2 gap] [3 Slot3] [1 margin] */}
                        <div
                          aria-label={`15-LED WS2812B strip for Rack ${rackGroup.rack} Shelf ${shelfGroup.shelf}`}
                          className="absolute inset-x-3 top-2 flex items-center justify-between gap-1 rounded-full bg-black/45 border border-white/10 px-1.5 py-1"
                        >
                          {Array.from({ length: RACK_LED_COUNT }, (_, ledIdx) => {
                            const pixel = getLedPixelPresentation(ledIdx, {
                              targetSlot: activeSlotNumber,
                              isZoneLit,
                              isWrongShelfSim: wrongShelfSim,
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

                        {/* Upright Books: evenly spaced at realistic book proportions for <=3, auto-shrinking for excess books */}
                        <div className="min-h-[152px] flex items-end justify-evenly gap-2 sm:gap-3 pt-2 pb-3">
                          {shelfGroup.books.map((book) => {
                            const isSelected = selectedBook?.id === book.id;
                            return (
                              <button
                                key={book.id}
                                type="button"
                                onClick={() => handleSelectBook(book)}
                                title={`${book.name} (${book.id})`}
                                className={`shelf-book-card group relative flex-1 min-w-0 max-w-[126px] h-[140px] sm:h-[148px] rounded-xl border text-left flex flex-col justify-between transition-all duration-200 hover:-translate-y-1.5 focus:outline-none ${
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

                                {/* Top Status Icon & Optional Limit Switch Pin */}
                                <div className="pl-2.5 flex items-center justify-between gap-1">
                                  <div className="flex items-center gap-1 min-w-0">
                                    <span
                                      className={`font-mono text-[9px] font-bold uppercase ${
                                        book.active ? 'text-emerald-300' : 'text-amber-300'
                                      }`}
                                    >
                                      {book.active ? 'IN' : 'OUT'}
                                    </span>
                                    {book.slot && (
                                      <span className="rounded bg-cyan-400/20 border border-cyan-300/35 px-1 font-mono text-[8px] font-bold text-cyan-200">
                                        Slot{book.slot}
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

                                {/* Bottom RFID Tag Mini Chip */}
                                <div className="pl-2.5 pt-1.5 border-t border-white/10">
                                  <span className="block font-mono text-[9px] text-slate-300 truncate">
                                    {book.id}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Shelf Base Ledge & Bottom-Left Label (matches sketch) */}
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/15">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-200">
                              Shelf {shelfGroup.shelf}
                            </span>
                            <span className="font-mono text-[10px] text-slate-400">
                              ({shelfGroup.books.length}{' '}
                              {shelfGroup.books.length === 1 ? 'book' : 'books'})
                            </span>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                              wrongShelfSim
                                ? isZoneLit
                                  ? 'bg-rose-500/25 text-rose-100 border border-rose-300/50'
                                  : 'bg-rose-500/15 text-rose-200 border border-rose-400/35'
                                : isZoneLit
                                ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/40'
                                : 'bg-white/[0.04] text-slate-400 border border-white/10'
                            }`}
                          >
                            {wrongShelfSim ? (
                              <AlertTriangle className="h-3 w-3" />
                            ) : (
                              <Sparkles className="h-3 w-3" />
                            )}
                            {wrongShelfSim
                              ? isZoneLit
                                ? `RED BLINK + SLOT #${activeSlotNumber} GREEN`
                                : 'RED BLINK ALARM'
                              : isZoneLit
                              ? `SLOT #${activeSlotNumber} GREEN + GRADIENT`
                              : 'LED STANDBY'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
