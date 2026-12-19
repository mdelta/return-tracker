# ADR-0001: App technology – Capacitor 9

- Status: accepted
- Date: 2026-12-19
- arc42 reference: 2, 4.1

## Context

Return Tracker targets Android phones only (distributed via Google Play). The product owner wants
the codebase primarily in TypeScript, using Kotlin only where strictly necessary, and reusing the
proven MyCards technology baseline.

## Options

Capacitor, React Native/Expo, and PWA + Trusted Web Activity – compared in arc42 section 4.1.

## Decision

Use **Capacitor 9** (with Android Gradle Plugin 9 and Gradle 9): the app is a TypeScript web
application running inside an Android WebView, accessing native Android capabilities via Capacitor
plugins.

## Consequences

- Nearly 100 % of application code is TypeScript; UI and domain logic can be developed and tested
  in a desktop browser (Vitest + Playwright).
- Native features use maintained Capacitor plugins (ML Kit barcode scanning, SQLite, filesystem,
  camera/photo picker, browser/app launcher, HTTP, share).
- Only features without a suitable plugin (e.g. window brightness for barcode presentation, or a
  minimal `ACTION_SEND` Share Intent receiver if a community plugin is unsuitable for Capacitor 9)
  use a small, isolated Kotlin plugin.
- The generated `android/` project is committed; manual native edits are kept minimal.
