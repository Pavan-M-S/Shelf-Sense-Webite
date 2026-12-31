import React, { useEffect, useState } from 'react';
import { BookOpen, Check, Copy, Cpu, FileJson, Terminal, X } from 'lucide-react';
import {
  COLLECTION_META,
  COLLECTION_NAMES,
  SWITCH_CLI_COMMANDS,
  formatHeapDelta,
  getHardcodedSwitchForBookId,
  isLibraryLogCollection,
  maskUid,
  toFirestoreSerializableDoc,
} from '../core/schemas.js';
import { getLcdScreenForEvent } from '../core/lcdMessages.js';
import {
  formatFriendlyReturnStatus,
  formatLocationSummary,
  getFriendlyEventInfo,
} from '../core/friendlyLabels.js';

function formatStateSnapshot(raw) {
  if (!raw || typeof raw !== 'string') return '—';
  const trimmed = raw.trim();
  if (!trimmed) return '—';
  try {
    const parsed = JSON.parse(trimmed);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return trimmed;
  }
}

export default function RawDocDrawer({
  doc,
  collectionName,
  onClose,
  maskUidKeys = [],
  friendly = false,
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!doc) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [doc, onClose]);

  if (!doc) return null;

  const meta = COLLECTION_META[collectionName] || {
    title: collectionName,
    idLabel: 'Document ID',
  };

  const rawSerializable = toFirestoreSerializableDoc(collectionName, doc);
  const serializable = { ...rawSerializable };
  for (const key of maskUidKeys) {
    if (key === 'id' && serializable._docId) {
      serializable._docId = maskUid(serializable._docId);
    } else if (serializable[key]) {
      serializable[key] = maskUid(serializable[key]);
    }
  }
  const displayId = maskUidKeys.includes('id') ? maskUid(doc.id) : doc.id;
  const prettyJson = JSON.stringify(serializable, null, 2);
  const isCommandLog = collectionName === COLLECTION_NAMES.COMMANDS_LOG;

  if (friendly) {
    const isBook = collectionName === COLLECTION_NAMES.BOOKS;
    const isStudent = collectionName === COLLECTION_NAMES.STUDENTS;
    const eventInfo = doc.eventType ? getFriendlyEventInfo(doc.eventType) : null;
    const friendlyTitle = isBook
      ? doc.name || 'Book'
      : isStudent
      ? doc.name || 'Library Member'
      : doc.bookTitle || eventInfo?.label || 'Activity Details';

    return (
      <div
        className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-label="Item Details"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="liquid-glass-strong liquid-glass-dialog h-full w-full max-w-md border-l border-white/15 flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-400/15 border border-cyan-300/30 text-cyan-300">
                <BookOpen className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                  {isBook ? 'Book Details' : isStudent ? 'Member Details' : 'Activity Details'}
                </p>
                <h3 className="text-base font-bold text-white truncate">{friendlyTitle}</h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="rounded-xl p-2 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-sm">
            {isBook && (
              <>
                <div className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-1">
                  <span className="text-xs text-slate-400">Status</span>
                  <p className={`font-semibold ${doc.active ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {doc.active ? 'Available on shelf' : 'Currently unavailable'}
                  </p>
                </div>
                {doc.bookId && (
                  <div className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-1">
                    <span className="text-xs text-slate-400">Book ID</span>
                    <p className="font-mono font-semibold text-cyan-200">#{doc.bookId}</p>
                  </div>
                )}
                <div className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-1">
                  <span className="text-xs text-slate-400">Home Location</span>
                  <p className="font-semibold text-white">
                    {formatLocationSummary(
                      doc.shelf,
                      doc.rack,
                      getHardcodedSwitchForBookId(doc.bookId)?.slot || doc.slot
                    )}
                  </p>
                </div>
              </>
            )}

            {isStudent && (
              <>
                <div className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-1">
                  <span className="text-xs text-slate-400">Card Status</span>
                  <p className={`font-semibold ${doc.active ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {doc.active ? 'Active member' : 'Paused'}
                  </p>
                </div>
                <div className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-1">
                  <span className="text-xs text-slate-400">Card Number (Private)</span>
                  <p className="font-mono text-xs text-cyan-200">{displayId}</p>
                </div>
              </>
            )}

            {!isBook && !isStudent && (
              <>
                {eventInfo && (
                  <div className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-1">
                    <span className="text-xs text-slate-400">Update</span>
                    <p className="font-semibold text-white">{eventInfo.label}</p>
                  </div>
                )}
                {doc.bookTitle && (
                  <div className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-1">
                    <span className="text-xs text-slate-400">Book</span>
                    <p className="font-semibold text-white">{doc.bookTitle}</p>
                  </div>
                )}
                {(doc.shelf > 0 || doc.rack > 0) && (
                  <div className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-1">
                    <span className="text-xs text-slate-400">Shelf Location</span>
                    <p className="font-semibold text-white">
                      {formatLocationSummary(doc.shelf, doc.rack)}
                    </p>
                  </div>
                )}
                {doc.studentName && (
                  <div className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-1">
                    <span className="text-xs text-slate-400">Student</span>
                    <p className="font-semibold text-white">
                      {doc.studentName}
                      {doc.studentUID && (
                        <span className="ml-2 font-mono text-xs text-slate-400">
                          ({maskUid(doc.studentUID)})
                        </span>
                      )}
                    </p>
                  </div>
                )}
                {doc.returnStatus && doc.returnStatus !== 'N/A' && (
                  <div className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-1">
                    <span className="text-xs text-slate-400">Outcome</span>
                    <p className="text-slate-200">{formatFriendlyReturnStatus(doc.returnStatus)}</p>
                  </div>
                )}
                {doc.timestamp && (
                  <div className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-1">
                    <span className="text-xs text-slate-400">Time</span>
                    <p className="font-mono text-xs text-slate-200">{doc.timestamp}</p>
                  </div>
                )}
                {doc.statusNote && (
                  <div className="rounded-2xl bg-black/35 border border-white/10 p-4 space-y-1">
                    <span className="text-xs text-slate-400">Note</span>
                    <p className="text-slate-200">{doc.statusNote}</p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(prettyJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Document Inspector"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="liquid-glass-strong liquid-glass-dialog h-full w-full max-w-2xl border-l border-white/15 flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-400/15 border border-cyan-300/30 text-cyan-300">
              {isCommandLog ? <Terminal className="h-5 w-5" /> : <FileJson className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-widest text-cyan-300">
                {doc._collectionPath || collectionName} • {meta.idLabel}
              </p>
              <h3 className="text-sm sm:text-base font-bold text-white font-mono truncate">
                {displayId}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyJson}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/15 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                  <span className="text-emerald-200">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy JSON</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close inspector"
              className="rounded-xl p-2 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {isLibraryLogCollection(collectionName) && (() => {
            const lcd = getLcdScreenForEvent(doc, { page: 0 });
            const lcdAlt =
              doc.eventType === 'BOOK_WRONG_SHELF'
                ? getLcdScreenForEvent(doc, { page: 1 })
                : null;
            const boxClass =
              lcd.tone === 'alert'
                ? 'bg-[#2a090d] border-rose-400/55 text-rose-200'
                : lcd.tone === 'warning'
                ? 'bg-[#241b07] border-amber-400/45 text-amber-200'
                : 'bg-[#041d15] border-emerald-400/35 text-emerald-300';
            return (
              <div className="rounded-2xl bg-black/40 border border-white/10 p-4 space-y-2.5">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400 block">
                  ESP32 16×2 LCD Output (from src/main.cpp)
                </span>
                <div className="flex flex-wrap gap-2.5">
                  <div className={`rounded-xl border px-3 py-2 font-mono text-xs leading-snug shadow-inner ${boxClass}`}>
                    <div className="whitespace-pre tracking-wider">{lcd.line1}</div>
                    <div className="whitespace-pre tracking-wider opacity-90">{lcd.line2}</div>
                  </div>
                  {lcdAlt && (
                    <div className={`rounded-xl border px-3 py-2 font-mono text-xs leading-snug shadow-inner ${boxClass}`}>
                      <div className="whitespace-pre tracking-wider">{lcdAlt.line1}</div>
                      <div className="whitespace-pre tracking-wider opacity-90">{lcdAlt.line2}</div>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
          {collectionName === COLLECTION_NAMES.BOOKS && (() => {
            const mappedSw = getHardcodedSwitchForBookId(doc.bookId);
            const hasMismatch =
              mappedSw &&
              (Number(doc.shelf) !== mappedSw.shelf || Number(doc.rack) !== mappedSw.rack);
            return (
              <div className="rounded-2xl bg-black/40 border border-white/10 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    Option B Switch Binding (`book-id`)
                  </span>
                  <span className="font-mono text-xs font-bold text-cyan-200">
                    {doc.bookId ? `book-id: ${doc.bookId}` : 'book-id: Unset'}
                  </span>
                </div>
                {mappedSw ? (
                  <div className="space-y-1.5 text-xs text-slate-200">
                    <p className="font-mono">
                      <span className="font-bold text-emerald-300">{mappedSw.docId}</span> • GPIO{' '}
                      {mappedSw.pin} • {mappedSw.pullup} • S{mappedSw.shelf} R{mappedSw.rack} (
                      {mappedSw.rack === 1 ? 'Bottom' : 'Top'}) Spot {mappedSw.slot} • LEDs{' '}
                      {mappedSw.ledRange}
                    </p>
                    {hasMismatch && (
                      <p className="rounded-xl bg-amber-400/10 border border-amber-400/35 px-3 py-1.5 font-mono text-[11px] text-amber-200">
                        Mismatch: Doc lists S{doc.shelf} R{doc.rack}, but {mappedSw.docId} is physically at S{mappedSw.shelf} R{mappedSw.rack}. Firmware uses {mappedSw.docId}&apos;s location for LED guidance.
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="font-mono text-[11px] text-slate-400">
                    {doc.bookId
                      ? `book-id ${doc.bookId} is outside 1–6 — safely unmapped (cannot steal SW1–SW6).`
                      : 'No book-id assigned — book is not bound to SW1–SW6.'}
                  </p>
                )}
              </div>
            );
          })()}
          {isCommandLog && (
            <>
              {/* Heap Memory & Execution Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    Command
                  </span>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <p className="font-mono text-sm font-semibold text-cyan-300 break-all">
                      {doc.command || '—'}
                    </p>
                    {SWITCH_CLI_COMMANDS.includes(String(doc.command || '').trim().toLowerCase()) && (
                      <span className="rounded-full bg-emerald-400/15 border border-emerald-400/30 px-2 py-0.5 font-mono text-[9px] font-semibold text-emerald-300">
                        SWITCH CLI
                      </span>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    Execution &amp; Mode
                  </span>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        doc.executionStatus === 'SUCCESS' || doc.executionStatus === 'COMPLETED'
                          ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/30'
                          : 'bg-amber-400/15 text-amber-200 border border-amber-400/30'
                      }`}
                    >
                      {doc.executionStatus || 'UNKNOWN'}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold border ${
                        doc.systemMode === 'REST_MODE'
                          ? 'bg-amber-400/15 text-amber-200 border-amber-400/30'
                          : 'bg-white/[0.05] text-slate-300 border-white/10'
                      }`}
                    >
                      {doc.systemMode || '—'}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Cpu className="h-3 w-3 text-emerald-300" />
                    ESP32 Free Heap Delta
                  </span>
                  <div className="mt-1 flex items-center gap-2 font-mono text-xs">
                    <span className="text-slate-300">
                      {doc.freeHeapBefore ?? '—'} → {doc.freeHeapAfter ?? '—'}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        doc.heapDelta === null
                          ? 'bg-white/5 text-slate-400'
                          : doc.heapDelta < 0
                          ? 'bg-amber-400/15 text-amber-200'
                          : 'bg-emerald-400/15 text-emerald-300'
                      }`}
                    >
                      {formatHeapDelta(doc.heapDelta)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Summary */}
              <div className="rounded-2xl bg-black/35 border border-white/10 p-3.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Action Summary
                </p>
                <p className="mt-1 text-sm text-slate-100">{doc.actionSummary || '—'}</p>
              </div>

              {/* Serial Output Terminal */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-cyan-300">
                    ESP32 Serial Monitor Output
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">115200 baud</span>
                </div>
                <pre className="rounded-2xl bg-[#03070b] border border-cyan-400/20 p-4 font-mono text-xs leading-relaxed text-emerald-200 whitespace-pre-wrap break-words max-h-56 overflow-y-auto">
                  {doc.serialOutput || '(No serial output recorded)'}
                </pre>
              </div>

              {/* Side-by-Side State Diff Inspector */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-cyan-300">
                    NVS / RAM State Snapshot Diff
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    Includes cached Students, Books, Switches (...) &amp; Heap state
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#04090e] border border-white/10 p-3.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-amber-300 mb-2">
                      stateBefore
                    </div>
                    <pre className="font-mono text-[11px] leading-relaxed text-slate-300 whitespace-pre-wrap break-words max-h-56 overflow-y-auto">
                      {formatStateSnapshot(doc.stateBefore)}
                    </pre>
                  </div>

                  <div className="rounded-2xl bg-[#04090e] border border-emerald-400/20 p-3.5">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-300 mb-2">
                      stateAfter
                    </div>
                    <pre className="font-mono text-[11px] leading-relaxed text-emerald-100 whitespace-pre-wrap break-words max-h-56 overflow-y-auto">
                      {formatStateSnapshot(doc.stateAfter)}
                    </pre>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Raw Firestore JSON */}
          <div className="space-y-2">
            <span className="font-mono text-xs font-semibold text-slate-300">
              Raw Firestore Document JSON
            </span>
            <pre className="rounded-2xl bg-[#03070b] border border-white/12 p-4 font-mono text-xs leading-relaxed text-cyan-100 overflow-x-auto">
              {prettyJson}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
