# Return Tracker

Android app for managing package return codes and tracking – scan or import return barcodes,
present drop-off QR/barcodes, open carrier tracking pages, and track return progress locally.
Built with Capacitor, Angular, and Ionic (TypeScript).

Return Tracker is **local-first** with no own backend: all return codes, metadata, and receipt
photos stay on the device. Targets DACH-region carriers first (DHL, Deutsche Post, Hermes, DPD,
GLS, UPS, Österreichische Post, Swiss Post) with a custom carrier fallback.

Status: architecture & planning phase (requires Android 14 / API 34 or newer).

## Documentation

- [Architecture Documentation (arc42)](docs/architecture/arc42.md)
- [Architecture Decision Records (ADRs)](docs/architecture/adr/)
- [Implementation Plan](docs/implementation-plan.md)

## License

`GPL-3.0-or-later` (see [ADR-0009](docs/architecture/adr/0009-license-and-security.md)).
