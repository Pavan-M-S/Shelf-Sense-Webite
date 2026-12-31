# ShelfSense — Smart RFID & Switch-Based Library Rack

**Team Epic Crafterz** — M.A. Pavan & S. Abdul Rehan (Grade 9, The Aditya Birla Public School, Nandyal, Andhra Pradesh)  
**CBSE Science Exhibition** | Team ID: `T26839871` | Sub-Theme: *Mathematical Modelling and Computational Thinking* | Aligned with **UN SDG 4 (Quality Education — Target 4.A)**

---

## Overview

ShelfSense prevents misplaced library books and speeds up shelf audits by pairing an offline-first **ESP32 DevKit V1** smart rack with a real-time **React + Vite + Cloud Firestore** web portal.

### Hardware Highlights
- **Microcontroller:** ESP32 DevKit V1 (Dual-Core Xtensa LX6 @ 240 MHz, FreeRTOS AMP)
  - **Core 1:** Polls the RC522 RFID reader, hardcoded limit switches (`SW1–SW6`, 2 microswitches wired in series `C+NO` per slot = 12 switches total, all internal `INPUT_PULLUP` with no external pull-up resistors), 16×2 LCD, status LEDs, buzzer, WS2812B LED strip, and serves the Local LAN Dashboard on port `8080`.
  - **Core 0:** Handles async Cloud Firestore logging via bounded queues, **15s** auto-sync of **2 catalog collections only** (`student_names` every `15s` + boot; `book_names` on odd cycles / `30s` + boot with diff-only NVS writes), and offline NVS ROM log flushing.
- **RFID Reader & Tags:** RC522 (MFRC522) 13.56 MHz SPI reader (`SCK=18`, `MISO=19`, `MOSI=23`, `SS=5`, `RST=4`, **strictly 3.3V**) + passive **MIFARE Classic 1K** student ID cards and book tags (4–15 hex char UIDs matching the ESP32 NVS Preferences key limit).
- **Physical Layout & Shelf Guidance (1 Shelf / 2 Racks / 6 Books / 30 LEDs):** Single shelf (`shelf = 1`) with 2 racks (`rack = 1` Bottom, `rack = 2` Top) and 3 spots per rack (`slot = 1..3`) = 6 physical slots. **WS2812B** addressable strip has **30 LEDs** (`2 × 15-LED` strips, cut once after LED 15, on `GPIO 13`, brightness capped at `60/255`) — Zone 0 (LEDs `0–14`) for Rack 1 Bottom (`Spot 1: 1–3`, `Spot 2: 6–8`, `Spot 3: 11–13`) and Zone 1 (LEDs `15–29`) for Rack 2 Top (`Spot 1: 16–18`, `Spot 2: 21–23`, `Spot 3: 26–28`). Each rack strip lights the target 3-LED spot solid green with a breathing faint-white distance gradient (or full-strip blinking red + 3-LED green target on wrong-shelf alert).
- **Hardcoded Switch ↔ `book-id` Table (Option B — `BOOK_SWITCH_MAP[]` @ firmware `1910963`):**

  | Switch | ESP32 GPIO | Pull-Up | Shelf / Rack / Slot | Mapped `book-id` | LEDs |
  | :--- | :--- | :--- | :--- | :--- | :--- |
  | `SW1` | `GPIO 32` | `INPUT_PULLUP` | S1, R1 (Bottom), Spot 1 | `1` | `1–3` |
  | `SW2` | `GPIO 33` | `INPUT_PULLUP` | S1, R1 (Bottom), Spot 2 | `2` | `6–8` |
  | `SW3` | `GPIO 14` | `INPUT_PULLUP` | S1, R1 (Bottom), Spot 3 | `3` | `11–13` |
  | `SW4` | `GPIO 16` | `INPUT_PULLUP` | S1, R2 (Top), Spot 1 | `4` | `16–18` |
  | `SW5` | `GPIO 17` | `INPUT_PULLUP` | S1, R2 (Top), Spot 2 | `5` | `21–23` |
  | `SW6` | `GPIO 15` | `INPUT_PULLUP` | S1, R2 (Top), Spot 3 | `6` | `26–28` |

  *(GPIO 15 is a strapping pin; LOW at boot only silences the ROM boot log and still boots normally.)*
- **Local Feedback:** 16×2 I2C LCD (`PCF8574`, `SDA=21`, `SCL=22`, `5V/VIN`, `0x27`/`0x3F`) showing title scrolling, countdown (`13, 10, 8, 5, 4, 3, 2, 1s`), and `"Book Placed In / Wrong Spot!"` alerts, plus Green/Red status LEDs (`GPIO 25`/`26`) and Active Piezo Buzzer (`GPIO 27`).

### Web Application Modes
1. **Public / Customer Portal (`CustomerShowcase.jsx`)** — Strictly read-only with zero write/edit/delete controls:
   - Floating navbar with **2-part hover dropdown navigation** (`About Project` and `Tech & Live Data`), network **Online/Offline** indicator, live clock, Firestore connection status pill, and **Epic Crafterzz** brand mark.
   - Prominent **live Wrong-Shelf Alert banner** whenever `BOOK_WRONG_SHELF` (`WRONG_SHELF_PLACED`) is active, telling students which book was placed on the wrong slot and which Shelf / Rack it belongs to.
   - Multi-zone scroll-driven atmosphere (`useScrollAtmosphere`) and scrolling book/RFID vector backdrop (`ScrollBookBackdrop`).
   - Live KPI strip, Problem/Solution exhibition overview, 4-step workflow, **Interactive Physical Shelf & Rack Map** (`SmartRackVisualizer`, fixed 3-column Left/Middle/Right Shelf 1 cabinet sorted strictly by `book-id` with Rack 2 Top = `#4–#6` above Rack 1 Bottom = `#1–#3`, unmapped extras excluded with a summary note, and no light preview UI), and searchable/sortable client-friendly catalogue & activity views (public `Books` table derives `Spot 1–3` from `book-id`, and `Recent Activity` uses singular/plural `update`/`updates` wording).
   - **Theme & Atmosphere Studio** (`ThemeSettingsModal`): **2 base modes** (**Dark** & **Light**), each with **12 color palettes** (`24` themes total), plus a **Performance & Graphics** selector (**`Auto` / `Full` / `Balanced` / `Lite`**) with live detected OS/browser/tier readout, personal browser override, and instant fallback to the Admin global default.
2. **Passcode-Protected Developer Admin Panel (`DeveloperAdminPanel.jsx`)** — Unlocked via `Admin Access` (`Ctrl+Shift+A` / `Cmd+Shift+A`):
   - Full real-time Cloud Firestore `onSnapshot` CRUD, inline editing, boolean toggles, multi-column sorting, faceted filters, column visibility persistence, CSV/JSON export, and raw JSON / ESP32 `serialOutput` / `stateBefore` / `stateAfter` / **exact 16×2 LCD output** inspector (`RawDocDrawer`, including `book-id` ↔ `SW#` binding preview).
   - Surfaces **`wrongShelfCount`** on the `Unsuccessful Logs` tab plus a **dismissible live Wrong-Shelf Alert banner**, and renders rose/red alert pills for `BOOK_WRONG_SHELF` and `WRONG_SHELF_PLACED`.
   - Manages **`book_names`** (15-char NVS UID limit, `book-id` 1–6 → hardcoded `SW1–SW6` with clean green `SW# • G<pin>` pills and duplicate active `book-id` error guard), **`student_names`** (15-char NVS UID limit, `name` max 127 chars), read-only **Firmware Switch Map (`SW1–SW6`)** with a **16×2 LCD Message Reference** strip synced to `src/main.cpp`, split **`library_logs/records/{successful, unsuccessful, anonymous}`**, **`commands-log`** (`testswitches`, `nvs update`, `time now`, and heap delta telemetry), global default theme publishing (**`site_settings/theme`**), and the **Adaptive Performance & Custom Graphics** studio (**`site_settings/performance`** — live OS/browser/hardware readout, default tier `Auto`/`Full`/`Balanced`/`Lite`, **Blur %** and **Motion %** sliders with quick presets, and 5 granular feature toggles).

---

## Adaptive Liquid Glass, Performance Tiers & Browser Notes

- **Adaptive Performance Tiers (`src/core/devicePerformance.js`):** Combines CSS feature detection (`color-mix()`, `backdrop-filter`), hardware signals (`deviceMemory`, `hardwareConcurrency`, `saveData`, `prefers-reduced-motion`, touch/viewport width), and an OS/browser version safety net (e.g., iOS < 16.2, Android < 10, Chrome < 111, Firefox < 113, Safari < 16.2):
  - **`full`** (desktops/laptops): Full Liquid Glass blur, Snell navbar lens (Blink), scroll parallax backdrop, pointer sheen, and scroll reveals.
  - **`balanced`** (modern phones/tablets): Lighter blur (`45%`), reduced motion (`65%`), no Snell SVG lens, no `pointermove` `:root` recalcs, static backdrop without `will-change`.
  - **`lite`** (old phones/browsers, low RAM, Data Saver, reduced motion): Zero `backdrop-filter`, crisp opaque/high-opacity Dark & Light card and pill surfaces, no parallax or continuous animations, instant section visibility.
- **Universal Old-Browser Fallbacks:** Plain hex/`rgba()` fallbacks precede every `color-mix()` declaration in `src/styles/liquidGlass.css`, `useScrollAtmosphere.js` uses pure-JS `mixHexColors()`, `ThemeSettingsModal` uses `max-h-[90vh] overflow-y-auto` so controls stay reachable on compact `360×640` phones, and `vite.config.js` targets `es2019` for broader mobile WebView compatibility.
- **Clean Glass System (`src/styles/liquidGlass.css`):** Uses restrained `1px` specular edges, translucent theme-tinted fills, soft top inner catchlights, and high-diffusion `.liquid-glass-dialog` surfaces across both Dark and Light modes (including Light-mode shelf bay washes and segmented controls).
- **Refraction Engine Behavior (`src/core/liquidGlass.js`, `src/components/LiquidGlassSvgDefs.jsx`):**
  - **Chromium / Brave (`blink`, `full` tier only):** Mounts an element-matched single-pass **Snell's Law rounded-rect SDF** `<canvas>` displacement map (`#lg-snell-nav`) on the floating `<nav>` bar using `backdrop-filter: url(#lg-snell-nav)`.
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
│   │   ├── devicePerformance.js        # OS/browser/hardware tier detection & % scaling
│   │   ├── friendlyLabels.js           # Plain-English labels for public visitor views
│   │   ├── lcdMessages.js              # Exact 16×2 HD44780 LCD strings from ESP32 main.cpp
│   │   ├── liquidGlass.js              # SDF rounded-rect Snell's Law optics math
│   │   ├── schemas.js                  # Collection schemas, validators & normalizers
│   │   ├── tableEngine.js              # Sorting, filtering, pagination & CSV/JSON export
│   │   └── themes.js                   # 12 Dark + 12 Light color themes
│   ├── hooks/
│   │   ├── useFirestoreCollection.js   # Real-time onSnapshot listener + CRUD actions
│   │   ├── useScrollAtmosphere.js      # Scroll zones, theme vars & pointer highlight tracking
│   │   ├── useShelfAdmin.js            # Orchestrated admin state & telemetry
│   │   ├── useSitePerfDefault.js       # Syncs global perf defaults (`site_settings/performance`)
│   │   └── useSiteThemeDefault.js      # Syncs global default theme (`site_settings/theme`)
│   ├── styles/
│   │   └── liquidGlass.css             # Dark & Light Liquid Glass, theme bindings & motion
│   ├── components/
│   │   ├── DataTable.jsx               # Sortable, filterable, customizable developer table
│   │   ├── HeroBookGraphic.jsx         # Animated RFID & exact 16×2 LCD hero preview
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
| `book_names` | Uppercase hex RFID UID (4–15 chars, NVS limit) | `title` / `name`, `shelf` (`1`), `rack` (`1`=Bottom, `2`=Top), `book-id` (exact hyphenated key; `1–6` binds hardcoded `SW1–SW6`, `7+`/unset unmapped; firmware also accepts `bookId`/`book_id` read aliases), optional legacy `slot` (`1..3`, ignored for reserved `SW1–SW6`), `active`. Synced on odd 15s cycles (`30s`) + boot. |
| `student_names` | Uppercase hex card UID (4–15 chars, NVS limit) | `name` (required, max 127 chars), `active`. Synced every `15s` + boot. |
| `switches_connection` *(legacy, not synced)* | Archived legacy docs | Superseded by hardcoded `BOOK_SWITCH_MAP[]` (`SW1–SW6`) in ESP32 firmware `src/main.cpp` (`1910963`). Existing docs are preserved safely and no longer read or written by firmware. |
| `library_logs/records/{successful, unsuccessful, anonymous}` | `YYYY-MM-DD_HHMMSS` (`_1`, `_2`, or `1970-01-01_...` pre-NTP) | `successful`: `STUDENT_SCAN_SUCCESS`, `BOOK_RETURNED`, `BOOK_PROCESSED`; `unsuccessful`: `BOOK_WRONG_SHELF` (`WRONG_SHELF_PLACED`), `BOOK_NOT_RETURNED` (`NOT_RETURNED_TIMEOUT`); `anonymous`: `CARD_SUSPENDED`, `BOOK_SUSPENDED`, `WRONG_TAG_ORDER`, `SECURITY_ALERT`, `SESSION_TIMEOUT` |
| `commands-log` | `YYYY-MM-DD_HHMMSS` | `actionSummary`, `command` (includes `testswitches`, `nvs update` diff-only sync, and `time now`, replacing removed automatic 30s clock broadcast), `docId`, `executionStatus`, `freeHeapBefore`, `freeHeapAfter`, `serialOutput`, `stateBefore`, `stateAfter`, `systemMode` (`REST_MODE`\|`NORMAL_STANDBY`), `timestamp` |
| `site_settings/theme` | `theme` | `mode` (`dark`\|`light`), `themeId`, `updatedAt` |
| `site_settings/performance` | `performance` | `defaultMode` (`auto`\|`full`\|`balanced`\|`lite`), `blurIntensity` (`0..100`), `animationIntensity` (`0..100`), `enableBackdropBlur`, `enableSnellRefraction`, `enableScrollParallax`, `enablePointerHighlights`, `enableScrollReveal`, `updatedAt` |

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

- Run `npm test` (Vitest — `31` unit & UI tests passing) for auth guards, Firestore schemas/GPIO pin rules, Option B `book-id` switch mappings, exact `src/main.cpp` 16×2 LCD formatting, adaptive device/OS/browser performance tiers & hex mixing, table engine, theme definitions, Snell SDF optics math, and UI component tests.
- Responsive layouts (`1440×900` desktop, `768×1024` tablet, `390×844` mobile) and `gecko-optical` frosted glass rendering are verified in **Firefox**.
- All business logic inside `src/core/` and `src/hooks/` is decoupled from browser DOM presentation so it can be shared directly with a React Native / Expo client.
