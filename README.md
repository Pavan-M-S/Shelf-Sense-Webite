# ShelfSense — Smart RFID & Switch-Based Library Rack

**Team Epic Crafterz** — M.A. Pavan & S. Abdul Rehan (Grade 9, The Aditya Birla Public School, Nandyal, Andhra Pradesh)  
**CBSE Science Exhibition** | Team ID: `T26839871` | Sub-Theme: *Mathematical Modelling and Computational Thinking* | Aligned with **UN SDG 4 (Quality Education — Target 4.A)**

---

## Overview

ShelfSense prevents library misplacement and streamlines circulation using:
- **ESP32 DevKit V1** (Dual-Core Xtensa LX6 @ 240 MHz, FreeRTOS AMP — Core 1 Priority 3 polls RC522 RFID, 16×2 LCD, LEDs, Buzzer, WS2812B strip & hosts a Local LAN Dashboard on port `8080`; Core 0 Priority 1 executes Firebase Auth, 60s idle diff sync, 15s offline ROM log flush & async Firestore logging via bounded FIFO queues)
- **RC522 (MFRC522) 13.56 MHz SPI Reader** (`SCK=18`, `MISO=19`, `MOSI=23`, `SS=5`, `RST=4`, strictly **3.3V** rail) + Passive **MIFARE Classic 1K** cards & tags
- **60-LED WS2812B Addressable LED Strip** (`GPIO 13`, brightness capped at `60/255` for MB102 supply) divided into **4 Shelf Zones** (15 LEDs per zone: `0–14`, `15–29`, `30–44`, `45–59`)
- **16×2 I2C LCD Display (PCF8574)** (`SDA=21`, `SCL=22`, `5V/VIN`, `0x27`/`0x3F`), **Green/Red Status LEDs** (`GPIO 25`/`26`), and **Active Piezo Buzzer** (`GPIO 27`)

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

### Hosting Deployment (Vercel / Netlify)
Because `src/config/secrets.local.js` is gitignored, hosted builds won't include it automatically. Add all variables listed in `.env.example` (`VITE_ADMIN_PASSCODE`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, etc.) to your hosting provider's **Environment Variables** and redeploy.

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
