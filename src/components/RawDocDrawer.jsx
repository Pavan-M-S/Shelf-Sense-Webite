import React, { useEffect, useState } from 'react';
import { Check, Copy, Cpu, FileJson, Terminal, X } from 'lucide-react';
import {
  COLLECTION_META,
  COLLECTION_NAMES,
  SWITCH_CLI_COMMANDS,
  formatHeapDelta,
  maskUid,
  toFirestoreSerializableDoc,
} from '../core/schemas.js';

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

export default function RawDocDrawer({ doc, collectionName, onClose, maskUidKeys = [] }) {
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
