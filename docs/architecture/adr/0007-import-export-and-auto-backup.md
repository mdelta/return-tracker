# ADR-0007: Import/export backup format and Android Auto Backup

- Status: accepted
- Date: 2026-12-19
- arc42 reference: 1.1, 1.2, 3.2, 4.2, 8, 11.1

## Context

Because Return Tracker is local-first with no cloud sync (N-02), users need reliable protection
against device loss or phone migration (F-13, quality goal #3).

## Options

1. **Own versioned ZIP export/import (optional password) + Android Auto Backup enabled** (same as
   MyCards).
2. JSON-only export (cannot bundle receipt/label photos cleanly).
3. Cloud sync backend – rejected (no own backend).

## Decision

- **Manual export/import:** Export all active and archived returns plus attached photos into a
  single versioned ZIP archive (`manifest.json` with `schemaVersion`, `returns.json`, `photos/`),
  optionally encrypted with a user-supplied password. Export uses the Android share sheet; import
  uses the system file picker (user chooses clean replace or add/overwrite by ID).
- **Android Auto Backup:** Keep Android Auto Backup enabled (`android:allowBackup="true"`) so the
  SQLite database and resized `photos/` folder are backed up automatically to the user's Google
  account.

## Consequences

- Export/import runs through `ImportExportService` against the `ReturnRepository` domain port,
  decoupled from SQLite internals.
- Photos are resized on capture/import (ADR-0003) to stay within Android Auto Backup's 25 MB
  per-app quota; manual ZIP export remains the primary full backup mechanism.
- Optional user-supplied carrier API keys (ADR-0004) are stored in `@capacitor/preferences` and
  excluded from plain backups by default so secrets are not accidentally shared.
