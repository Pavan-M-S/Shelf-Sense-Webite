import React, { useEffect, useMemo, useState } from 'react';
import { BookMarked, CheckCircle2, Layers, ShieldAlert, Sparkles } from 'lucide-react';

/**
 * Interactive Visual Smart Rack Map (strictly read-only).
 * Groups registered books dynamically by `rack` and `shelf` from Firestore `book_names`
 * and lets visitors inspect RFID coordinates & preview WS2812B LED zone guidance.
 */
export default function SmartRackVisualizer({ rackGroups = [], loading = false, error = null }) {
  const [selectedRack, setSelectedRack] = useState('all');
  const [selectedBook, setSelectedBook] = useState(null);
  const [previewLitSlot, setPreviewLitSlot] = useState(null);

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
    setSelectedBook(book);
    setPreviewLitSlot(`${book.rack}-${book.shelf}`);
  };

  if (loading && rackGroups.length === 0) {
    return (
      <div className="liquid-glass rounded-3xl p-6 animate-pulse space-y-4">
        <div className="h-6 w-52 rounded-lg bg-white/10" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-44 rounded-2xl bg-white/5" />
          <div className="h-44 rounded-2xl bg-white/5" />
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
            Click any book slot to verify its spatial hash{' '}
            <code className="font-mono text-cyan-300">f(uid) → (Shelf, Rack)</code> and
            preview its WS2812B shelf LED zone illumination.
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
              </div>
              <p className="mt-1 text-xs text-slate-300">
                Mapped to{' '}
                <span className="font-mono text-emerald-300">
                  Shelf {selectedBook.shelf} • Rack {selectedBook.rack}
                </span>{' '}
                — Illuminates the target 15-LED WS2812B zone on <span className="font-mono text-cyan-300">GPIO 13</span> and prints coordinates to the 16×2 I2C LCD.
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

      {/* Rack Grid */}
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
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {visibleRacks.map((rackGroup) => (
            <div
              key={rackGroup.rack}
              className="rounded-2xl bg-black/35 border border-white/12 p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-400/15 border border-cyan-300/30 font-mono text-xs font-bold text-cyan-300">
                    R{rackGroup.rack}
                  </span>
                  <span className="font-semibold text-white text-sm">
                    Physical Rack {rackGroup.rack}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {rackGroup.shelves.length}{' '}
                  {rackGroup.shelves.length === 1 ? 'Shelf' : 'Shelves'}
                </span>
              </div>

              <div className="space-y-3">
                {rackGroup.shelves.map((shelfGroup) => {
                  const slotKey = `${rackGroup.rack}-${shelfGroup.shelf}`;
                  const isZoneLit = previewLitSlot === slotKey;

                  return (
                    <div
                      key={slotKey}
                      className={`rounded-xl border p-3.5 transition-all duration-300 ${
                        isZoneLit
                          ? 'bg-emerald-500/[0.09] border-emerald-300/50 shadow-mint-pulse'
                          : 'bg-white/[0.025] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-200">
                            Shelf {shelfGroup.shelf}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            ({shelfGroup.books.length}{' '}
                            {shelfGroup.books.length === 1 ? 'book' : 'books'})
                          </span>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                            isZoneLit
                              ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/40'
                              : 'bg-white/[0.05] text-slate-400 border border-white/10'
                          }`}
                        >
                          <Sparkles className="h-3 w-3" />
                          {isZoneLit ? 'WS2812B ZONE LIT' : 'LED STRIP STANDBY'}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {shelfGroup.books.map((book) => {
                          const isSelected = selectedBook?.id === book.id;
                          return (
                            <button
                              key={book.id}
                              type="button"
                              onClick={() => handleSelectBook(book)}
                              className={`text-left rounded-xl border p-3 transition-all ${
                                isSelected
                                  ? 'border-cyan-300/60 bg-cyan-400/15'
                                  : book.active
                                  ? 'border-emerald-400/25 bg-emerald-400/[0.05] hover:border-emerald-300/45 hover:bg-emerald-400/[0.09]'
                                  : 'border-amber-400/25 bg-amber-500/[0.05] hover:border-amber-300/45 hover:bg-amber-500/[0.09]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-xs font-semibold text-white line-clamp-2 leading-snug">
                                  {book.name || 'Unnamed Book'}
                                </p>
                                {book.active ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300 mt-0.5" />
                                ) : (
                                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-300 mt-0.5" />
                                )}
                              </div>

                              <div className="mt-2.5 flex items-center justify-between gap-2">
                                <span className="font-mono text-[10px] text-slate-300 bg-black/40 border border-white/10 rounded px-1.5 py-0.5 truncate">
                                  {book.id}
                                </span>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                    book.active
                                      ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/30'
                                      : 'bg-rose-500/15 text-amber-200 border border-amber-400/30'
                                  }`}
                                >
                                  {book.active ? 'Available' : 'Unavailable'}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
