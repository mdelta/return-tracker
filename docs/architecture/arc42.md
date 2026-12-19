# Return Tracker – Architecture Documentation (arc42)

> **Status: DRAFT (baseline accepted).** Items marked **[DECIDED]** are agreed with the product
> owner; proposals are marked **[PROPOSAL]**, open points **[OPEN Q-n]**.
> Every implementation step must reference the arc42 section / ADR it is based on, and new
> architectural decisions are recorded as ADRs in [`adr/`](adr/).

---

## 1. Introduction and Goals

### 1.1 Requirements Overview

Source: initial request and design clarifications by the product owner (2026-12-19).

| ID | Requirement | Priority |
|---|---|---|
| F-01 | Manage package return entries (create, edit, delete, list, search/filter) | Must |
| F-02 | Open the carrier's tracking web page for any return entry with one tap | Must |
| F-03 | Add a return by scanning a return barcode/QR code with the device camera (ADR-0005) | Must |
| F-04 | Add a return by decoding a return barcode/QR code from an image in the gallery or via Android Share sheet (ADR-0005) | Must |
| F-05 | Add a return manually (enter tracking/return code, carrier, and metadata without scanning) | Must |
| F-06 | Render and display a stored return barcode/QR code on screen (e.g. for scanning at a Paketshop or Packstation), with optional high-brightness presentation mode (ADR-0006) | Must |
| F-07 | Archive and unarchive return entries manually; keep active returns and archived returns clearly separated | Must |
| F-08 | Track package status automatically via an open carrier API where a carrier provides one usable without an own backend (ADR-0004) | Should |
| F-09 | Allow the user to choose between workflow states (`Created`, `Dropped off`, `In transit`, `Delivered`, `Refunded`) whenever automatic tracking is unavailable or overridden (ADR-0004, ADR-0006) | Must |
| F-10 | Support DACH-region carriers first (DHL, Deutsche Post, Hermes, DPD, GLS, UPS, Österreichische Post, Swiss Post) with carrier auto-detection from code patterns and a custom/other carrier fallback (ADR-0004) | Must |
| F-11 | Attach photos to a return entry (e.g. drop-off receipt, return label) stored locally (ADR-0003) | Must |
| F-12 | Store rich return metadata: code, barcode type, carrier, shop name, item/note, status, expected refund amount, return deadline, tracking URL override, archived flag (ADR-0006) | Must |
| F-13 | Export and import all return data locally via a backup file (ADR-0007) | Must |
| N-01 | Android phone app, distributed via Google Play Store (ADR-0008, ADR-0010) | Must |
| N-02 | Local-first, no own backend / cloud server for user data (ADR-0003, ADR-0004) | Must |
| N-03 | Primarily TypeScript; use Kotlin only where strictly unavoidable (ADR-0001) | Must |
| N-04 | Combined CycloneDX SBOM (npm + Android dependencies) generated on every build and release (ADR-0010) | Must |
| N-05 | Automated vulnerability management (Dependabot, CodeQL, dependency review, secret scanning) (ADR-0009) | Must |

### 1.2 Quality Goals

[DECIDED] Priority in table order (1 = highest), aligned with the MyCards baseline.

| Priority | Quality goal | Motivation |
|---|---|---|
| 1 | Privacy & local-first | No own backend; return codes, shop names, refund amounts and receipt photos stay on-device (exceptions: Android Auto Backup, ML Kit usage metrics, explicit carrier API/browser requests, opt-in scrubbed Sentry telemetry) |
| 2 | Usability & speed | Adding a return from a screenshot/label or opening tracking / showing the drop-off QR code takes minimal taps |
| 3 | Data safety | No loss of return records or drop-off receipts across updates or phone changes (SQLite migrations + export/import + Auto Backup) |
| 4 | Maintainability | Single developer, TypeScript-centric hexagonal codebase with framework-independent domain logic |
| 5 | Extensibility | Adding new carriers, tracking URL templates, or open carrier API adapters requires no changes to UI or core domain |

### 1.3 Stakeholders

| Role | Who | Expectations |
|---|---|---|
| Product owner / developer | APG | TypeScript stack (Capacitor + Angular + Ionic), clean arc42/ADR process, Play Store release, Windows-compatible dev scripts |
| End user | Shoppers in DACH (and beyond) | Quick overview of open returns and refunds, easy barcode scan/import, reliable tracking link, no account required |
| Parcel shop / Packstation scanner | – | Crisp, high-contrast QR/barcode rendering when presenting a digital return code |
| Google Play | – | Policy compliance (target API level, Play App Signing, Data-safety form, privacy policy) |
| Parcel carriers | DHL, Hermes, DPD, GLS, UPS, Post AT/CH | Respectful use of public tracking URLs and documented open APIs (rate limits, terms of service) |

---

## 2. Architecture Constraints

| Constraint | Source / status |
|---|---|
| Platform: Android **phones** only – no iOS, no tablet-specific layouts | [DECIDED] MyCards baseline, PO 2026-12-19 |
| Minimum Android version: **Android 14 (API level 34)** | [DECIDED] ADR-0008 |
| UI language: English first, all UI strings externalized for later translation (e.g. German for DACH) | [DECIDED] ADR-0008 |
| Distribution: Google Play Store (AAB, Play App Signing, GitHub Actions release pipeline) | [DECIDED] ADR-0010 |
| Language: TypeScript; Kotlin only where unavoidable (e.g. Share Intent / window brightness) | [DECIDED] ADR-0001 |
| Framework: Capacitor 9 + Angular + Ionic UI components | [DECIDED] ADR-0001, ADR-0002 |
| Local-first, **no own backend** or cloud storage of user data | [DECIDED] PO 2026-12-19, ADR-0003, ADR-0004 |
| Target carriers: DACH region first | [DECIDED] PO 2026-12-19, ADR-0004 |
| License: `GPL-3.0-or-later` | [DECIDED] ADR-0009 |
| Documentation in Markdown (`docs/architecture/arc42.md` + `docs/architecture/adr/`), kept in this repository | [DECIDED] PO 2026-12-19 |
| Developer environment: cross-platform npm scripts supporting Windows (`cmd.exe` / PowerShell) and Linux CI | [DECIDED] MyCards baseline |

---

## 3. System Scope and Context

### 3.1 Business Context

```mermaid
flowchart LR
  User((User)) -->|adds / tracks / archives returns| App[Return Tracker App]
  ShopApp[Email / Shop App] -->|Share image or URL| App
  App -->|return QR/barcode on screen| DropOff[Paketshop / Packstation scanner]
  App -->|open tracking URL| Browser[Web browser / Custom Tab]
  App -.->|optional status query| CarrierAPI[Open Carrier Tracking API]
  App -->|export ZIP| Files[(File / Share target)]
  Files -->|import ZIP| App
```

### 3.2 Technical Context

| Neighbor | Interface | Status |
|---|---|---|
| Camera / Gallery | Google ML Kit barcode scanning (`@capacitor-mlkit/barcode-scanning`): Google code scanner UI for camera (`scan()`) and on-device image decoding (`readBarcodesFromImage()`) via Android photo picker | [DECIDED] ADR-0005 |
| Android Share sheet | `ACTION_SEND` intent for `image/*` and `text/plain` (receiving return label screenshots, photos, or tracking URLs from email/shop apps) | [DECIDED] ADR-0005 |
| Local storage | SQLite (`@capacitor-community/sqlite`) + resized JPEG photo files in app sandbox (`@capacitor/filesystem`) | [DECIDED] ADR-0003 |
| External browser | System browser / Chrome Custom Tabs (`@capacitor/browser` or `@capacitor/app-launcher`) to open carrier tracking URLs | [DECIDED] ADR-0004 |
| Open carrier APIs | HTTPS JSON requests via Capacitor HTTP (`@capacitor/core` `CapacitorHttp`) to bypass WebView CORS for carriers that offer an open (or user-keyed) API | [DECIDED] ADR-0004 |
| File system / Share | System file picker for backup import, Android share sheet for backup export | [DECIDED] ADR-0007 |
| Google Auto Backup | Android Auto Backup of SQLite DB and receipt photos to the user's Google account | [DECIDED] ADR-0007 |
| Google Play | Play Developer API via fastlane `supply` in GitHub Actions | [DECIDED] ADR-0010 |
| Sentry (sentry.io, EU) | Opt-in crash reports (TS/Angular only) and weekly usage counts, off by default, strict allow-list + scrubbing | [DECIDED] ADR-0011 |

---

## 4. Solution Strategy

### 4.1 App Technology

**[DECIDED] Capacitor 9 + Angular + Ionic Framework** (ADR-0001, ADR-0002), matching the proven
MyCards baseline:

| Option | TypeScript share | Camera + image barcode scan | Share target | Play Store | Remarks |
|---|---|---|---|---|---|
| **A. Capacitor + Angular + Ionic** | ~100 % app code; tiny Kotlin plugins only if needed | `@capacitor-mlkit/barcode-scanning` supports both `scan()` and `readBarcodesFromImage()` | `ACTION_SEND` via community plugin or tiny Kotlin bridge | Native AAB via Gradle 9 | **Chosen.** Runs in desktop browser for fast dev/e2e; matches MyCards |
| B. React Native / Expo | ~100 % | Expo / ML Kit | Native config plugin | AAB | React only; different ecosystem from MyCards |
| C. PWA + TWA | 100 % | JS decoders weaker on damaged/angled labels | Web Share Target (requires hosted domain) | Requires own web server | Violates no-backend / local-first robustness |

### 4.2 Core Strategy Decisions

| Topic | Decision | ADR |
|---|---|---|
| Persistence | SQLite for structured return items & photos metadata; resized JPEG files (≤ 1600 px, 80 %) in app sandbox | ADR-0003 |
| Carrier tracking & APIs | Pluggable `CarrierAdapter` registry for DACH carriers (auto-detection + tracking URL + optional open/user-keyed API status provider); manual status always available | ADR-0004 |
| Barcode input & Share | ML Kit camera scanner UI (no `CAMERA` permission) + gallery image decoding + Android Share target (`image/*`, `text/plain`) + manual entry; no OCR in v1 | ADR-0005 |
| Barcode display & model | Offline rendering via `bwip-js` + high-brightness presentation mode; unified 5-step status model + separate `archived` flag | ADR-0006 |
| Backup & export | Own versioned ZIP format (optional password) + Android Auto Backup enabled | ADR-0007 |
| Platform & i18n | Android 14+ (API 34), phones only; English UI with Transloco i18n ready for German | ADR-0008 |
| License & security | `GPL-3.0-or-later`; Dependabot, CodeQL, dependency review, secret scanning | ADR-0009 |
| Build, release & SBOM | GitHub Actions, tag `vX.Y.Z` → signed AAB + APK + CycloneDX SBOM → fastlane `supply` (internal testing) + GitHub release | ADR-0010 |
| Telemetry | Opt-in Sentry (`@sentry/browser`, EU region), off by default, scrubbed, local "Sent data" log | ADR-0011 |

---

## 5. Building Block View

```mermaid
flowchart TB
  subgraph UI[UI layer - Angular / Ionic]
    ReturnList[Return list - Active & Archived tabs, search, filter]
    ReturnDetail[Return detail - tracking link, status, barcode view, photos]
    ReturnEdit[Return editor - form, carrier picker, deadline, refund]
    AddFlow[Add flow - camera scan, image pick, share intake, manual]
    Settings[Settings - carrier API keys, import/export, privacy]
  end
  subgraph Domain[Domain layer - plain TypeScript, framework independent]
    ReturnService[ReturnService - CRUD, status transitions, archive]
    CarrierRegistry[CarrierRegistry - DACH pattern matching & adapters]
    StatusSync[StatusSyncService - refresh via open carrier API]
    ImportIntake[BarcodeIntakeService - parse scanned code/URL]
    BackupService[ImportExportService - ZIP backup]
    Ports[Ports: ReturnRepository, BarcodeScanner, BarcodeRenderer, CarrierApiClient, ExternalLauncher, FileStorage, ShareIntake]
  end
  subgraph Infra[Platform adapters - Capacitor & libraries]
    SqliteRepo[SQLite repository + migrations + photo files]
    MlKit[ML Kit scanner & image decoder]
    Bwip[bwip-js barcode renderer]
    CarrierHttp[CapacitorHttp carrier API adapters]
    BrowserLaunch[External browser / Custom Tab launcher]
    ShareAdapter[Android Share Intent adapter]
    Brightness[Presentation mode / brightness adapter]
    FileAdapter[Filesystem & Share sheet adapter]
  end
  UI --> Domain --> Infra
```

[DECIDED] The `domain/` layer is plain TypeScript with port interfaces and zero imports from
Angular, Ionic, Capacitor, or Transloco (enforced by ESLint). All business logic — carrier pattern
detection, tracking URL generation, status mapping, filtering, archiving, and backup serialization —
is unit-testable with Vitest without a device.

### 5.1 Domain Model (ADR-0006)

| Entity | Attributes |
|---|---|
| `ReturnItem` | `id`, `trackingCode`, `barcodeValue` (optional, if distinct from human-readable tracking code, e.g. QR payload), `barcodeType` (optional, 13 ML Kit / `bwip-js` formats), `carrierId`, `shopName`, `description` / `note`, `status` (`created` \| `dropped_off` \| `in_transit` \| `delivered` \| `refunded`), `statusSource` (`manual` \| `api`), `carrierStatusText` (optional raw status from carrier API), `lastCheckedAt` (optional ISO timestamp), `refundAmount` (optional minor units or decimal), `currency` (default `EUR`, supports `CHF` etc.), `returnDeadline` (optional `YYYY-MM-DD`), `trackingUrlOverride` (optional URL), `archived` (boolean), `createdAt`, `updatedAt` |
| `Photo` | `id`, `returnItemId`, `role` (`receipt` \| `label` \| `other`), `position`, file path `photos/<id>.jpg` |
| `CarrierDefinition` | `id`, `displayName`, `region` (`DE` \| `AT` \| `CH` \| `DACH` \| `GLOBAL`), `codePatterns` (regexes for auto-detection), `trackingUrlTemplate`, `apiCapability` (`none` \| `open` \| `user_key`) |

### 5.2 Source Code Structure

| Folder | Layer | Content |
|---|---|---|
| `src/app/domain/model/` | Domain | `ReturnItem`, `ReturnStatus`, `Photo`, `CarrierDefinition`, `BarcodeType` |
| `src/app/domain/ports/` | Domain | Interfaces: `ReturnRepository`, `BarcodeScanner`, `BarcodeRenderer`, `CarrierStatusProvider`, `ExternalLauncher`, `ShareIntake`, `PresentationMode`, `BackupFilePort` |
| `src/app/domain/services/` | Domain | `ReturnService`, `CarrierRegistry`, `BarcodeIntakeService`, `StatusSyncService`, `ImportExportService` |
| `src/app/infrastructure/` | Platform adapters | `sqlite/` (migrations + repo), `carriers/` (DACH carrier URL + optional API adapters), `scanner/` (ML Kit), `barcode/` (`bwip-js`), `share/`, `http/`, `providers.ts` (composition root) |
| `src/app/ui/pages/` | UI | Ionic pages: return list (active/archived), return detail, return editor, settings |
| `src/app/i18n/` | UI | Transloco loader; dictionaries in `src/assets/i18n/` |
| `src/testing/` | Tests | Builders, in-memory port fakes, in-memory `sql.js` test database |

---

## 6. Runtime View

### 6.1 Add Return via Camera, Gallery Image, or Share Sheet

```mermaid
sequenceDiagram
  actor User
  participant Entry as List (+) or Android Share
  participant ML as ML Kit Scanner / Image Decoder
  participant Intake as BarcodeIntakeService
  participant Reg as CarrierRegistry
  participant Edit as Return Editor
  alt Camera scan
    User->>Entry: tap + → "Scan barcode"
    Entry->>ML: scan() (Google code scanner UI)
    ML-->>Entry: { type, value }
  else Image from gallery
    User->>Entry: tap + → "Import from image"
    Entry->>ML: pickImage() → readBarcodesFromImage(uri)
    ML-->>Entry: Barcode[] (user picks if > 1)
  else Shared from Email / Shop app
    User->>Entry: Android Share image or URL
    Entry->>ML: readBarcodesFromImage(uri) (if image)
    ML-->>Entry: { type, value } or shared URL
  end
  Entry->>Intake: parse(value, type)
  Intake->>Reg: detectCarrier(trackingCode / URL)
  Reg-->>Intake: suggestedCarrierId + extractedCode
  Entry->>Edit: open pre-filled form (code, barcodeType, carrier, optional image attached)
  User->>Edit: add shop name / deadline / refund & save
```

If an image contains multiple barcodes (common on return labels with both a routing barcode and a
tracking barcode), the app lets the user pick which decoded barcode to use (prioritizing codes that
match a known DACH carrier pattern). If no barcode is found in an image, the app informs the user,
offers to attach the image anyway, and opens manual entry.

### 6.2 Open Tracking Page or Present Drop-Off Barcode

```mermaid
sequenceDiagram
  actor User
  participant Detail as Return Detail Page
  participant Reg as CarrierRegistry
  participant Browser as ExternalLauncher
  participant PM as PresentationMode
  participant Bwip as BarcodeRenderer
  User->>Detail: open return entry
  alt Open carrier tracking
    User->>Detail: tap "Open tracking"
    Detail->>Reg: buildTrackingUrl(item)
    Reg-->>Detail: HTTPS tracking URL (or override)
    Detail->>Browser: openUrl(url)
  else Show return code at Paketshop / Packstation
    User->>Detail: tap barcode preview
    Detail->>PM: enter() (max brightness, keep awake)
    Detail->>Bwip: toSvg(barcodeType, barcodeValue)
    Detail-->>User: full-width barcode + human-readable code
    User->>Detail: close barcode view
    Detail->>PM: exit()
  end
```

### 6.3 Refresh Package Status (Open Carrier API vs. Manual State)

```mermaid
sequenceDiagram
  actor User
  participant Detail as Return Detail / List
  participant Sync as StatusSyncService
  participant Adapter as CarrierStatusProvider
  participant Repo as ReturnRepository
  User->>Detail: tap "Refresh status" (or pull-to-refresh)
  Detail->>Sync: refresh(item)
  alt Carrier has active API provider (open or user-key configured)
    Sync->>Adapter: fetchStatus(trackingCode)
    alt Success
      Adapter-->>Sync: { status, carrierStatusText, checkedAt }
      Sync->>Repo: updateStatus(id, status, source='api', ...)
      Sync-->>Detail: updated status + timestamp
    else Network error / rate limit / unsupported
      Adapter-->>Sync: ApiError
      Sync-->>Detail: non-blocking notice; existing status preserved
    end
  else No open API available for carrier
    Sync-->>Detail: manual status picker shown
    User->>Detail: pick state (Created → Dropped off → In transit → Delivered → Refunded)
    Detail->>Repo: updateStatus(id, status, source='manual')
  end
```

---

## 7. Deployment View

- **[PROPOSAL] Application ID:** `de.orisian.apps.returntracker` (must be finalized before the first
  Google Play upload; cannot change afterward).
- **Artifact:** Android App Bundle (AAB), signed with an upload key; Play App Signing enabled.
- **Release channels:** internal testing → closed testing (12 testers / 14 days if required by
  account policy) → production.
- **Source hosting:** GitHub repository `mdelta/return-tracker`.
- **CI/CD (GitHub Actions, ADR-0010):**
  - Every push and PR: lint, unit tests (Vitest), e2e tests (Playwright), debug APK build, and
    combined CycloneDX SBOM artifact.
  - Tag `vX.Y.Z`: computes `versionName = X.Y.Z` and `versionCode = X*10000 + Y*100 + Z`, builds
    signed AAB + APK (keystore from GitHub Secrets), uploads hidden source maps to Sentry if
    configured (ADR-0011), uploads AAB + `fastlane/metadata/android/en-US/` store listing to Google
    Play **internal testing** via `fastlane supply`, and publishes a GitHub Release with AAB, APK,
    and SBOM.
  - Security automation: Dependabot (npm + Gradle dependency submission), CodeQL, dependency review
    on PRs, and secret scanning (ADR-0009).

---

## 8. Cross-cutting Concepts

- **Privacy & permissions:** No `CAMERA` permission (Google code scanner UI, ADR-0005); no broad
  storage permission (Android photo picker); `INTERNET` permission kept for opening tracking /
  calling open carrier APIs / ML Kit metrics / opt-in Sentry. Privacy policy in `docs/privacy.md`,
  shown in-app and on GitHub Pages.
- **Data model & migration safety:** Versioned SQLite migrations in
  `src/app/infrastructure/sqlite/migrations.ts` (`schema_migration` table); released migrations are
  append-only. Backup ZIPs carry an explicit `schemaVersion`.
- **Internationalization:** English UI at launch via Transloco (`src/assets/i18n/en.json`), with
  date/currency formatting aware of locale and all UI copy externalized so German (`de.json`) can be
  added cleanly (ADR-0008).
- **Accessibility & theming:** Ionic semantic colors, system light/dark mode support, high-contrast
  white quiet zone around rendered barcodes regardless of dark mode.
- **Testing strategy:** TDD for domain logic, SOLID boundaries enforced by ESLint, Vitest unit tests
  (including real SQL via in-memory `sql.js`), Playwright e2e tests in browser, and ≥ 80 % unit line
  coverage as a soft goal.
- **Cross-platform tooling:** All `package.json` scripts must run on both Windows (`cmd.exe` /
  PowerShell) and Linux without POSIX-only shell idioms (invoke CLIs via Node scripts /
  `process.execPath`).
- **Security:** `SECURITY.md`, Dependabot, CodeQL, dependency review, CycloneDX SBOM (ADR-0009,
  ADR-0010).
- **Android Auto Backup:** Enabled by default (ADR-0007); receipt/label photos resized to ≤ 1600 px
  JPEG 80 % to stay within Google's 25 MB per-app quota.

---

## 9. Architecture Decisions

Decisions are recorded as ADRs in [`adr/`](adr/) (template: [`0000-template.md`](adr/0000-template.md)).

| ADR | Topic | Status |
|---|---|---|
| [0001](adr/0001-app-technology-capacitor.md) | App technology: Capacitor 9 | accepted |
| [0002](adr/0002-ui-framework-angular-ionic.md) | UI framework: Angular + Ionic Framework | accepted |
| [0003](adr/0003-persistence-sqlite-and-photos.md) | Persistence: SQLite + resized photo files in app sandbox | accepted |
| [0004](adr/0004-carriers-and-tracking-strategy.md) | DACH carriers, tracking URLs, and open API vs. manual status | accepted |
| [0005](adr/0005-barcode-scanning-image-import-and-share.md) | Barcode input: ML Kit camera + image decoding + Android Share target | accepted |
| [0006](adr/0006-barcode-rendering-and-return-data-model.md) | Return data model, workflow states, and `bwip-js` barcode rendering | accepted |
| [0007](adr/0007-import-export-and-auto-backup.md) | Backup: own ZIP export/import + Android Auto Backup | accepted |
| [0008](adr/0008-minimum-android-14-and-i18n.md) | Minimum Android 14 (API 34) and English i18n-ready UI | accepted |
| [0009](adr/0009-license-and-security.md) | License (`GPL-3.0-or-later`) and vulnerability management | accepted |
| [0010](adr/0010-release-via-github-actions-and-sbom.md) | Releases via GitHub Actions and combined CycloneDX SBOM | accepted |
| [0011](adr/0011-opt-in-telemetry-sentry.md) | Opt-in crash reports and usage data via Sentry (EU) | accepted |

---

## 10. Quality Requirements

| ID | Quality goal | Scenario | Measure |
|---|---|---|---|
| QS-1 | Privacy & local-first | User adds, edits, and archives a return without triggering an API refresh or enabling Sentry. | Zero user return data (tracking code, shop, refund, photo) leaves the device over the network. |
| QS-2 | Usability & speed | User shares a return-label screenshot from an email app to Return Tracker. | App opens pre-filled editor with decoded barcode and suggested DACH carrier in ≤ 3 s on a mid-range Android 14 phone. |
| QS-3 | Usability & speed | User opens an active return at a Paketshop to show its QR code. | Rendered barcode appears locally (`bwip-js`, no network) at maximum brightness in ≤ 1 s. |
| QS-4 | Extensibility | Developer adds a new carrier (tracking URL + regex patterns + optional API adapter). | Changes are confined to a new adapter file + registration in `CarrierRegistry`; zero edits to UI or core `ReturnService`. |
| QS-5 | Data safety | User exports a backup ZIP and imports it on a fresh install. | All active and archived returns, statuses, metadata, and attached photos are restored without loss. |

---

## 11. Risks, Technical Debt and Open Questions

### 11.1 Risks

| Risk | Mitigation |
|---|---|
| Most DACH carriers (DHL, UPS, DPD, GLS, Hermes, Swiss Post, Österreichische Post) do not offer a free, keyless public tracking API — they require developer registration, API keys, or OAuth | Architecture never relies on an API for core value: one-tap tracking URLs + clear 5-step manual status work for every carrier; `CarrierStatusProvider` supports truly open APIs or optional user-supplied API keys without needing an own backend (ADR-0004) |
| Carrier tracking URL templates or unofficial endpoints change without notice | Isolate carrier templates in `infrastructure/carriers/`, support per-entry `trackingUrlOverride`, and cover URL builders with unit tests |
| Return labels often contain multiple barcodes (routing code + parcel ID + shop order code) | ML Kit `readBarcodesFromImage()` returns all detected barcodes; rank matches against known DACH carrier patterns and let the user choose when ambiguous (ADR-0005) |
| Return QR codes sometimes encode a carrier URL or structured payload rather than the bare tracking number | Store `trackingCode` and `barcodeValue` separately; `BarcodeIntakeService` extracts tracking numbers from known carrier URLs while preserving the exact `barcodeValue` for drop-off rendering (ADR-0006) |
| Auto Backup 25 MB per-app quota exceeded by many receipt/label photos | Shrink photos to ≤ 1600 px JPEG 80 % (ADR-0003); manual ZIP export remains the primary backup |
| ML Kit depends on Google Play services and sends usage metrics (no images/barcode values) to Google | Accepted (Play Store distribution); disclosed in privacy policy and Play Data-safety form; manual entry always works (ADR-0005) |
| Android `ACTION_SEND` Share target requires native intent bridging in Capacitor | Keep the native bridge minimal and isolated behind `ShareIntake` port (ADR-0001, ADR-0005) |
| Opt-in Sentry error messages could accidentally contain a tracking code or shop name | Strict allow-list + domain scrubbing of stored codes/shop names/numbers ≥ 4 digits + user-visible "Sent data" log (ADR-0011) |
| Dependency vulnerabilities after release | Daily Dependabot + CodeQL + PR dependency review + CycloneDX SBOM (ADR-0009, ADR-0010) |

### 11.2 Open Questions

| ID | Question |
|---|---|
| Q-1 | Confirm Android Application ID `de.orisian.apps.returntracker` before creating the Play Console app entry. |
| Q-2 | Should German (`de`) localization be included in v1 (given DACH focus) or added right after the English v1 release? |
| Q-3 | Should an implementation plan (`docs/implementation-plan.md`) be drafted next, before scaffolding the Capacitor + Angular project? |

---

## 12. Glossary

| Term | Definition |
|---|---|
| Return item | A package return tracked by the app (code, carrier, shop, status, optional barcode/photos/refund/deadline) |
| Return code | Tracking number or drop-off barcode/QR payload issued by a shop or carrier for a parcel return |
| DACH | Germany (DE), Austria (AT), and Switzerland (CH) |
| Carrier adapter | Pluggable module providing pattern recognition, tracking URL generation, and optional API status lookup for one parcel carrier |
| AAB | Android App Bundle – Google Play upload format |
| ADR | Architecture Decision Record |
| SBOM | Software Bill of Materials (CycloneDX JSON) |
