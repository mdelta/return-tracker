# ADR-0005: Barcode scanning, image import, and Android Share target

- Status: accepted
- Date: 2026-12-19
- arc42 reference: 1.1, 3.2, 4.2, 6.1, 11.1

## Context

Users receive return codes in multiple ways: printed on a paper return label, displayed as a QR
code / barcode in an email or shop app (often saved as a screenshot), or printed on a Paketshop
drop-off receipt. The app must allow adding a return via camera barcode scan, from an image, via
Android Share, or manually (F-03, F-04, F-05).

## Options

1. **Google ML Kit (`@capacitor-mlkit/barcode-scanning`) for both camera and image decoding +
   Android Share target + manual entry (no OCR in v1):**
   - Camera: `scan()` uses Google's Play services code scanner UI (no `CAMERA` permission required,
     no bundled model).
   - Gallery image: Android photo picker + `readBarcodesFromImage({ path })` decodes barcodes
     on-device without broad storage permissions.
   - Share target: Android `ACTION_SEND` intent filter for `image/*` and `text/plain` so users can
     share a screenshot/photo or tracking URL directly from their mail or shop app into Return
     Tracker.
2. JS-only decoders (`zxing-js`, `html5-qrcode`) – slower and less reliable on low-contrast,
   rotated, or multi-barcode shipping labels.
3. Include ML Kit Text Recognition (OCR) in v1 – adds extra model complexity and noisy text
   parsing on busy shipping labels; better deferred until real-world usage shows a need.

## Decision

Use **Option 1**: `@capacitor-mlkit/barcode-scanning` for camera scanning (`scan()`) and gallery /
shared image barcode decoding (`readBarcodesFromImage()`), paired with an Android `ACTION_SEND`
Share target and manual entry. Defer OCR to a potential later release.

## Consequences

- The app declares **no `CAMERA` permission** and **no broad media/storage permission** (photo
  picker provides scoped URI access).
- When an image contains multiple barcodes (typical on shipping/return labels), `BarcodeIntakeService`
  ranks results matching known DACH carrier patterns first and lets the user pick if more than one
  barcode is detected.
- If an image contains no decodable barcode, the user is notified, can still attach the image as a
  label/receipt photo, and enters the code manually.
- Receiving `ACTION_SEND` intents in Capacitor requires either a Capacitor 9–compatible community
  plugin or a small Kotlin bridge (`ShareIntentPlugin.kt`) hidden behind the `ShareIntake` domain
  port (ADR-0001).
- As in MyCards, ML Kit's Google Play services dependency and on-device usage metrics (no images or
  barcode values sent) are accepted and disclosed in the privacy policy and Play Data-safety form.
