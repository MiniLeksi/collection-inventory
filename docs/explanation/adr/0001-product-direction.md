# ADR 0001: Product direction "Pocket Check"

- Status: accepted
- Date: 2026-12-15

## Context

The app exists to stop the owner from buying the same item twice. The brief made Windows the main platform and the iPhone a "nice to have". In the step 1 brainstorm the owner confirmed that duplicate buys happen in shops and at conventions, where the laptop is not at hand.

## Options considered

- **A. The Ledger (simplest):** a Windows-only catalog with all of F1 to F12. Fast to build, but no help in the shop.
- **B. Pocket Check (most useful):** A plus a phone that can look things up in the shop, even when the laptop is off. Series pages, and a view of the manga volumes that are missing. The hard part is keeping the phone and the laptop in step.
- **C. Scan & Shelf (surprising):** barcode scan to add and check, with auto-filled details from online catalogs, and a themed shelf view. Catalog coverage is weak for manga editions and figures, and the iPhone camera needs a secure connection.

## Decision

B, built in A's order: ship A's features as thin end-to-end slices, designed for the phone from day one. Make the phone copy work offline as its own milestone. Keep barcode scanning from C on the "later" list.

## Consequences

- The phone is a required target, not a bonus. Every screen must work on a small touch screen.
- Keeping the data in step between devices is the riskiest part, so the step 2 tech research must settle it first.
- Barcode scanning may come back after v1.
- Grilling, 2026-12-15: the phone can edit too (add, edit, mark a wishlist item as bought). Changes can now come from both devices, so syncing must merge them instead of copying one way.
