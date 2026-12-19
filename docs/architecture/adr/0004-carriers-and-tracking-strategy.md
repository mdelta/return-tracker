# ADR-0004: DACH carriers, tracking URLs, and open API vs. manual status

- Status: accepted
- Date: 2026-12-19
- arc42 reference: 1.1, 3.2, 4.2, 5, 6.3, 11.1

## Context

The app targets the DACH region (Germany, Austria, Switzerland) first and must operate local-first
with **no own backend** (N-02). Users need to open the carrier's tracking page easily (F-02) and
track package status automatically where a carrier offers an open API, falling back to manual status
selection otherwise (F-08, F-09).

In practice, most major DACH parcel carriers (DHL, Hermes, DPD, GLS, UPS, Österreichische Post,
Swiss Post) do not expose a free, anonymous, keyless public tracking API — their official APIs
require developer registration, API keys, or OAuth client credentials (which cannot be safely
embedded in an open-source client app without a proxy backend).

## Options

1. **Pluggable `CarrierAdapter` registry, no own backend:**
   - Every DACH carrier adapter provides code pattern matching (auto-detection) and a verified
     public tracking web URL builder (opened via `@capacitor/browser` / system browser).
   - Automatic status tracking is an optional capability (`CarrierStatusProvider`) per carrier:
     used when a carrier offers a genuinely open/keyless public API, or optionally when the user
     enters their own personal API key in Settings (stored locally in `@capacitor/preferences`, never
     shipped in the app). HTTP requests use `CapacitorHttp` to avoid WebView CORS issues.
   - Whenever automatic status is unavailable, fails, or is overridden, the user sets the return's
     state manually (ADR-0006).
2. Run a small proxy backend holding carrier API credentials – violates the "no own backend,
   local-first" constraint and adds ongoing server operations and privacy exposure.
3. Rely on undocumented/scraped carrier web endpoints – fragile, risks breaking or violating
   carrier terms of service.

## Decision

Choose **Option 1**: local-first pluggable `CarrierAdapter` architecture covering DACH carriers
first, with one-tap tracking URLs and manual status as the universal baseline, and optional
`CarrierStatusProvider` adapters for carriers with an open (or user-keyed) API.

### Initial DACH carrier set (v1)

| Carrier ID | Display name | Region | Tracking URL | API capability (initial) |
|---|---|---|---|---|
| `dhl` | DHL Paket / Retoure | DE / DACH | `https://www.dhl.de/de/privatkunden/pakete-empfangen/verfolgen.html?piececode={code}` | `user_key` (DHL Shipment Tracking – Unified API requires an API key; optional user key in Settings) |
| `deutsche-post` | Deutsche Post | DE | `https://www.deutschepost.de/de/s/sendungsverfolgung.html?piececode={code}` | `none` |
| `hermes` | Hermes | DE / AT | `https://www.myhermes.de/empfangen/sendungsverfolgung/sendungsinformation#{code}` | `none` |
| `dpd` | DPD | DACH | `https://tracking.dpd.de/status/de_DE/parcel/{code}` | `none` |
| `gls` | GLS | DACH | `https://gls-group.com/DE/de/paketverfolgung?match={code}` | `none` |
| `ups` | UPS | GLOBAL | `https://www.ups.com/track?tracknum={code}` | `none` |
| `post-at` | Österreichische Post | AT | `https://www.post.at/sv/sendungsdetails?snr={code}` | `none` |
| `swiss-post` | Swiss Post | CH | `https://service.post.ch/ekp-web/ui/entry/search/{code}` | `none` |
| `other` | Other / Custom | GLOBAL | User-provided `trackingUrlOverride` (optional) | `none` |

Each carrier's official API availability will be re-checked during implementation; any carrier that
offers a documented keyless open API can be upgraded from `none` to `open` by adding an adapter
implementing `CarrierStatusProvider`.

## Consequences

- Core functionality (list returns, open tracking page, track progress) works reliably for every
  carrier with zero server infrastructure and zero embedded secrets.
- Adding a new carrier or upgrading a carrier to live API tracking is isolated to
  `src/app/infrastructure/carriers/` and requires no UI or domain refactoring.
- Tracking URLs are verified against live carrier web pages and unit-tested; per-entry
  `trackingUrlOverride` covers unusual or shop-specific return portals.
- No automatic background polling in v1 (manual refresh / pull-to-refresh only), keeping battery
  usage, permissions, and network requests minimal and user-initiated.
