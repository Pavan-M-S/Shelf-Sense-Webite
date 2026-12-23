import React, { useEffect, useMemo, useState } from 'react';
import { BookMarked, CheckCircle2, Layers, ShieldAlert, Sparkles } from 'lucide-react';

/**
 * Interactive Visual Smart Rack Map (strictly read-only).
 * Renders physical library racks side-by-side with shelves stacked bottom-up
 * (Shelf 1 at the bottom, Shelf 2+ above) and Firestore books standing upright
 * on each shelf bay with interactive WS2812B LED strip zone preview.
 */
export default function SmartRackVisualizer({ rackGroups = [], loading = false, error = null }) {
  const [selectedRack, setSelectedRack] = useState('all');
  const [selectedBookId, setSelectedBookId] = useState(null);
  const [previewLitSlot, setPreviewLitSlot] = useState(null);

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
    if (!previewLitSlot) return undefined;
    const timer = setTimeout(() => {
      setPreviewLitSlot(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [previewLitSlot]);

  const visibleRacks = useMemo(() => {
    if (selectedRack === 'all') return rackGroups;
    return rackGroups.filter((group) => String(group.rack) === String(selectedRack));
  }, [rackGroups, selectedRack]);

  const handleSelectBook = (book) => {
    setSelectedBookId(book.id);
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
            Live physical bookshelf layout from Firestore <code className="font-mono text-cyan-300">book_names</code> (Shelf 1 at bottom, stacking upward). Click any upright book to preview its WS2812B LED zone.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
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
                  {selectedBook.slot ? ` • Slot #${selectedBook.slot}` : ' • Auto Slot'}
                </span>{' '}
                — Illuminates the target 15-LED WS2812B zone and verifies physical return placement via wired limit switches when active.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPreviewLitSlot(`${selectedBook.rack}-${selectedBook.shelf}`)}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 px-3.5 py-1.5 font-mono text-xs font-semibold text-emerald-200 hover:bg-emerald-400/30 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Highlight LED Zone
          </button>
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
                    const isZoneLit = previewLitSlot === slotKey;
                    const bookCount = shelfGroup.books.length;
                    const isDense = bookCount >= 5;

                    return (
                      <div
                        key={slotKey}
                        className={`relative px-3.5 sm:px-4 pt-5 pb-3 transition-all duration-300 ${
                          isZoneLit
                            ? 'shelf-bay-lit'
                            : 'shelf-bay-idle bg-gradient-to-b from-white/[0.03] to-black/25'
                        }`}
                      >
                        {/* WS2812B LED Strip Bar along top inner shelf lip */}
                        <div
                          aria-hidden="true"
                          className={`absolute inset-x-3 top-1.5 h-1 rounded-full transition-all duration-300 ${
                            isZoneLit
                              ? 'shelf-led-bar-lit'
                              : 'bg-white/[0.08]'
                          }`}
                        />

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
                              isZoneLit
                                ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/40'
                                : 'bg-white/[0.04] text-slate-400 border border-white/10'
                            }`}
                          >
                            <Sparkles className="h-3 w-3" />
                            {isZoneLit ? 'WS2812B LIT' : 'LED STANDBY'}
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
