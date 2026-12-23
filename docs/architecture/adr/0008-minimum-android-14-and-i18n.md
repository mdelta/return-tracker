# ADR-0008: Minimum Android 14 (API 34) and English i18n-ready UI

- Status: accepted
- Date: 2026-12-19
- arc42 reference: 2, 4.2, 8

## Context

Following the MyCards baseline, Return Tracker targets modern Android phones without carrying legacy
storage/permission workarounds, and starts with English UI copy while preparing for additional
languages (particularly German, given the DACH carrier focus).

## Decision

- **Minimum SDK:** Android 14 (API level 34), Android phones only (no iOS, no tablet-specific
  layouts). Target and compile SDK track the latest Google Play requirement.
- **Language & i18n:** English (`en`) is the initial UI language for v1. All user-facing strings are
  externalized from day one using **Transloco** (`src/assets/i18n/en.json`), and dates/amounts use
  locale-aware formatting. German (`de`) localization is planned for after the English v1 release
  (PO 2026-12-23).

## Consequences

- Android 14+ guarantees the modern Android photo picker (no legacy `READ_EXTERNAL_STORAGE`
  permission) and predictable edge-to-edge / WebView behavior.
- Adding German (`de.json`) later requires only translating the dictionary file and adding a
  language selector / locale detection, with no component refactoring.
