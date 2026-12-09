# Architecture decisions

Recorded 2026-12-08. These technical decisions are selected by the Phase 00 brief. Business and integration questions below remain unresolved.

Phase 00 synchronization is complete. [Canonical requirements](requirements.md) version **PR-REQ-0.1.0** is owned by Storefront; Dashboard consumes its verified byte-for-byte copy. Phase 01-E also synchronizes the accepted local contract **PR-API-0.1.0-rc.2** from Storefront commit `b99bba216b2ff6cfb059aac7402f86cb0f368aff`, blob `3c91a469d9eaf28c1606caaa154792f6c73c280e`, LF-normalized SHA-256 `8C3C1F1369F398EE9D69C4E59ED04B27CF1F2F6C0EE257F6B8221E0DEA05291E`. This acceptance is for local frontend development and simulation only; production approvals remain pending.

## Accepted development-only simulation policies

The accepted RC.2 alignment retains one Storefront-owned simulator and authoritative calculator; approved-but-unreceived shortages; physically received exclusions; all-or-nothing refund-cap enforcement; zero-value nonexcluded returns remaining Received; provisional per-line VAT rounding (R2 = 49.31 SAR); exact permissions and explicit warehouse assignments; no implicit Super Admin bypass; actor/session/authorization/country cache isolation; condition-bound exclusions; mandatory nonmatching exclusions; protected synthetic guest access; restricted synthetic COD; bounded in-memory evidence; and synthetic integration effects only. These local policies do not resolve production P-16 VAT, shortage/zero-value, guest verification, banking, evidence-retention or assignment-authority decisions.

## Selected technical decisions

| Decision                                                          | Rationale and existing integration                                                      | Trade-off / boundary                                                                                        |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Extend `src/modules/return-requests`                              | Existing index/detail, service, query keys, filters and workspace are reusable          | Legacy request-level payloads cannot represent new line-level commands                                      |
| Preserve React, Vite, lazy routes and `DashboardShell`            | Fits the current application architecture                                               | No separate warehouse application or shell redesign                                                         |
| Reuse Axios/`$http`, `VITE_API_BASE_URL`, TanStack Query v5       | Services remain the HTTP boundary; query hooks own server state                         | Approved shared contracts are still needed before implementing commands                                     |
| Reuse React Hook Form, `FormWrapper` and Zod                      | Existing controls and transport validation avoid duplicate form infrastructure          | Feature-specific rules remain in the feature; no global form rewrite                                        |
| Extend `ReturnRequestsPage` and `ReturnRequestWorkspace`          | Retains familiar list, detail, loading and error composition                            | Rich line forms need new feature components, not another component system                                   |
| Add one Expected Returns entry in warehouse context               | Reuses warehouse identities and existing navigation patterns                            | Canonical return detail stays shared; explicit warehouse assignments are required                           |
| Extend order detail with return summaries and quantities          | US-049 can use existing detail cards and item presentation                              | Return state must remain separate from fulfillment status                                                   |
| Exact `returns.manage`, `returns.receive`, `orders.refund` checks | Existing verified-permission helper supports exact grants                               | Do not infer permissions from role names or country assignment; production server also enforces them        |
| Keep incomplete legacy records safely readable                    | Existing raw contracts lack required line data                                          | No fabricated quantities, refund capability or automatic `pending` migration                                |
| Preserve localization, RTL and native UI                          | Existing tables, filters, dialogs, controls, badges and skeletons are sufficient        | Storefront screenshots are not Dashboard design approval                                                    |
| Preserve country/session isolation                                | Existing scoped keys and `useCountryOperationMutation` protect reconciliation           | Product Phase 2 calculations are not part of Product Phase 1                                                |
| One Storefront-owned native HTTP simulation                       | Existing `scripts/storefront-mock.mjs` already serves both applications                 | Dashboard must not own a second server, independent mutable ledger or calculator                            |
| One authoritative in-memory order/return state                    | Simplest way to coordinate submissions, decisions and refunds across apps               | Browser refresh preserves server state; server restart resets it. Disk/database persistence is not selected |
| Deterministic synthetic integrations                              | Exercises failure/retry, audit, notifications and receipt events without real providers | No actual gateway, bank transfer, Odoo engine or delivery provider                                          |

## Responsibility boundary

The simulation owns immutable historical order inputs, return references, quantity reservations, state transitions, authoritative quotes and refund totals, minimal actor/warehouse checks, atomic version checks and idempotency. It produces customer-safe and staff projections from the same records.

Dashboard owns rendering, form drafts, immediate bounds/required-field checks and scoped query reconciliation. Server data must not be mirrored into a persistent client ledger. A client quote is display data; execution must be revalidated by the authority.

The current mock's dashboard order fixtures and storefront checkout order map are separate. Phase 02 must unify the relevant order source before adding return commands; merely placing new routes on the same server is insufficient.

Reuse current HTTP conventions and local-only safeguards. No new dependencies, authentication infrastructure, database, MSW, Express or JSON Server are selected. Cross-application refresh should start with ordinary queries/navigation/focus and mutation reconciliation; push infrastructure is not required by this decision.

## Financial and concurrency design constraints

- One open return per order, enforced atomically, with Requested, Approved, Partially approved and Received considered open.
- One final review and one confirmed receipt per return. Rejected, Refunded and Cancelled are closed; explicit all-excluded closure needs its own supported transition.
- One authoritative US-160 calculator for customer estimates, review estimates and final refunds. Use historical amounts/rates and exact minor-unit arithmetic with half-up rounding; never current catalogue prices.
- Financial commands need expected versions and idempotency. A gateway failure keeps Received. An uncertain gateway outcome must be reconciled before another execution.
- Retain original customer reasons when staff change fault classification. Preserve histories, rejected quantities and exclusions.
- Derive order state/labels from the ledger. Full unit refund can mean Refunded even when ineligible shipping remains unrefunded. Preserve the COD collection condition for Completed.
- Simulated roles extend existing fixture identities. Warehouse assignment is explicit and checked by the service, not inferred from a selected filter.

## Pending business and contract decisions

No entry below is approved by recording it here. Resolve with the relevant product/backend/finance owners in Phase 01; canonical requirements synchronization is complete and does not resolve these decisions. This Dashboard register supplements the Storefront register, which also tracks cross-project matters such as production guest authorization. It does not replace or independently reinterpret the canonical requirements.

| ID  | Unresolved decision                                                                                                                                        | Blocking impact                                                                |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| U01 | Warehouse assignment payload, source, revocation and original-warehouse validation                                                                         | US-075 authorization and queries                                               |
| U02 | Read access for staff/warehouse users; whether any Super Admin bypass exists                                                                               | Route/detail visibility. Required action checks remain exact permissions       |
| U03 | Collection/instruction behavior for mixed-fault returns                                                                                                    | US-051 instructions and customer communications                                |
| U04 | Historical allocation/backfill and finance handling when trustworthy line paid amounts are unavailable                                                     | US-160 quotes and refund eligibility                                           |
| U05 | Whether approved-but-missing units become returnable after one-time receipt/closure                                                                        | Reservation release and future requests                                        |
| U06 | Whether default exclusion of nonmatching units can ever be overridden                                                                                      | US-159 quantities and receipt/refund consistency                               |
| U07 | COD transfer date/reference rules and secure operational access to banking details despite masked dashboard responses                                      | COD execution workflow                                                         |
| U08 | Definitive gateway failure versus unknown result, attempt identifiers and retry reconciliation                                                             | Duplicate-refund prevention                                                    |
| U09 | Explicit Received-to-Rejected zero-refund closure contract and distinguishing closure reasons                                                              | US-159 alternative scenario                                                    |
| U10 | Proposed two-business-day SLA/calendar, 14-day auto-cancellation and engraved-items policy                                                                 | Settings, automatic transitions and validation                                 |
| U11 | Confirm Appendix D assumptions A1–A7, including window interpretation, COD bank transfer, external collection and proposed 90-day encrypted IBAN retention | Policy and backend handoff; documented source defaults are not silent approval |
| U12 | Attachment transport, access, retention, HEIC preview and receipt-evidence limit scope                                                                     | Shared evidence upload/gallery                                                 |
| U13 | Minimal order-note contract and visibility for extras/late parcels                                                                                         | US-075 alternatives; no existing write operation found                         |
| U14 | Legacy/new-contract discriminator and migration policy                                                                                                     | Safe compatibility without inventing required line data                        |
| U15 | Final wire DTOs, capabilities, errors, quote version and command paths                                                                                     | All new services; shared API contract is still pending                         |
| U16 | Acceptance of native-component Dashboard composition                                                                                                       | No approved new Dashboard Partial Returns designs were found                   |

Source assumptions and exclusions remain visible in the [audit](audit-report.md) and [canonical requirements](requirements.md). Future requirements changes must originate from Storefront and be synchronized intentionally; do not maintain a second requirements authority.

## Odoo product-phase classification

Product Phase 1 includes production Odoo return creation on each confirmed warehouse receipt: sellable units go to sellable stock, damaged units go to the damaged-returns location and nonmatching units are excluded. Product Phase 2 adds Odoo credit notes on refund. Synthetic receipt events are the temporary development simulation of Product Phase 1 integration, not a deferral of production receipt integration to Product Phase 2. Existing architecture decisions remain unchanged.

## Financial specification discrepancy (P-16)

Synchronized from **P-16** in Storefront `docs/features/partial-returns/architecture-decisions.md`. Status: **Pending Finance and Backend clarification**.

The original R2 worked example specifies a **378.00 SAR refund and 49.30 SAR VAT**. Applying US-160 per-line half-up rounding yields:

| Calculation               | Rounded VAT (SAR) |
| ------------------------- | ----------------- |
| X: 243 × 15 / 115         | 31.70             |
| Y: 135 × 15 / 115         | 17.61             |
| Sum of rounded line VAT   | **49.31**         |
| Aggregate: 378 × 15 / 115 | **49.30**         |

The discrepancy is **0.01 SAR**. The provisional simulation recommendation is to follow explicit US-160 per-line half-up rounding. This is **not** a confirmed Product Owner decision or approved specification amendment. Preserve the canonical requirements and original worked example unchanged; do not silently adjust a line to force agreement. Final R2 VAT acceptance must await clarification, not assert both values as simultaneously valid. No calculator or tests are implemented in Phase 00.
