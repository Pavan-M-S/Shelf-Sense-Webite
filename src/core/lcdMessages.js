/**
 * Exact 16×2 HD44780 LCD message formatter & state table synchronized
 * character-for-character with ShelfSense ESP32 firmware `src/main.cpp`.
 * Pure, DOM-free module compatible with Web React and React Native.
 */

import { getHardcodedSwitchForBookId } from './schemas.js';

export const LCD_COLUMNS = 16;
export const LCD_ROWS = 2;

/**
 * Mirrors firmware `lcdWriteRowPadded()` — truncates to 16 columns and pads
 * trailing ASCII spaces to preserve exact 16×2 HD44780 centering/alignment.
 */
export function padLcd16(text = '') {
  const clean = String(text ?? '').replace(/[\r\n]+/g, ' ');
  return clean.slice(0, LCD_COLUMNS).padEnd(LCD_COLUMNS, ' ');
}

/**
 * Exact static 16×2 LCD screens copied verbatim from `src/main.cpp`.
 */
export const LCD_SCREENS = {
  BOOT_WELCOME: {
    line1: '  ABPS Nandyal  ',
    line2: '    Welcome!    ',
    source: 'main.cpp:5833',
  },
  BOOT_BRAND: {
    line1: '   ShelfSense   ',
    line2: ' Smart Library  ',
    source: 'main.cpp:5835',
  },
  BOOT_READY: {
    line1: 'ShelfSense Ready',
    line2: ' Smart Library  ',
    source: 'main.cpp:3153',
  },
  IDLE_STANDBY: {
    line1: 'Please Tap Your ',
    line2: 'Student ID Card ',
    source: 'main.cpp:1870',
  },
  STUDENT_READY_FALLBACK: {
    line1: 'Student Ready   ',
    line2: 'Tap Book Tag... ',
    source: 'main.cpp:1864',
  },
  BOOK_RETURNED: {
    line1: 'Book Returned!  ',
    line2: '  Successful!   ',
    source: 'main.cpp:5594',
  },
  BOOK_NOT_RETURNED: {
    line1: 'Warning: Book   ',
    line2: 'Not Returned!   ',
    source: 'main.cpp:5670',
  },
  WRONG_SPOT: {
    line1: 'Book Placed In  ',
    line2: '  Wrong Spot!   ',
    source: 'main.cpp:5221',
  },
  CARD_SUSPENDED: {
    line1: ' Card Suspended ',
    line2: ' Contact Admin  ',
    source: 'main.cpp:4871',
  },
  BOOK_SUSPENDED: {
    line1: 'Book Unavailable',
    line2: ' Contact Admin  ',
    source: 'main.cpp:5713',
  },
  WRONG_ORDER_STEP1: {
    line1: 'Tap Student Tag ',
    line2: 'First! (NotBook)',
    source: 'main.cpp:4891',
  },
  WRONG_ORDER_STEP2: {
    line1: 'Please Tap Book ',
    line2: 'Tag (Not Stu ID)',
    source: 'main.cpp:5738',
  },
  SECURITY_STEP1: {
    line1: 'Unrecognized ID ',
    line2: ' Access Denied! ',
    source: 'main.cpp:4909',
  },
  SECURITY_STEP2: {
    line1: 'Unrecognized ID ',
    line2: 'Unknown Book Tag',
    source: 'main.cpp:5763',
  },
  SESSION_EXPIRED: {
    line1: 'Session Expired ',
    line2: 'Please Try Again',
    source: 'main.cpp:6427',
  },
  DATA_UPDATED: {
    line1: ' Data Updated!  ',
    line2: ' Sync Complete! ',
    source: 'main.cpp:6381',
  },
  ROM_EMPTY: {
    line1: '   ROM Empty    ',
    line2: 'System Rest Mode',
    source: 'main.cpp:4779',
  },
  REST_MODE: {
    line1: 'System Rest Mode',
    line2: 'Please Wait...  ',
    source: 'main.cpp:4781',
  },
  WIFI_ERROR: {
    line1: 'wifi connection ',
    line2: '     error      ',
    source: 'main.cpp:2374',
  },
};

export function formatStudentGreetingLine(studentName = '') {
  const clean = String(studentName ?? '').trim();
  if (!clean) return LCD_SCREENS.STUDENT_READY_FALLBACK.line1;
  return padLcd16(`Hi ${clean.slice(0, 13)}`);
}

export function formatShelfRackLine(shelf = 1, rack = 1) {
  const s = Number(shelf) > 0 ? Math.trunc(Number(shelf)) : 1;
  const r = Number(rack) > 0 ? Math.trunc(Number(rack)) : 1;
  return padLcd16(`Shelf:${s}  Rack:${r}`);
}

export function formatPlacementPromptScreen({
  shelf = 1,
  rack = 1,
  remSec = 18,
  hasTargetSwitches = true,
  bookTitle = '',
  phase = null, // 'title' | 'prompt' | 'rack' | null (auto-select from remSec)
} = {}) {
  const sec = Math.max(0, Math.min(99, Math.trunc(Number(remSec) || 0)));
  const secStr = String(sec).padStart(2, ' ');

  if (phase === 'title' && bookTitle) {
    return {
      line1: padLcd16(bookTitle),
      line2: formatShelfRackLine(shelf, rack),
      tone: 'normal',
    };
  }

  const usePrompt = phase ? phase === 'prompt' : Math.floor(sec / 2) % 2 === 0;
  if (usePrompt) {
    return {
      line1: 'Plz Put Book In ',
      line2: padLcd16(`Given Place ${secStr}s `),
      tone: 'normal',
    };
  }

  return {
    line1: formatShelfRackLine(shelf, rack),
    line2: padLcd16(hasTargetSwitches ? `Put Book (${secStr}s)  ` : `Guidance (${secStr}s)  `),
    tone: 'normal',
  };
}

/**
 * Returns the exact 16×2 LCD lines for HeroBookGraphic stages `'1'`..`'4'`.
 */
export function getLcdScreenForStage(
  stageId,
  { studentName = '', bookTitle = '', shelf = 1, rack = 1, remSec = 18, phase = 'prompt' } = {}
) {
  switch (String(stageId)) {
    case '1':
      return { ...LCD_SCREENS.IDLE_STANDBY, tone: 'normal' };
    case '2':
      return {
        line1: formatStudentGreetingLine(studentName),
        line2: 'Tap Book Tag... ',
        tone: 'normal',
      };
    case '3':
      return formatPlacementPromptScreen({
        shelf,
        rack,
        remSec,
        bookTitle,
        phase,
      });
    case '4':
      return { ...LCD_SCREENS.BOOK_RETURNED, tone: 'success' };
    default:
      return { ...LCD_SCREENS.IDLE_STANDBY, tone: 'normal' };
  }
}

/**
 * Returns the exact 16×2 LCD screen shown by `src/main.cpp` for a Firestore `library_logs` record.
 */
export function getLcdScreenForEvent(log, { page = 0 } = {}) {
  if (!log || typeof log !== 'object') {
    return { ...LCD_SCREENS.IDLE_STANDBY, tone: 'normal' };
  }

  const eventType = String(log.eventType ?? '').trim().toUpperCase();
  const shelf = Number(log.shelf) > 0 ? Math.trunc(Number(log.shelf)) : 1;
  const rack = Number(log.rack) > 0 ? Math.trunc(Number(log.rack)) : 1;

  switch (eventType) {
    case 'STUDENT_SCAN_SUCCESS':
      return {
        line1: formatStudentGreetingLine(log.studentName),
        line2: 'Tap Book Tag... ',
        tone: 'normal',
      };
    case 'BOOK_RETURNED':
      return { ...LCD_SCREENS.BOOK_RETURNED, tone: 'success' };
    case 'BOOK_PROCESSED':
      return {
        line1: padLcd16(log.bookTitle || 'Book Found!'),
        line2: formatShelfRackLine(shelf, rack),
        tone: 'normal',
      };
    case 'BOOK_WRONG_SHELF': {
      if (page % 2 === 0) {
        return { ...LCD_SCREENS.WRONG_SPOT, tone: 'alert' };
      }
      const swMatch = String(log.switchInfo ?? '').match(/SW#(\d+)/i);
      const wrongSwId = swMatch ? Number(swMatch[1]) : null;
      const mapped = getHardcodedSwitchForBookId(log.bookId);
      const moveShelf = mapped?.shelf ?? shelf;
      const moveRack = mapped?.rack ?? rack;
      const moveSlot = mapped?.slot ?? (Number(log.slot) >= 1 && Number(log.slot) <= 3 ? Number(log.slot) : null);
      const moveLine = moveSlot
        ? `Move To S${moveShelf} R${moveRack}#${moveSlot} `
        : `Move To S${moveShelf} R${moveRack}   `;
      const row2 = wrongSwId ? `SW#${wrongSwId} Is Wrong!  ` : 'Wrong Spot!     ';
      return {
        line1: padLcd16(moveLine),
        line2: padLcd16(row2),
        tone: 'alert',
      };
    }
    case 'BOOK_NOT_RETURNED':
      return { ...LCD_SCREENS.BOOK_NOT_RETURNED, tone: 'warning' };
    case 'CARD_SUSPENDED':
      return { ...LCD_SCREENS.CARD_SUSPENDED, tone: 'warning' };
    case 'BOOK_SUSPENDED':
      return { ...LCD_SCREENS.BOOK_SUSPENDED, tone: 'warning' };
    case 'WRONG_TAG_ORDER': {
      const isStep1BookEarly = Boolean(String(log.bookTitle ?? '').trim());
      return {
        ...(isStep1BookEarly ? LCD_SCREENS.WRONG_ORDER_STEP1 : LCD_SCREENS.WRONG_ORDER_STEP2),
        tone: 'warning',
      };
    }
    case 'SECURITY_ALERT': {
      const isStep2UnknownBook =
        String(log.bookUID ?? '').toUpperCase() === 'UNKNOWN' ||
        String(log.bookTitle ?? '').toUpperCase() === 'UNKNOWN' ||
        String(log.action ?? '').toLowerCase().includes('book');
      return {
        ...(isStep2UnknownBook ? LCD_SCREENS.SECURITY_STEP2 : LCD_SCREENS.SECURITY_STEP1),
        tone: 'alert',
      };
    }
    case 'SESSION_TIMEOUT':
      return { ...LCD_SCREENS.SESSION_EXPIRED, tone: 'warning' };
    default:
      return { ...LCD_SCREENS.IDLE_STANDBY, tone: 'normal' };
  }
}

/**
 * Compact catalog of firmware LCD states for the Developer Admin Panel reference strip.
 */
export const LCD_REFERENCE_ENTRIES = [
  { label: 'Idle Standby', ...LCD_SCREENS.IDLE_STANDBY },
  { label: 'Student Verified', line1: 'Hi <name..13>   ', line2: 'Tap Book Tag... ', source: 'main.cpp:1862' },
  { label: 'Guidance (Even 2s)', line1: 'Plz Put Book In ', line2: 'Given Place 18s ', source: 'main.cpp:5424' },
  { label: 'Guidance (Odd 2s)', line1: 'Shelf:1  Rack:1 ', line2: 'Put Book (17s)  ', source: 'main.cpp:5427' },
  { label: 'Book Returned', ...LCD_SCREENS.BOOK_RETURNED },
  { label: 'Wrong Spot (Page 0)', ...LCD_SCREENS.WRONG_SPOT },
  { label: 'Wrong Spot (Page 1)', line1: 'Move To S1 R2#1 ', line2: 'SW#2 Is Wrong!  ', source: 'main.cpp:5354' },
  { label: 'Timeout (18s)', ...LCD_SCREENS.BOOK_NOT_RETURNED },
  { label: 'Session Expired', ...LCD_SCREENS.SESSION_EXPIRED },
  { label: 'Card Suspended', ...LCD_SCREENS.CARD_SUSPENDED },
  { label: 'Book Unavailable', ...LCD_SCREENS.BOOK_SUSPENDED },
  { label: 'Wrong Order (Step 1)', ...LCD_SCREENS.WRONG_ORDER_STEP1 },
  { label: 'Wrong Order (Step 2)', ...LCD_SCREENS.WRONG_ORDER_STEP2 },
  { label: 'Unknown Card', ...LCD_SCREENS.SECURITY_STEP1 },
  { label: 'Unknown Book', ...LCD_SCREENS.SECURITY_STEP2 },
  { label: 'Cloud Sync Done', ...LCD_SCREENS.DATA_UPDATED },
  { label: 'Wi-Fi Error', ...LCD_SCREENS.WIFI_ERROR },
];
