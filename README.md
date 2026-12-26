# ShelfSense — Smart RFID & Switch-Based Library Rack

**Team Epic Crafterz** — M.A. Pavan & S. Abdul Rehan (Grade 9, The Aditya Birla Public School, Nandyal, Andhra Pradesh)  
**CBSE Science Exhibition** | Team ID: `T26839871` | Sub-Theme: *Mathematical Modelling and Computational Thinking* | Aligned with **UN SDG 4 (Quality Education — Target 4.A)**

---

## Overview

ShelfSense prevents misplaced library books and speeds up shelf audits by pairing an offline-first **ESP32 DevKit V1** smart rack with a real-time **React + Vite + Cloud Firestore** web portal.

### Hardware Highlights
- **Microcontroller:** ESP32 DevKit V1 (Dual-Core Xtensa LX6 @ 240 MHz, FreeRTOS AMP)
  - **Core 1:** Polls the RC522 RFID reader, limit switches (`SW1–SW16` firmware cap / `MAX_LIMIT_SWITCHES=16`; active 38-pin hardware `SW1–SW4` on GPIOs `32, 33, 14, 16`), 16×2 LCD, status LEDs, buzzer, WS2812B LED strip, and serves the Local LAN Dashboard on port `8080`.
  - **Core 0:** Handles async Cloud Firestore logging via bounded queues, **15s** auto-sync (`student_names` every `15s` + boot; `book_names` & `switches_connection` on odd cycles / `30s` + boot with diff-only NVS writes), and offline NVS ROM log flushing.
- **RFID Reader & Tags:** RC522 (MFRC522) 13.56 MHz SPI reader (`SCK=18`, `MISO=19`, `MOSI=23`, `SS=5`, `RST=4`, **strictly 3.3V**) + passive **MIFARE Classic 1K** student ID cards and book tags (4–15 hex char UIDs matching the ESP32 NVS Preferences key limit).
- **Shelf Guidance & Verification:** 60-LED **WS2812B** addressable strip (`GPIO 13` on active 38-pin profile / `GPIO 2` on 30-pin, brightness capped at `60/255`) split into four 15-LED racks laid out as `[1 margin] [3 Slot1] [2 gap] [3 Slot2] [2 gap] [3 Slot3] [1 margin]` — lighting the target 3-LED slot solid green with a breathing faint-white distance gradient (or full-strip blinking red + 3-LED green target on wrong-shelf alert). Physical roller-lever limit switches are wired 2-in-series (`C+NO` only, never `NC`) with 2-pass `.h` baseline + Firestore override resolution.
- **Local Feedback:** 16×2 I2C LCD (`PCF8574`, `SDA=21`, `SCL=22`, `5V/VIN`, `0x27`/`0x3F`) showing title scrolling, countdown (`13, 10, 8, 5, 4, 3, 2, 1s`), and `"Book Placed In / Wrong Spot!"` alerts, plus Green/Red status LEDs (`GPIO 25`/`26`) and Active Piezo Buzzer (`GPIO 27`).

### Web Application Modes
1. **Public / Customer Portal (`CustomerShowcase.jsx`)** — Strictly read-only with zero write/edit/delete controls:
   - Floating navbar with **2-part hover dropdown navigation** (`About Project` and `Tech & Live Data`), network **Online/Offline** indicator, live clock, Firestore connection status pill, and **Epic Crafterzz** brand mark.
   - Prominent **live Wrong-Shelf Alert banner** whenever `BOOK_WRONG_SHELF` (`WRONG_SHELF_PLACED`) is active, telling students which book was placed on the wrong slot and which Shelf / Rack it belongs to.
   - Multi-zone scroll-driven atmosphere (`useScrollAtmosphere`) and scrolling book/RFID vector backdrop (`ScrollBookBackdrop`).
   - Live KPI strip, Problem/Solution exhibition overview, 4-step workflow, **Interactive Physical Rack & Shelf Map** (`SmartRackVisualizer`, Shelf 1 at bottom stacking upward with 15-LED 3-LED slot + faint-white gradient strip preview and **Simulate Wrong-Shelf Alert** toggle), and searchable/sortable public catalogue & activity views.
   - **Theme & Atmosphere Studio** (`ThemeSettingsModal`): **2 base modes** (**Dark** & **Light**), each with **12 color palettes** (`24` themes total), with personal browser override and instant fallback to the Admin global default.
2. **Passcode-Protected Developer Admin Panel (`DeveloperAdminPanel.jsx`)** — Unlocked via `Admin Access` (`Ctrl+Shift+A` / `Cmd+Shift+A`):
   - Full real-time Cloud Firestore `onSnapshot` CRUD, inline editing, boolean toggles, multi-column sorting, faceted filters, column visibility persistence, CSV/JSON export, and raw JSON / ESP32 `serialOutput` / `stateBefore` / `stateAfter` inspector (`RawDocDrawer`).
   - Surfaces **`wrongShelfCount`** on the `Unsuccessful Logs` tab plus a **dismissible live Wrong-Shelf Alert banner**, and renders rose/red alert pills for `BOOK_WRONG_SHELF` and `WRONG_SHELF_PLACED`.
   - Manages **`book_names`** (15-char NVS UID limit), **`student_names`** (15-char NVS UID limit, `name` max 127 chars), **`switches_connection`** (default `38pin` profile, `SW1–SW16`, duplicate active GPIO & `bookUID` guards, Pass 1a pinning guidance, `.h` baseline fallback docs), split **`library_logs/records/{successful, unsuccessful, anonymous}`**, **`commands-log`** (including `nvs update`, `time now`, and heap delta telemetry), and global default theme publishing (**`site_settings/theme`**).

---

## Adaptive Liquid Glass & Browser Notes

- **Clean Glass System (`src/styles/liquidGlass.css`):** Uses restrained `1px` specular edges, translucent theme-tinted fills, soft top inner catchlights, and high-diffusion `.liquid-glass-dialog` surfaces across both Dark and Light modes (including Light-mode shelf bay washes and segmented controls).
- **Refraction Engine Behavior (`src/core/liquidGlass.js`, `src/components/LiquidGlassSvgDefs.jsx`):**
  - **Chromium / Brave (`blink`):** Mounts an element-matched single-pass **Snell's Law rounded-rect SDF** `<canvas>` displacement map (`#lg-snell-nav`) on the floating `<nav>` bar using `backdrop-filter: url(#lg-snell-nav)`.
  - **Firefox (`gecko-optical`):** Firefox silently drops the entire CSS `backdrop-filter` pass if `url(#...)` is included inside it, so SVG `url(#...)` backdrop refraction is gated away from Gecko to preserve clean frosted glass rendering.

---

## Project Structure

```text
Shelf Sense Web/
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── vite.config.js
├── .env.example                        # Hosting environment variable template
├── public/
│   ├── epic-crafterzz-logo-original.png
│   └── epic-crafterzz-mark.png
├── src/
│   ├── App.jsx
│   ├── main.jsx
│   ├── config/
│   │   ├── firebase.js                 # Modular Firebase v10+ initialization
│   │   ├── secrets.example.js          # Tracked template (no real credentials)
│   │   └── secrets.local.js            # Gitignored local passcode & Firebase config
│   ├── core/                           # DOM-free, React Native reusable logic
│   │   ├── authGuard.js                # Passcode verification & session manager
│   │   ├── liquidGlass.js              # SDF rounded-rect Snell's Law optics math
│   │   ├── schemas.js                  # Collection schemas, validators & normalizers
│   │   ├── tableEngine.js              # Sorting, filtering, pagination & CSV/JSON export
│   │   └── themes.js                   # 12 Dark + 12 Light color themes
│   ├── hooks/
│   │   ├── useFirestoreCollection.js   # Real-time onSnapshot listener + CRUD actions
│   │   ├── useScrollAtmosphere.js      # Scroll zones, theme vars & pointer highlight tracking
│   │   ├── useShelfAdmin.js            # Orchestrated admin state & telemetry
│   │   └── useSiteThemeDefault.js      # Syncs global default theme (`site_settings/theme`)
│   ├── styles/
│   │   └── liquidGlass.css             # Dark & Light Liquid Glass, theme bindings & motion
│   ├── components/
│   │   ├── DataTable.jsx               # Sortable, filterable, customizable developer table
│   │   ├── HeroBookGraphic.jsx         # Animated RFID & WS2812B hero visual
│   │   ├── LiquidGlassSvgDefs.jsx      # Dynamic Blink Snell SDF SVG filter for Navbar
│   │   ├── Navbar.jsx                  # Floating navbar, hover menus, live clock & Admin trigger
│   │   ├── PasscodeModal.jsx           # Liquid Glass admin unlock dialog
│   │   ├── RawDocDrawer.jsx            # JSON & ESP32 serial state inspector drawer
│   │   ├── ScrollBookBackdrop.jsx      # Scroll-driven vector books & RFID backdrop
│   │   ├── SmartRackVisualizer.jsx     # Live physical rack & shelf explorer
│   │   └── ThemeSettingsModal.jsx      # 2-mode × 12-theme appearance studio
│   └── pages/
│       ├── CustomerShowcase.jsx        # Read-only public showcase & live portal
│       └── DeveloperAdminPanel.jsx     # Passcode-unlocked full-CRUD admin panel
└── tests/
    ├── core.test.js                    # Unit tests for auth, schemas, table, themes & optics
    └── ui.test.jsx                     # UI component verification tests
```

---

## Local Setup & Scripts

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Create local secrets from the tracked template** (already excluded in `.gitignore`):
   ```bash
   cp src/config/secrets.example.js src/config/secrets.local.js
   ```
   Fill in `ADMIN_CONFIG` and `FIREBASE_CONFIG` inside `src/config/secrets.local.js`. **Never commit `src/config/secrets.local.js`, `.env.local`, or `.env*.local`.**
3. **Run locally:**
   ```bash
   npm run dev        # Start Vite dev server
   npm test           # Run Vitest unit & UI test suite
   npm run build      # Build production bundle into dist/
   npm run preview    # Preview production build locally
   ```

### Hosted Deployment (Vercel / Netlify / Cloudflare Pages)
Since `src/config/secrets.local.js` is gitignored, configure every key from `.env.example` in your hosting provider's **Environment Variables** and redeploy:
- `VITE_ADMIN_PASSCODE`, `VITE_ADMIN_SESSION_TIMEOUT_MINUTES`
- `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MEASUREMENT_ID`, `VITE_FIRESTORE_REGION`
- **Local Analytics Behavior:** Firebase Analytics is automatically skipped on `localhost`, `127.0.0.1`, `::1`, and `*.local` to prevent HTTP `400` config/installations errors during local development and previews. Set `VITE_ENABLE_ANALYTICS=true` if you explicitly want Analytics enabled locally.

---

## Cloud Firestore Schema & Security Rules

ShelfSense connects to the `(default)` Firestore database (`eur3`):

| Path | Document ID | Key Fields |
| :--- | :--- | :--- |
| `book_names` | Uppercase hex RFID UID (4–15 chars, NVS limit) | `title` / `name`, `shelf` (`1`=Left, `2`=Right), `rack` (`1`=Bottom, `2`=Top), optional `slot` (`1..3` / `switch`; omit when pinning via `switches_connection.bookUID`), `active` |
| `student_names` | Uppercase hex card UID (4–15 chars, NVS limit) | `name` (required, max 127 chars), `active` |
| `switches_connection` | `SW1`–`SW16` (`MAX_LIMIT_SWITCHES=16`; active hardware `SW1`–`SW4`) | `id` (`1..16`), `pin` (safe unique GPIO; missing defaults to `null`, never `13`), `pullup` (`INPUT_PULLUP`\|`INPUT`; GPIOs `34/35/36/39` force `INPUT`), `shelf`, `rack`, `slot` (`1..3`), optional unique `bookUID` (Pass 1a pinning), `active`, `wiring` (`SERIES_AND_C_NO`) |
| `library_logs/records/{successful, unsuccessful, anonymous}` | `YYYY-MM-DD_HHMMSS` (`_1`, `_2`, or `1970-01-01_...` pre-NTP) | `successful`: `STUDENT_SCAN_SUCCESS`, `BOOK_RETURNED`, `BOOK_PROCESSED`; `unsuccessful`: `BOOK_WRONG_SHELF` (`WRONG_SHELF_PLACED`), `BOOK_NOT_RETURNED` (`NOT_RETURNED_TIMEOUT`); `anonymous`: `CARD_SUSPENDED`, `BOOK_SUSPENDED`, `WRONG_TAG_ORDER`, `SECURITY_ALERT`, `SESSION_TIMEOUT` |
| `commands-log` | `YYYY-MM-DD_HHMMSS` | `actionSummary`, `command` (includes `nvs update` diff-only sync & `time now`, replacing removed automatic 30s clock broadcast, plus `romsw`, `uptsw`, `clrsw`, `clruptsw`, `testswitches`), `docId`, `executionStatus`, `freeHeapBefore`, `freeHeapAfter`, `serialOutput`, `stateBefore`, `stateAfter`, `systemMode` (`REST_MODE`\|`NORMAL_STANDBY`), `timestamp` |
| `site_settings/theme` | `theme` | `mode` (`dark`\|`light`), `themeId`, `updatedAt` |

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
> **Security Note:** These rules support direct ESP32 firmware and client-side exhibition access without Firebase Auth. Before deploying in a production environment, add Firebase Authentication to the Admin Panel and restrict writes behind `request.auth != null`.

---

## Testing & Cross-Platform Readiness

- Run `npm test` (Vitest) for auth guards, Firestore schemas/GPIO pin rules, table engine, theme definitions, Snell SDF optics math, and UI component tests.
- All business logic inside `src/core/` and `src/hooks/` is decoupled from browser DOM presentation so it can be shared directly with a React Native / Expo client.
