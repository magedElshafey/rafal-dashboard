# Partial Returns — Dashboard

## Current phase

- Dashboard Phase 00: **Completed** (2026-12-08).
- Canonical requirements synchronization: **Completed**.
- Shared requirements version: **PR-REQ-0.1.0**.
- Phase 01: **Pending shared API contract design and approval**.
- Feature implementation: **Not started**. The existing Returns module remains a legacy request-level review implementation.

This is the existing feature documentation location. Its `designs/` and `references/` directories are retained; no parallel documentation hierarchy is required.

## Sources and authority

- **Canonical shared requirements:** [requirements.md](requirements.md), PR-REQ-0.1.0, owned by Storefront and synchronized byte-for-byte into Dashboard. It preserves the [original User Stories v0.1](references/user-stories-v0.1.docx), dated 30 November 2026, without approving proposed policies or amending the business specification.
- **Repository evidence:** the Dashboard Engineering Audit, recorded at local `dev` checkpoint `a8b7fad`, and current source code. Source references are observations, not proof of live backend behavior.
- **Selected technical direction:** the user's Phase 00 Dashboard Documentation Bootstrap instruction, recorded in [architecture decisions](architecture-decisions.md).
- The three supplied storefront screenshots illustrate customer interactions. They are **not approved Dashboard designs**. No newer Dashboard Partial Returns designs were found during the audit.

The six stories are US-044 (customer submission), US-158 (customer tracking/cancellation), US-051 (staff review), US-075 (warehouse receipt), US-159 (refund execution), and US-160 (shared calculation). Dashboard implementation primarily owns US-051, US-075 and US-159, plus the US-049 order-details integration.

## Documentation index

| Document                                            | Purpose                                                                                         |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| [Audit report](audit-report.md)                     | Dated repository findings, coverage, source evidence, limitations and original recommendations  |
| [Architecture decisions](architecture-decisions.md) | Selected technical direction, rationale, trade-offs and separately tracked unresolved decisions |
| [Implementation plan](implementation-plan.md)       | Shared Phase 00–09 execution order, Dashboard file plan, UI structure and validation gates      |
| [API reference](references/api-reference.md)        | Observed repository contracts, legacy incompatibilities and explicitly provisional operations   |

## Canonical synchronization and ownership

Canonical source: `D:/personal-projects/Rafal/docs/features/partial-returns/requirements.md`.

Dashboard synchronized destination: `docs/features/partial-returns/requirements.md`.

Shared version: **PR-REQ-0.1.0**. Expected, actual source and actual destination SHA-256 are identical:

`92F39314E44314EFCEDA8565D78B0D0D4A254C566205A422B1EB39217E8BB664`

Dashboard is a synchronized consumer, not an independent requirements owner. Future updates must originate from Storefront and be synchronized intentionally after version/hash verification. Do not edit, translate, reformat or normalize the synchronized file. The audit's historical excerpts are evidence, not an independently maintained interpretation. All six stories, BR-01–17, D-01–04, 43 ACs, 15 alternatives, worked examples and appendices remain in the canonical text; Storefront reports preservation of all 873 non-empty source paragraphs.

The canonical document's missing linked DOCX was resolved by a minimal byte-for-byte copy from Storefront to `references/user-stories-v0.1.docx`; the copy's hash was verified. Its decision-register link resolves to the matching Dashboard heading. No canonical text was changed to repair links.

The **shared approved API contract** will be supplied separately after engineering approval in Phase 01. The API reference here is evidence and gap analysis, not that contract. Approval of the simulation architecture does not approve proposed endpoint paths or unresolved business rules.

## Shared simulation ownership

The Storefront repository owns `scripts/storefront-mock.mjs`, the existing native Node HTTP server. Both applications will use one authoritative **in-memory order and return state through HTTP**. Dashboard reuses `VITE_API_BASE_URL`, Axios/`$http` and TanStack Query v5. It must not create a mock server, independent return store or refund calculator.

The simulation owns lifecycle, quantities, calculations, minimal authorization, version/idempotency checks, deterministic gateway outcomes, and synthetic notification/audit/Odoo events. Dashboard owns presentation, form drafts, immediate validation and query management. Production authorization and financial correctness remain backend responsibilities.

## Phase boundaries

Product Phase 1 covers the full partial-return lifecycle, including **production Odoo return creation on confirmed warehouse receipt**: sellable units to sellable stock, damaged units to the damaged-returns location, and nonmatching units excluded. The temporary simulator represents this integration with synthetic events only; that does not defer production receipt integration. Product Phase 2 includes **Odoo credit notes on refund**, loyalty adjustments, affiliate adjustments and new multi-country refund behavior. Existing country/session isolation must be preserved now. Product phases are distinct from the engineering execution phases 00–09.

The R2 VAT discrepancy remains unresolved under [Storefront decision P-16](architecture-decisions.md#financial-specification-discrepancy-p-16): original example 49.30 SAR versus per-line rounded VAT 49.31 SAR. Per-line rounding is a provisional simulation recommendation, pending Finance/Backend clarification, not an approved specification amendment.

Exchanges, store-credit wallets, partial pre-shipment cancellation, staff-created customer returns and carrier booking are outside this implementation. No implementation, dependency/configuration changes, commits, pushes or merges are authorized by this bootstrap.
