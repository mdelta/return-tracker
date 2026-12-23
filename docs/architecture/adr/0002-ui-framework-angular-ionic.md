# ADR-0002: UI framework – Angular and Ionic Framework

- Status: accepted
- Date: 2026-12-19
- arc42 reference: 2, 4.1, 4.2, 5.2

## Context

Capacitor works with any web framework. Return Tracker follows the MyCards baseline to keep tooling,
architecture, and developer experience consistent across the product owner's Android apps.

## Options

1. **Angular + Ionic Framework** – strong TypeScript support, mobile-native Material Design
   components, proven in MyCards.
2. React + Ionic / custom UI – different framework from MyCards.
3. Vue / Svelte – smaller Ionic/Capacitor ecosystem.

## Decision

Use **Angular** with **Ionic Framework** UI components.

## Consequences

- Mobile-ready Material Design components (lists, tabs/segments for Active vs. Archived, action
  sheets, modals, pull-to-refresh) out of the box.
- Domain logic remains strictly decoupled from Angular and Ionic (enforced by ESLint boundary rules
  on `src/app/domain/`).
- Angular dependency injection is wired only in the composition root
  (`src/app/infrastructure/providers.ts`).
