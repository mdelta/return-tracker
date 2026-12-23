# ADR-0003: Persistence – SQLite and sandbox photo files

- Status: accepted
- Date: 2026-12-19
- arc42 reference: 1.2, 3.2, 4.2, 5.1, 5.2

## Context

Return Tracker is local-first with no own backend (N-02). Each return entry stores structured
metadata (code, carrier, shop, status, deadline, refund amount, timestamps, archived flag) and
optional attached photos (drop-off receipts, return labels; F-11).

## Options

1. **SQLite (`@capacitor-community/sqlite`) + JPEG files in app sandbox** – relational queries
   (active/archived filtering, search, sorting by deadline/updated), versioned schema migrations,
   and `jeep-sqlite` / `sql.js` for browser dev & tests.
2. Key-value store (`@capacitor/preferences`) – unsuitable for structured queries and growing lists.
3. Plain JSON file in app sandbox – whole-file rewrites, manual migration and concurrency handling.

## Decision

Use **SQLite** for structured return data and photo metadata, and store photo binaries as resized
JPEG files (`photos/<id>.jpg`) in the app's private `Directory.Data` sandbox via
`@capacitor/filesystem`. Access SQLite only through the `ReturnRepository` domain port.

## Consequences

- Schema migrations are versioned (`schema_migration` table) and append-only from v1.
- SQLite adapters are tested against real SQL in unit tests using in-memory `sql.js`.
- Photos are resized to ≤ 1600 px on the longer edge and saved as JPEG at 80 % quality so app data
  stays comfortably within Android Auto Backup's 25 MB quota (ADR-0007).
- Orphaned photo files (after photo replacement, entry deletion, or backup import) are cleaned up
  automatically.
