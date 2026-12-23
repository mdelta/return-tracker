# ADR-0006: Return data model, workflow states, and barcode rendering

- Status: accepted
- Date: 2026-12-19
- arc42 reference: 1.1, 4.2, 5.1, 6.2, 6.3

## Context

Return Tracker must give users a clear overview of open and archived returns, store relevant
metadata (shop, refund, deadline, receipt photos), support both automatic and manual status updates,
and render stored return barcodes/QR codes when the user drops off a parcel at a Paketshop or
Packstation (F-06, F-07, F-09, F-12).

## Options

- **Barcode rendering:** `bwip-js` (offline SVG/canvas rendering for all 13 ML Kit formats, proven in
  MyCards) vs. `zxing`.
- **Workflow states:** Fixed 5-step return lifecycle (`Created` → `Dropped off` → `In transit` →
  `Delivered` → `Refunded`) + separate manual `archived` boolean vs. free-text user states.

## Decision

1. **Barcode rendering:** Use **`bwip-js`** to render stored barcodes/QR codes offline on the return
   detail screen, with a full-width high-brightness presentation mode (`PresentationMode` port,
   white quiet zone even in dark mode) when tapped for Paketshop / Packstation scanning.
2. **Separate `trackingCode` and `barcodeValue`:** Store `trackingCode` (human-readable tracking
   number used for carrier tracking URLs and API calls) separately from `barcodeValue` (exact raw
   payload scanned from a return QR/barcode, e.g. a DHL Retoure QR payload) so drop-off rendering
   always reproduces the exact scanned barcode while tracking links use the clean tracking code.
3. **Unified 5-step status + manual archive:**
   - `ReturnStatus`: `created` | `dropped_off` | `in_transit` | `delivered` | `refunded`.
   - `statusSource`: `manual` | `api` (with optional `carrierStatusText` and `lastCheckedAt` when
     updated from an open carrier API).
   - `archived`: boolean toggled manually by the user (independent of status, so any return — e.g.
     refunded or cancelled — can be archived and later unarchived).
4. **Return fields:** `id`, `trackingCode`, `barcodeValue`, `barcodeType`, `carrierId`, `shopName`,
   `description` / `note`, `status`, `statusSource`, `carrierStatusText`, `lastCheckedAt`,
   `refundAmount`, `currency` (default `EUR`), `returnDeadline`, `trackingUrlOverride`, `archived`,
   `createdAt`, `updatedAt`, plus 0..n `Photo` attachments (`receipt` | `label` | `other`).

## Consequences

- Fixed status enum enables clean filtering, consistent badges, i18n labels, and deterministic
  mapping from carrier API responses.
- Users can both present a digital return QR code *before* drop-off (`Created`) and track the
  parcel *after* drop-off (`Dropped off` → `In transit` → `Delivered` → `Refunded`) in one entry.
- A return entered manually without a `barcodeType` simply omits the barcode preview while keeping
  the copyable code and one-tap tracking button prominent.
