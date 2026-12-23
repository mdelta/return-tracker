# ADR-0011: Opt-in crash reports and usage data via Sentry (EU)

- Status: accepted
- Date: 2026-12-19
- arc42 reference: 1.2, 3.2, 8, 11.1

## Context

Following the MyCards baseline, optional diagnostics help improve stability and prioritize carrier
support while preserving Return Tracker's #1 quality goal (privacy & local-first).

## Options

1. **Opt-in Sentry (`@sentry/browser`, EU data region)** – two separate toggles, both off by
   default, strict allow-list + domain scrubbing, local "Sent data" log.
2. No telemetry at all – strict zero telemetry, no visibility into field crashes.

## Decision

Adopt the MyCards opt-in Sentry model:

- **Two independent switches** in Settings ("Send crash reports" and "Send usage data"), **both off
  by default**. Turning either on first displays exactly what is sent.
- **App TypeScript errors only (`@sentry/browser`):** lazy-loaded only when enabled; no native
  Android crash SDK, no breadcrumbs, no tracing, no sessions, no IP storage (`sendDefaultPii:
  false`, IP storage disabled in Sentry EU project).
- **Never sent:** tracking codes, barcode values, shop names, item notes, refund amounts, photos,
  custom tracking URLs, or carrier API keys.
- **Allow-list & scrubbing:** `beforeSend` rebuilds events from an explicit allow-list and scrubs
  all stored return texts (≥ 3 chars), quoted strings, and numbers ≥ 4 digits from error messages.
- **Weekly usage summary (when opted in):** counts only (active/archived return counts, counts per
  carrier ID, counts per status, feature usage counts like camera scan / image import / share /
  tracking open / export).
- **Transparency:** every accepted event (last 20) is stored locally in `@capacitor/preferences` and
  inspectable under Settings → "Sent data".
- **Build-time DSN (`SENTRY_DSN`):** builds without `SENTRY_DSN` (local dev, CI debug, forks) hide
  both switches and never initialize Sentry.

## Consequences

- Privacy policy and Google Play Data-safety form declare crash logs and diagnostics as optional,
  user-controlled collection.
- Because the SDK is gated behind `SENTRY_DSN` and off by default, telemetry can also be omitted
  completely if the product owner decides not to provision a Sentry project.
