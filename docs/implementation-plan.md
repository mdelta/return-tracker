# Return Tracker – Implementation Plan

> **Status: DRAFT for discussion.** Step order and scope are proposals until approved by the product
> owner. Each step is one (or a few) pull requests referencing the arc42 sections and ADRs it
> implements. Points needing a decision before that step starts are marked **[DECIDE]**.

## 1. Development principles

| Principle | How it is applied |
|---|---|
| TDD | Domain services, carrier pattern matchers, URL builders, status mappers, barcode intake parsers, backup serializers and validators are written test-first (red → green → refactor). UI and thin platform adapters are tested after where TDD adds little. |
| SOLID / hexagonal layers | Layers from arc42 §5.2: `domain/` defines models, ports (interfaces) and pure TypeScript services; `infrastructure/` implements ports; `ui/` talks only to domain services. ESLint forbids `domain/` from importing Angular, Ionic, Capacitor, Transloco, `ui/`, or `infrastructure/`. Ports are wired in `infrastructure/providers.ts` via Angular `InjectionToken`s so unit tests use in-memory fakes. |
| Thin UI | Ionic pages are containers delegating to domain services; reusable components are presentational (inputs/outputs only). No business rules in templates or pages. |
| Unit test coverage | Soft goal: ≥ 80 % line coverage measured with Vitest (`@vitest/coverage-v8`) and reported in CI job summaries (reported only, never fails CI). |
| Test pyramid | Many unit tests (Vitest, including real SQL via in-memory `sql.js`), targeted Playwright e2e flows against the web build, and a manual Android device checklist for native features (ML Kit camera/image scan, Share target, brightness). |
| Cross-platform scripts | All `package.json` scripts run cleanly on Windows (`cmd.exe` / PowerShell) and Linux CI (no POSIX-only shell syntax; invoke CLIs via Node scripts / `process.execPath`). |
| Definition of done per step | Unit/e2e tests written and passing, lint + build green in CI, arc42/ADR updated if any decision changed, PR cites arc42/ADR. |

### Accepted trade-offs

- Native code (ML Kit scanner/image decoder, `ACTION_SEND` Share Intent bridge, `BrightnessPlugin.kt`)
  cannot be covered by Vitest; TypeScript wrappers stay thin, are unit-tested with mocked plugins,
  and are verified on a real Android 14+ device.
- Ionic templates are covered primarily by Playwright e2e flows rather than unit tests.
- Coverage excludes generated and bootstrap files (`main.ts`, environment files).

---

## 2. Steps (most important first)

Ordering follows the Must requirements (arc42 §1.1) and prioritized quality goals (§1.2: privacy &
local-first, usability & speed, data safety, maintainability, extensibility).

### Step 1 – Project scaffold, quality gates & CI (N-03, N-05; ADR-0001, ADR-0002, ADR-0008, ADR-0009)

- Scaffold Angular + Ionic + Capacitor 9 project with `applicationId = de.orisian.apps.returntracker`
  (minSdk 34, Gradle 9, AGP 9), Transloco (`src/assets/i18n/en.json`), and `LICENSE`
  (`GPL-3.0-or-later`).
- Configure ESLint (including hexagonal boundary rules on `src/app/domain/`), Vitest +
  `@vitest/coverage-v8`, Playwright, and shared test helpers (`src/testing/`).
- Set up cross-platform npm scripts (`lint`, `test:unit`, `test:e2e`, `build`,
  `android:build:debug`).
- Add GitHub Actions CI workflow (lint, unit tests + coverage summary, e2e tests, debug APK build),
  `.github/dependabot.yml`, `codeql.yml`, `dependencies.yml` (Gradle dependency submission + PR
  dependency review), and `SECURITY.md`.
- Done when: empty app shell builds on web + Android debug APK, and CI + security workflows are
  green.

### Step 2 – Storage, domain model & manual returns (F-01, F-05, F-07, F-09, F-12; ADR-0003, ADR-0006)

- Domain: `ReturnItem`, `ReturnStatus` (`created`, `dropped_off`, `in_transit`, `delivered`,
  `refunded`), `Photo` metadata, `ReturnRepository` / `Clock` / `IdGenerator` ports, and
  `ReturnService` (CRUD, validation, manual status changes, archive/unarchive, sorting/filtering).
- Infrastructure: `@capacitor-community/sqlite` repository with versioned `schema_migration` table
  for the full ADR-0006 schema (returns + photo references) and `jeep-sqlite` / `sql.js` support for
  browser dev, Playwright e2e, and real-SQL unit tests.
- UI: Return list with **Active** / **Archived** segments, search (shop name, code, note) and status
  filter; Return editor (Ionic form with code, carrier, shop name, item/note, status, refund amount
  + currency, return deadline, tracking URL override); Return detail view with quick status picker
  and archive/unarchive/delete actions; empty states.
- e2e: create → list → filter → change status → archive/unarchive → edit → delete in web build.

### Step 3 – DACH carrier registry & one-tap tracking (F-02, F-10; ADR-0004)

- Domain: `CarrierDefinition`, `CarrierRegistry`, `ExternalLauncher` port; code pattern
  auto-detection and tracking URL builder for initial DACH carriers (`dhl`, `deutsche-post`,
  `hermes`, `dpd`, `gls`, `ups`, `post-at`, `swiss-post`, plus `other` custom fallback with
  `trackingUrlOverride`).
- Infrastructure: `@capacitor/browser` (or `@capacitor/app-launcher`) adapter opening tracking URLs
  in the user's browser / Custom Tab; unit tests verifying URL templates and pattern matching for
  realistic DACH tracking codes and carrier URLs.
- UI: auto-suggest carrier while typing/importing a code (user can override), prominent one-tap
  "Open tracking" button on list item / detail page, and copy-code action.

### Step 4 – Drop-off barcode rendering & presentation mode (F-06; ADR-0006)

- Domain: `BarcodeRenderer` and `PresentationMode` ports; per-type validation across all 13 ML Kit
  barcode formats.
- Infrastructure: `bwip-js` SVG renderer adapter; `BrightnessPlugin.kt` (minimal Kotlin plugin,
  reusing MyCards' Capacitor 9 approach) + `@capacitor-community/keep-awake` behind
  `PresentationMode`.
- UI: barcode preview on the Return detail page (when `barcodeType` is set, encoding `barcodeValue`
  or falling back to `trackingCode`) that expands to a full-width, max-brightness modal with a white
  quiet zone (even in dark mode) for Paketshop / Packstation scanners.
- Tests: `bwip-js` render round-trip for every supported barcode type; verify quality scenario QS-3
  (≤ 1 s offline render).

### Step 5 – Barcode scanning, gallery image import & Android Share target (F-03, F-04; ADR-0005)

- Domain: `BarcodeScanner` and `ShareIntake` ports; `BarcodeIntakeService` that extracts tracking
  codes from scanned carrier URLs (while preserving raw `barcodeValue` for drop-off QR rendering)
  and ranks multiple decoded barcodes on shipping labels against DACH carrier patterns.
- Infrastructure:
  - `@capacitor-mlkit/barcode-scanning` for camera (`scan()`, Google code scanner UI, no `CAMERA`
    permission) and gallery images (`readBarcodesFromImage()` via Android photo picker).
  - Android `ACTION_SEND` intent filter (`image/*` and `text/plain`) wired through a thin Kotlin
    `ShareIntentPlugin.kt` (or verified Capacitor 9 plugin) behind `ShareIntake`.
- UI: "+" action sheet offering **Scan barcode**, **Import from image**, and **Enter manually**;
  multi-barcode chooser dialog when an image contains > 1 barcode; graceful fallback (attach image +
  manual entry) when no barcode is detected; incoming Share intents open the pre-filled editor.
- On-device verification checklist (PO): camera scan, gallery screenshot, and sharing a return QR
  from an email app.

### Step 6 – Receipt & label photos (F-11; ADR-0003)

- Infrastructure: `@capacitor/camera` (system camera app + Android photo picker, no permissions),
  canvas resizing to ≤ 1600 px on the longer edge at JPEG 80 %, stored in `Directory.Data` as
  `photos/<id>.jpg` (included in Android Auto Backup).
- Domain & UI: attach/view/delete photos with roles (`receipt`, `label`, `other`) on return editor
  and detail view; option to keep a scanned/shared label image as an attached photo; automatic
  orphan file cleanup on save/delete/import.

### Step 7 – Open & user-keyed carrier API status tracking (F-08, F-09; ADR-0004)

- Domain: `CarrierStatusProvider` port, `StatusSyncService` (maps carrier responses onto unified
  `ReturnStatus`, records `statusSource = 'api'`, `carrierStatusText`, `lastCheckedAt`, and
  preserves user status on network/rate-limit errors).
- Infrastructure:
  - Re-verify current official DACH carrier tracking APIs; implement any genuinely open keyless API
    directly via `CapacitorHttp`.
  - Implement optional user-keyed adapter for DHL Shipment Tracking – Unified API (user enters their
    own personal API key in Settings, stored locally in `@capacitor/preferences`).
- UI: pull-to-refresh / "Refresh status" action on list and detail views for API-capable carriers,
  displaying raw carrier status + last-checked timestamp, with manual status override always
  available.
- **[DECIDE]** Confirm whether to include the optional user-keyed DHL API adapter in v1 or only
  strictly keyless open APIs if any exist.

### Step 8 – Backup export & import (F-13; ADR-0007)

- Document the versioned backup format in `docs/formats/return-tracker-backup.md` (`manifest.json`
  with `schemaVersion`, `returns.json`, `photos/`).
- Domain: `ImportExportService` (export all active + archived returns & photos, optional AES-256
  password via `@zip.js/zip.js`, import with clean-replace or add/overwrite-by-ID mode, schema
  version validation).
- Infrastructure: `@capawesome/capacitor-file-picker` for import, `@capacitor/filesystem` +
  `@capacitor/share` for export; exclude local carrier API keys and telemetry logs from backups.
- Tests: export → import round trip (with and without password, with photos), wrong password,
  unsupported future `schemaVersion`, clean vs. merge import (verifies QS-5).

### Step 9 – Settings, privacy policy, licenses & opt-in Sentry (ADR-0009, ADR-0011)

- Settings page grouped cleanly (Appearance/theme, Carriers/API keys, Backup, Privacy, Help, About)
  persisted in `@capacitor/preferences`.
- Opt-in Sentry (`@sentry/browser`, EU region, gated behind `SENTRY_DSN` build secret): two off-by-
  default switches ("Send crash reports" and "Send usage data"), consent dialogs, strict allow-list
  + scrubbing tests proving zero return data leaks, and local "Sent data" viewer (last 20 events).
- Open-source licenses screen combining npm licenses and Android native licenses generated during
  the build (AboutLibraries Gradle plugin, never committed as a stale file).
- `docs/privacy.md` and `docs/manual.md` published via GitHub Pages; Settings → Help → "Contact
  developer" (email + GitHub issues).
- **[DECIDE]** Confirm contact email address (e.g. `app-returntracker@orisian.de` /
  `privacy-policy@orisian.de`).

### Step 10 – Branding, Play Store listing, SBOM & release workflow (N-01, N-04; ADR-0010)

- App logo: draft 3 SVG concepts for PO selection, then generate adaptive icon (incl. monochrome),
  legacy launcher icons, 512 px Play icon (32-bit RGBA PNG), and feature graphic.
- Store listing in `fastlane/metadata/android/en-US/` (`title.txt`, `short_description.txt`,
  `full_description.txt`, graphics).
- Combined CycloneDX SBOM script (`npm run sbom` merging npm + Android release dependencies) added
  to CI and release workflows.
- Release workflow (`.github/workflows/release.yml`) triggered by tag `vX.Y.Z`: signed AAB + APK,
  optional Sentry hidden source-map upload, `fastlane supply` upload to Google Play **internal
  testing**, and GitHub Release with AAB, APK, and SBOM.
- Release checklist (`docs/release.md`): upload keystore, GitHub Secrets, Play Console first manual
  upload, Data-safety form draft.

### Step 11 – Polish & pre-release verification

- Accessibility pass (labels, contrast, touch targets), dark mode & edge-to-edge layout check,
  consistent error toasts, not-found route, and PO on-device test pass before tagging `v1.0.0`.

---

## 3. Out of scope for v1

- iOS and tablet-specific layouts (ADR-0008).
- Own backend / proxy server / cloud sync (N-02, ADR-0004).
- Background polling / push notifications for parcel status updates (manual refresh only in v1).
- OCR text extraction from images without barcodes (ADR-0005).
- Translations other than English — German (`de`) localization is planned right after the v1
  release (ADR-0008).
