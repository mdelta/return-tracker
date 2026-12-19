# ADR-0010: Releases via GitHub Actions and combined CycloneDX SBOM

- Status: accepted
- Date: 2026-12-19
- arc42 reference: 1.1, 2, 7, 8

## Context

Return Tracker is distributed via Google Play Store and requires repeatable CI builds, automated
internal-track uploads, and a combined Software Bill of Materials (N-01, N-04).

## Decision

- **CI on every push / PR:** Run lint, unit tests (Vitest), e2e tests (Playwright), build a debug
  APK, and generate one combined **CycloneDX JSON SBOM** covering both npm and Android/Gradle
  dependencies as a build artifact.
- **Release on tag `vX.Y.Z`:**
  - Derive `versionName = X.Y.Z` and `versionCode = X*10000 + Y*100 + Z` from the git tag.
  - Build a signed AAB and APK using the upload keystore stored in GitHub Secrets (Play App Signing
    enabled).
  - Upload hidden source maps to Sentry when configured (ADR-0011).
  - Upload the AAB and store metadata (`fastlane/metadata/android/en-US/`) to Google Play
    **internal testing** via `fastlane supply`.
  - Create a GitHub Release attaching the signed AAB, APK, and combined CycloneDX SBOM.
  - Promotion from internal testing to closed testing and production is performed manually in Play
    Console.

## Consequences

- No signing keys or Play service-account credentials are ever committed to the repository.
- Every release has a verifiable SBOM and reproducible artifact trail.
- The very first AAB upload to Google Play Console is done manually to register the app entry.
