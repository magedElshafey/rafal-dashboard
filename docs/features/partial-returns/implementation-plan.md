# Implementation plan

Latest checkpoint (2026-12-09): Phase 06 / US-159 is implemented for local simulation. The existing return-detail workspace now composes `ReturnRefundWorkspace`, `RefundFields`, `RefundQuoteSummary`/`RefundHistory` and `ProtectedBankReveal`; `OrderReturnsSection` consumes O1 in the existing order layout. Financial commands reuse the Consumer Foundation services/hooks and the Storefront-owned calculator. See the [Phase 06 acceptance matrix](implementation-status.md#phase-06--us-159-refund-management). This supersedes the earlier “Phase 06 next” checkpoint below. Phase 08 cross-application final QA requires separate authorization; Phase 09 and Product Phase 2 integrations have not started.

Status: Phase 00, Phase 01-E, Consumer Foundation and Phase 02-E shared HTTP acceptance are complete for local development. Phase 04 / US-051 staff review and Phase 05 / US-075 warehouse receipt are implemented; [implementation status](implementation-status.md) records source paths, acceptance coverage and actual verification. Phase 01-E synchronized Storefront-owned [api-contract.md](api-contract.md), **PR-API-0.1.0-rc.2**, from commit `b99bba216b2ff6cfb059aac7402f86cb0f368aff`, blob `3c91a469d9eaf28c1606caaa154792f6c73c280e`, LF-normalized SHA-256 `8C3C1F1369F398EE9D69C4E59ED04B27CF1F2F6C0EE257F6B8221E0DEA05291E`. Phase 06 / US-159 is next only when authorized. Production approvals remain pending.

## Shared execution order

| Phase | Owner / scope                          | Dependency and exit evidence                                                                                                 |
| ----- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 00    | Dashboard documentation bootstrap      | Completed: five Dashboard documents, verified canonical requirements and linked DOCX; no application changes                 |
| 01    | Shared API contract                    | Completed locally through Phase 01-E: synchronized and accepted PR-API-0.1.0-rc.2; production decisions remain tracked |
| 02    | Storefront-owned simulation and US-160 | One order/return ledger, deterministic fixtures, authoritative calculator, state/authorization/command tests                 |
| 03    | Storefront US-044                      | Eligibility, evidence, quotes, submission and quantity/window concurrency supported by the shared service                    |
| 04    | Dashboard US-051                       | Line review, final decision, instructions, quote and conflicts against the same records                                      |
| 05    | Dashboard US-075                       | Authorized Expected Returns, single receipt, evidence and synthetic Odoo events                                              |
| 06    | Dashboard US-159                       | Exclusions, authoritative refund, COD record, gateway outcomes/retry and zero closure                                        |
| 07    | Storefront US-158                      | Customer-safe status/history, cancellation, masking, labels and event deep links                                             |
| 08    | Integration and regression QA          | Cross-application reference scenario, concurrent actions, permissions and existing-module regressions                        |
| 09    | Unified backend handoff                | Approved contract, canonical rules, traceability, fixtures, unresolved decisions and verified results                        |

The API/simulation must model cancellation conflicts before Phase 04 tests even though the final US-158 customer UI arrives in Phase 07. Phase 02 must also model receipt/refund transitions so downstream UI can use one stable authority. No Dashboard simulation substitute is permitted.

## Required UI composition

### Returns list and filters

Phase 04 routes now use `NegotiatedReturnsPage` and `NegotiatedReturnsList`, retaining the existing responsive table/card primitives, filter sheet, URL state, skeleton and retry conventions. The original legacy components remain covered. Negotiated S1 uses explicit server page metadata and URL page navigation rather than inferring infinite pages from the old envelope. It shows reference, order, authorized customer context, requested units, estimate/currency, status, submission date and waiting time; status/date/order/warehouse filters and oldest-first ordering use contract-supported query fields.

### Review workspace — US-051

Extend the canonical `ReturnRequestWorkspace`: order/original warehouse, previous returns, product/variant/engraving, purchased/requested quantities, customer reasons/notes and enlargeable evidence. Approved quantity starts at requested; rejected quantity is derived. Require a rejection reason for rejected units (custom text up to 250 characters), instructions whenever anything is approved (up to 500), and preserve editable fault classification separately from the original reason.

Display an authoritative live estimate. A confirmation dialog summarizes quantities and amount. Save one final decision, then reconcile canonical detail/history and relevant order/list caches. Enforce `returns.manage`, fresh state and server conflict handling. Unknown/incomplete legacy records remain readable without the new action.

### Expected Returns and receipt — US-075

Implemented at `/dashboard/warehouses/:id/expected-returns`, linked from warehouse actions and assigned Returns context. S1 expected view lists return/order references, approved units, warehouse, approval time and waiting days; URL search/filters and pagination remain server-owned. Exact `returns.receive` and verified assignment guard reads; `can_receive` also guards receipt commands.

Reuse canonical detail for the receipt form. Per approved line collect nonnegative integer sellable/damaged/nonmatching quantities whose total cannot exceed approval; derive missing quantity. Require evidence and notes for damaged/nonmatching items (four photos and 500-character notes per the source; confirm limit scope). At least one unit must be received. Confirm the received/missing summary once, then show immutable receipt data. Extras/late parcels use a separately approved minimal order-note operation, not normal receipt.

### Refund breakdown and execution — US-159

On Received returns show condition counts, exclusions/reasons, refundable units, line amounts/VAT, eligible fees, total/currency and masked method details. Nonmatching units default to excluded; missing units cannot be refunded. All authorized viewers can inspect the breakdown; only exact `orders.refund` permits execution.

Online execution supports deterministic success/failure/retry without duplicate refunds. COD records transfer reference/date and performs no bank transaction. Failure leaves Received with staff-only failure details and an alert event. All-excluded returns have an explicit confirmed zero-refund closure preserving public reasons. A financial-cap violation blocks execution. Revalidate the quote/version at confirmation.

### Order summaries — US-049 / US-158 integration

Add one section to `OrderDetailsLayout` with return reference/status/units/refund and canonical detail link, plus item returned quantities and the derived order return label. Preserve existing party, money, payment, gift and status-history sections. Return processing does not overwrite fulfillment history or expose gateway diagnostics to customers.

## Existing Dashboard files to modify

All paths below are relative to `src/`; inspect current source again before implementation.

| Existing paths                                                                                                                                                        | Planned change                                                                     | Phase / acceptance coverage          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------ |
| `modules/return-requests/schemas/return-request.schema.ts`, `types/return-request.types.ts`, `utils/return-request-normalizers.ts`                                    | Approved line-level contract/capability parsing with safe legacy reads             | 04–06; all staff stories             |
| `modules/return-requests/api/return-requests.service.ts`                                                                                                              | Shared-contract reads/commands through `$http`; no component HTTP                  | 04–06; US-051/075/159                |
| `modules/return-requests/queries/return-requests.keys.ts`, `hooks/useReturnRequests.ts`                                                                               | Full query inputs, scoped reconciliation, extend reads without monolithic new hook | 04–06; conflicts and isolation       |
| `modules/return-requests/utils/return-request-filters.ts`, `components/ReturnRequestFilters.tsx`, `components/ReturnRequestsList.tsx`, `pages/ReturnRequestsPage.tsx` | Required columns, filters and default order                                        | 04; US-051 main flow                 |
| `modules/return-requests/components/ReturnRequestWorkspace.tsx`, `ReturnRequestDecisionPanel.tsx`, `ReturnRequestDecisionActions.tsx` in the same directory           | Line review composition and confirmations; retain appropriate legacy presentation  | 04; US-051 AC01–07                   |
| `modules/return-requests/components/ReturnRequestAudit.tsx`, `ReturnRequestStatusBadge.tsx`, `utils/return-request-presentation.ts`, `utils/return-request-errors.ts` | Full history/status/error handling without fabricated facts                        | 04–06; staff AC/alternatives         |
| `modules/orders/schemas/order.schema.ts`, `types/order.types.ts`, `utils/order-normalizers.ts`                                                                        | Historical/aggregate return DTOs supplied by authority                             | 04–06; US-049 and shared ledger      |
| `modules/orders/components/OrderDetailsLayout.tsx`, `OrderItems.tsx`, `OrderDetailsHeader.tsx`, `utils/order-presentation.ts`                                         | Return summary, returned counts and separate labels                                | 04–06; US-158 AC01/02/05 integration |
| `routes/routes.ts`, `routes/privateRoutes/index.tsx`, warehouse contextual navigation                                                                                 | One Expected Returns route/entry; canonical detail remains shared                  | 05; US-075                           |
| `modules/auth/service/profile.service.ts`, relevant auth types/state                                                                                                  | Verified warehouse claims only after explicit contract approval                    | 01/05; authorization dependency      |
| Relevant Returns/Orders/Warehouses `locale/ar.json` and `locale/en.json`                                                                                              | All visible/accessibility text and RTL                                             | 04–06                                |
| Existing Returns/Orders/Warehouses tests                                                                                                                              | Legacy compatibility, workflow and direct shared regressions                       | Each code phase, then 08             |

Do not refactor shared infrastructure merely to implement a feature. Preserve `modules/countries/country-operation.ts` behavior; change it only if a demonstrated, directly tested requirement demands it.

## Proposed new Dashboard files

These names are proposals, not implemented files. Keep domain components/hooks in the existing module.

| Proposed path                                                                                                                                     | Purpose                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `src/modules/return-requests/pages/ExpectedReturnsPage.tsx`                                                                                       | Warehouse-context listing                      |
| `src/modules/return-requests/components/ReturnReviewForm.tsx`                                                                                     | US-051 line form                               |
| `src/modules/return-requests/components/ReturnReceiptForm.tsx`                                                                                    | US-075 condition/evidence form                 |
| `src/modules/return-requests/components/ReturnRefundPanel.tsx`                                                                                    | US-159 breakdown and execution                 |
| `src/modules/return-requests/components/ReturnEvidenceGallery.tsx`                                                                                | Existing-dialog evidence enlargement           |
| `src/modules/return-requests/hooks/useExpectedReturns.ts`, `useReviewReturn.ts`, `useReceiveReturn.ts`, `useReturnQuote.ts`, `useRefundReturn.ts` | Focused query/command lifecycles               |
| `src/modules/return-requests/schemas/return-workflow.schema.ts`                                                                                   | Feature form validation against approved rules |
| `src/modules/orders/components/OrderReturnsSection.tsx`                                                                                           | Return summary composition                     |
| Focused tests beside these files or in existing module `__tests__/`                                                                               | Behavior/contract coverage                     |

Phase 05 uses the accepted RC.2 S9 append-only parcel-note operation and existing S2 read projection for US-075 alternatives. This does not resolve production U13 or create a general notes system.

## Reusable primitives

Reuse `DashboardPageHeader`, `ReturnRequestDetailsSection`, `OrderDetailsSection`, `ResponsiveDataLayout`, `TableProvider`, `FiltersWrapper`, `QueryProvider`, `FormWrapper`, existing form controls, native `Dialog`, `ImageUploader`/`FormImageUploader`, `QueryStateBoundary`, `QueryStateNotice`, `EmptyState`, badges and skeletons. Reuse `orderMoneyLabel` for display and date helpers for presentation; neither should own authoritative financial or window calculations. Use Sonner for immediate staff feedback, not as a substitute for recorded notification events.

## Acceptance and regression gates

- Phase 04: US-051 AC01–07 and both alternatives; line bounds, reasons/instructions, immutable customer reason, permissions and cancellation/reviewer races.
- Phase 05: US-075 AC01–05 and both alternatives; warehouse isolation, condition totals, evidence, one receipt, missing quantities and Odoo event payload.
- Phase 06: US-159 AC01–07 and both alternatives; view-only permissions, exclusions, cap, masked payment, COD recording, gateway retry/idempotency and zero closure. AC08–09 remain Product Phase 2.
- Phase 02/08: US-160 AC01–06 and both alternatives; exact historical calculation, rounding, allocation and cap. AC07 remains Product Phase 2.
- Phase 03/07/08: US-044 AC01–09 and US-158 AC01–06 with all alternatives, verified across the same shared state rather than independent fixtures.
- Reference scenario: RF-10517 R1 = 162, R2 = 378, R3 = 135 SAR; products total 675, shipping 25 not refunded because R1 was not Rafal fault. R1 VAT is 21.13. **R2 VAT is unresolved under [P-16](architecture-decisions.md#financial-specification-discrepancy-p-16):** original example 49.30 versus rounded per-line total 49.31 SAR (31.70 + 17.61). Finance/Backend must clarify the final acceptance expectation. Per-line half-up rounding is only a provisional simulation recommendation; do not assert both values as valid or silently amend the source. Phase 00 implements neither a calculator nor tests.
- Rounding/allocation: 100/3 yields 33.33 then 66.67; fixed 10 coupon across three 100 lines allocates 3.34/3.33/3.33.
- Regression: legacy reads, query cancellation, pagination/filter URLs, refresh/error states, session/country changes during mutations, permissions revoked mid-flow, keyboard/focus, RTL and responsive loading geometry.

Run changed-file formatting/lint, focused Vitest/RTL, TypeScript and production build during implementation as appropriate to the approved validation gate. Phase 08 includes cross-application browser/manual verification; record what actually ran. Phase 00 checks documentation formatting, references and change scope only; no test/build pass is implied.

## Dependencies and missing inputs

Canonical Storefront [requirements.md](requirements.md), PR-REQ-0.1.0, and the accepted local RC.2 API contract are synchronized and hash-verified. Future updates must originate from Storefront. Consumer implementation follows the accepted local policies; production decisions remain with their recorded owners, including P-16 VAT. Phase 02 Storefront changes remain outside Dashboard ownership. Next verify the consumer against the shared simulator before authorizing new UI workflows; do not implement a second mock.

Production Odoo return creation on confirmed receipt is **Product Phase 1**, with sellable stock/damaged-returns routing and nonmatching exclusion. Engineering Phase 02/05 uses synthetic events to represent it. Production Odoo credit notes on refund are **Product Phase 2**. The simulator boundary does not postpone the production receipt requirement.
