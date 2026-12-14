# ShelfSense — Smart RFID & Switch-Based Library Rack

**Team Epic Crafterz** — M.A. Pavan & S. Abdul Rehan (Grade 9, The Aditya Birla Public School, Nandyal, Andhra Pradesh)  
**CBSE Science Exhibition** | Team ID: `T26839871` | Sub-Theme: *Mathematical Modelling and Computational Thinking* | Aligned with **UN SDG 4 (Quality Education — Target 4.A)**

---

## Overview

ShelfSense eliminates misplaced library books before they occur using:
- **ESP32 DevKit V1** (Dual-Core Xtensa LX6 @ 240 MHz, FreeRTOS AMP — Core 1 polls RFID/switches/LCD; Core 0 executes async Cloud Firestore TLS sync via a bounded FIFO queue `N = 10` and a 20-record offline NVS Flash buffer `off_logs`)
- **MFRC522 13.56 MHz SPI Reader** (strictly 3.3V rail) + Passive **MIFARE Classic 1K** cards & tags
- **Selective SG90 / MG90S Servo Barriers** (`0°` locked for non-target shelves, `90°` unlocked for the mapped shelf with a 15s–18s non-blocking countdown timer)
- **Back-Wall Mechanical Roller-Lever Verification Switches** confirming true physical book insertion prior to re-locking
- **20×4 / 16×2 I2C LCD (PCF8574)**, Status LEDs, and **5V Active Piezo Buzzer**

### Two Strictly Separated Web Modes
1. **Public / Customer Showcase (`CustomerShowcase.jsx`)** — Strictly read-only scrollytelling portal with multi-zone dynamic backgrounds, Apple iOS-inspired adaptive Liquid Glass surfaces, live KPI telemetry, an interactive Physical Rack & Shelf Map, masked patron UIDs, and searchable/sortable public tabs. Zero write/edit/delete controls exist in this mode.
2. **Passcode-Protected Developer Admin Panel (`DeveloperAdminPanel.jsx`)** — Unlocked via `Admin Access` (`Ctrl+Shift+A` / `Cmd+Shift+A`) against `src/config/secrets.local.js`. Provides full real-time Cloud Firestore `onSnapshot` CRUD, inline editing, one-click boolean toggles, multi-column sorting, faceted filtering, column visibility persistence, CSV/JSON export, and a side-by-side ESP32 `stateBefore`/`stateAfter` & `serialOutput` inspector drawer across all 4 collections (`book_names`, `student_names`, `library_logs`, `commands-log`).

---

## Local Setup & `.gitignore` Secrets

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create your local secrets file from the tracked template (already ignored in `.gitignore`):
   ```bash
   cp src/config/secrets.example.js src/config/secrets.local.js
   ```
3. Fill in `ADMIN_CONFIG` and `FIREBASE_CONFIG` inside `src/config/secrets.local.js`.
   - **Never commit `src/config/secrets.local.js`, `.env.local`, or `.env*.local`.**
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Run core unit tests and production build verification:
   ```bash
   npm test
   npm run build
   ```

---

## Cross-Platform React Native Readiness

All Firebase initialization, `onSnapshot` listeners, schema validators, passcode verification, and table sorting/filtering/export logic live in DOM-free modules under `src/core/` (`authGuard.js`, `schemas.js`, `tableEngine.js`) and `src/hooks/` (`useFirestoreCollection.js`, `useShelfAdmin.js`), allowing direct reuse inside a React Native / Expo client.

---

## Cloud Firestore Collections & Security Rules Guidance

ShelfSense uses four root collections in Firestore (`(default)` in `eur3`):
- `book_names` — Document ID: Uppercase Hex RFID Tag UID (`active`, `name`, `rack`, `shelf`)
- `student_names` — Document ID: Uppercase Hex Card UID (`active`, `name`)
- `library_logs` — Document ID: `YYYY-MM-DD_HHMMSS` (`bookTitle`, `bookUID`, `eventType`, `loginTime`, `rack`, `shelf`, `statusNote`, `studentName`, `studentUID`, `timestamp`)
- `commands-log` — Document ID: `YYYY-MM-DD_HHMMSS` (`actionSummary`, `command`, `docId`, `executionStatus`, `freeHeapAfter`, `freeHeapBefore`, `serialOutput`, `stateAfter`, `stateBefore`, `systemMode`, `timestamp`)

### Recommended Production Firestore Rules Hardening
During school exhibition prototyping where the ESP32 firmware and Developer Admin Panel write directly to Firestore, pair client-side passcode gating with scoped Firestore rules (or Firebase Auth custom claims / App Check in production) so unauthenticated public clients only hold `read` access:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Public read-only portal access for catalogue & activity inspection
    match /book_names/{uid} {
      allow read: if true;
      allow write: if request.auth != null; // Restrict writes to authenticated admin / service token
    }
    match /student_names/{uid} {
      allow read: if true;
      allow write: if request.auth != null;
    }
    match /library_logs/{docId} {
      allow read: if true;
      allow write: if request.auth != null;
    }
    match /commands-log/{docId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null;
    }
  }
}
```
