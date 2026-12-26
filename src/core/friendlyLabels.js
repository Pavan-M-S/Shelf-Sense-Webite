/**
 * Plain-English display labels for client-facing public ShelfSense views.
 * Keeps raw firmware/Firestore enums strictly inside the Developer Admin Panel.
 */

const FRIENDLY_EVENT_MAP = {
  STUDENT_SCAN_SUCCESS: { label: 'Signed In', tone: 'info' },
  BOOK_RETURNED: { label: 'Returned', tone: 'positive' },
  BOOK_PROCESSED: { label: 'Checked In', tone: 'positive' },
  BOOK_WRONG_SHELF: { label: 'Wrong Spot', tone: 'alert' },
  BOOK_NOT_RETURNED: { label: 'Not Placed Back', tone: 'warning' },
  WRONG_TAG_ORDER: { label: 'Scan Card First', tone: 'warning' },
  SECURITY_ALERT: { label: 'Alert', tone: 'alert' },
  CARD_SUSPENDED: { label: 'Card Paused', tone: 'alert' },
  BOOK_SUSPENDED: { label: 'Book Paused', tone: 'alert' },
  SESSION_TIMEOUT: { label: 'Timed Out', tone: 'warning' },
};

export function getFriendlyEventInfo(eventType) {
  const key = String(eventType ?? '').trim().toUpperCase();
  if (FRIENDLY_EVENT_MAP[key]) return FRIENDLY_EVENT_MAP[key];
  if (!key) return { label: 'Activity', tone: 'neutral' };
  const words = key
    .toLowerCase()
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  return { label: words.join(' '), tone: 'neutral' };
}

export function formatShelfLabel(shelf) {
  const n = Number(shelf);
  if (n === 1) return 'Shelf 1 (Left)';
  if (n === 2) return 'Shelf 2 (Right)';
  if (Number.isFinite(n) && n > 0) return `Shelf ${n}`;
  return 'Shelf —';
}

export function formatRackLabel(rack) {
  const n = Number(rack);
  if (n === 1) return 'Rack 1 (Bottom)';
  if (n === 2) return 'Rack 2 (Top)';
  if (Number.isFinite(n) && n > 0) return `Rack ${n}`;
  return 'Rack —';
}

export function formatLocationSummary(shelf, rack, slot = null) {
  const shelfText = Number(shelf) > 0 ? formatShelfLabel(shelf) : null;
  const rackText = Number(rack) > 0 ? formatRackLabel(rack) : null;
  const slotText = Number(slot) >= 1 && Number(slot) <= 3 ? `Spot ${Number(slot)}` : null;
  const parts = [shelfText, rackText, slotText].filter(Boolean);
  return parts.length > 0 ? parts.join(' • ') : 'Location pending';
}

export function formatFriendlyReturnStatus(status) {
  const map = {
    RETURNED_SWITCH_ACTIVE: 'Confirmed on shelf',
    WRONG_SHELF_PLACED: 'Placed in the wrong spot',
    NOT_RETURNED_TIMEOUT: 'Not placed back in time',
    GUIDANCE_ONLY_NO_SWITCH: 'Spot shown on lights',
    WAITING_BOOK_SCAN: 'Waiting for book scan',
    ABANDONED_BEFORE_BOOK: 'Session ended early',
    FAILED: 'Needs attention',
    'N/A': '—',
  };
  const key = String(status ?? '').trim().toUpperCase();
  return map[key] || '—';
}
