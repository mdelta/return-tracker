# ADR-0009: License (GPL-3.0-or-later) and vulnerability management

- Status: accepted
- Date: 2026-12-19
- arc42 reference: 1.1, 2, 7, 8

## Context

Return Tracker adopts the MyCards baseline for open-source licensing and automated supply-chain /
code security (N-05).

## Decision

- **License:** GNU General Public License v3 or later (`GPL-3.0-or-later`, stored in `LICENSE`).
  Third-party dependencies must be GPL-3.0-compatible.
- **Vulnerability management:** Enable GitHub Dependabot (npm + Gradle dependency submission via
  GitHub Actions), CodeQL static analysis (JavaScript/TypeScript and Java/Kotlin), PR dependency
  review (blocking PRs that introduce known high/critical vulnerabilities), secret scanning, and a
  `SECURITY.md` disclosure policy.

## Consequences

- Known vulnerabilities in own code or dependencies are surfaced daily and on every pull request.
- Open-source licenses of npm and Android dependencies are generated automatically during the build
  (not committed as stale static lists) and displayed in Settings → Licenses.
