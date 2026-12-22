# ShelfSense — Smart RFID & Switch-Based Library Rack

**Team Epic Crafterz** — M.A. Pavan & S. Abdul Rehan (Grade 9, The Aditya Birla Public School, Nandyal, Andhra Pradesh)  
**CBSE Science Exhibition** | Team ID: `T26839871` | Sub-Theme: *Mathematical Modelling and Computational Thinking* | Aligned with **UN SDG 4 (Quality Education — Target 4.A)**

---

## Overview

ShelfSense prevents library misplacement and streamlines circulation using:
- **ESP32 DevKit V1** (Dual-Core Xtensa LX6 @ 240 MHz, FreeRTOS AMP — Core 1 Priority 3 polls RC522 RFID, Limit Switches `SW1–SW12` (30-pin) / `SW1–SW4` (38-pin), 16×2 LCD, LEDs, Buzzer, WS2812B strip (`GPIO 2` on 30-pin / `GPIO 13` on 38-pin) & hosts a Local LAN Dashboard on port `8080`; Core 0 Priority 1 executes Firebase sync, 20s idle `student_names`/`book_names` sync, alternate 20s idle `switches_connection` sync (`1st, 3rd, 5th…`), 15s offline ROM log flush & async Firestore logging via bounded FIFO queues)
- **RC522 (MFRC522) 13.56 MHz SPI Reader** (`SCK=18`, `MISO=19`, `MOSI=23`, `SS=5`, `RST=4`, strictly **3.3V** rail) + Passive **MIFARE Classic 1K** cards & tags
- **60-LED WS2812B Addressable LED Strip** (brightness capped at `60/255` for MB102 supply) divided into **4 Shelf Zones** + **Physical Limit Switches (`SW1–SW12`)** (slots `1..3` per shelf/rack; 24 switches wired 2-in-series `C+NO` on 30-pin ESP32) confirming book placement within the 18-second guidance window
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

ShelfSense uses these Firestore paths in `(default)` (`eur3`), including split subcollections under `library_logs/records`:
- `book_names` — Document ID: Uppercase Hex RFID Tag UID (`active`, `title` / `name`, `shelf` (`1`=Left, `2`=Right), `rack` (`1`=Bottom, `2`=Top), optional `slot` (`1..3`, or `switch`))
- `student_names` — Document ID: Uppercase Hex Card UID (`active`, `name`)
- `switches_connection` — Document ID: `SW1`..`SW12` (`id`, `pin`, `pullup` (`INPUT_PULLUP`|`INPUT`), `shelf`, `rack`, `slot` (`1..3`), optional `bookUID`, `active`, `wiring` (`SERIES_AND_C_NO`))
- `library_logs/records/{successful, unsuccessful, anonymous}` — Document ID: `YYYY-MM-DD_HHMMSS` (`_1`, `_2`, or fallback `1970-01-01_...` before NTP sync) (`eventType`, `category`, `action`, `studentName`, `studentUID`, `studentScanStatus`, `loginTime`, `bookTitle`, `bookUID`, `bookScanStatus`, `shelf`, `rack`, `returnStatus`, `switchInfo`, `timestamp`, `statusNote`)
- `commands-log` — Document ID: `YYYY-MM-DD_HHMMSS` (`actionSummary`, `command` including `romsw`/`uptsw`/`clrsw`/`clruptsw`/`testswitches`, `docId`, `executionStatus`, `freeHeapAfter`, `freeHeapBefore`, `serialOutput`, `stateAfter`, `stateBefore`, `systemMode` (`REST_MODE`|`NORMAL_STANDBY`), `timestamp`)
- `site_settings/theme` — Default site theme (`mode`, `themeId`) configurable from the Admin Panel

### Recommended Firestore Rules (No Client Firebase Auth + Nested `library_logs/records/*` + `switches_connection`)
Use recursive `match /library_logs/{document=**}` and include `switches_connection` so both the ESP32 firmware and direct-access website work seamlessly:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /book_names/{uid} {
      allow read, write: if true;
    }
    match /student_names/{uid} {
      allow read, write: if true;
    }
    match /switches_connection/{switchId} {
      allow read, write: if true;
    }
    match /library_logs/{document=**} {
      allow read, write: if true;
    }
    match /commands-log/{docId} {
      allow read, write: if true;
    }
    match /site_settings/{docId} {
      allow read, write: if true;
    }
  }
}
```
> **Note:** For stricter production hardening later, require `request.auth != null` for writes on `book_names`, `student_names`, `switches_connection`, and `commands-log` after adding Firebase Auth login to the Admin Panel.
