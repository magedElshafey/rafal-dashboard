# Partial Returns — Dashboard Engineering Audit

Audit date: 2026-12-08. Evidence checkpoint: local `dev`, `a8b7fad` (`feat(dashboard): complete country content, SEO and publication workflows`). This records the previous read-only audit, with its findings and limitations retained. The original audit made no file changes and did not fetch the remote, mutate APIs, run tests/builds or verify a running service.

Phase 00 now persists this report as documentation. The simulation option recommended by the audit has subsequently been selected by the user; see [architecture decisions](architecture-decisions.md). Proposed API shapes and business questions have **not** thereby been approved.

Phase 00 closure annotation: Storefront-owned [canonical requirements](requirements.md), **PR-REQ-0.1.0**, is now synchronized byte-for-byte; [hash/ownership record](README.md#canonical-synchronization-and-ownership). Original audit observations and verification limitations below remain historical. Subsequent clarification [P-16](architecture-decisions.md#financial-specification-discrepancy-p-16) flags the original R2 VAT example without rewriting it or approving a new acceptance value.

## 1. Executive summary

Partial Returns requires a new line-level workflow within the existing Returns module. Its request-level approval/rejection implementation is reusable infrastructure, not an implementation of v0.1 US-051, US-075 or US-159. Orders exposes useful historical context but lacks a return/refund ledger. Warehouse management and inventory exist; Expected Returns and receipt do not. Verified permission infrastructure exists, but Returns actions do not check the three required exact permissions.

The Storefront-owned mock already serves both apps, but dashboard order fixtures and storefront checkout orders are separate. The original recommendation was one authoritative shared order/return ledger and calculator in that server, with thin frontend adapters. No newer Dashboard partial-return designs were found in inspected references; the supplied images are storefront interactions.

## 2. Existing architecture map

| Area          | Observed architecture                                                             | Implication                                      |
| ------------- | --------------------------------------------------------------------------------- | ------------------------------------------------ |
| Runtime       | React ^19.2.3, Vite 6.4.3, TypeScript ~5.7.2, declared in `package.json`          | No tooling replacement                           |
| Features      | `src/modules/<domain>` owns pages/components/services/hooks/schemas/types/locales | Keep return domain inside its module             |
| Routing       | Lazy routes, `RequireAuth`, `DashboardShell`, `DashboardCountryBoundary`          | Extend existing shell/routes                     |
| HTTP          | Services → `$http` → Axios with headers/interceptors                              | No component HTTP                                |
| State         | TanStack Query v5; Zustand auth; URL filters and local form drafts                | No second client-side server ledger              |
| Forms         | React Hook Form/FormWrapper, feature validation, Zod transport parsing            | Reuse existing controls/validation boundaries    |
| UI            | Native tables/cards/dialogs/drawers/badges/skeletons                              | No separate design system                        |
| Localization  | i18next, Arabic default, English resources, RTL                                   | Preserve localized and accessible interactions   |
| Tests         | Vitest 3.2.6, jsdom, React Testing Library                                        | Extend focused suites                            |
| Dev transport | `VITE_API_BASE_URL`; no Vite proxy configured                                     | Existing base-URL mechanism supports shared mock |

Evidence: [architecture](../../FRONTEND_ARCHITECTURE.md), [package](../../../package.json), [routes](../../../src/routes/privateRoutes/index.tsx), [Axios](../../../src/config/axios.ts), [Vite](../../../vite.config.ts).

## 3. Relevant files and components

Line references below are audit-time locators; paths are the durable references.

| Evidence                                                                                                | Finding                                                             |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| [Return schema](../../../src/modules/return-requests/schemas/return-request.schema.ts), line 25         | Request-level fields only                                           |
| [Return service](../../../src/modules/return-requests/api/return-requests.service.ts), line 30          | List/show/approve/reject                                            |
| [Return hooks](../../../src/modules/return-requests/hooks/useReturnRequests.ts), line 15                | Scoped queries and decision reconciliation                          |
| [Returns page](../../../src/modules/return-requests/pages/ReturnRequestsPage.tsx)                       | Filters, pagination and query states                                |
| [Return workspace](../../../src/modules/return-requests/components/ReturnRequestWorkspace.tsx), line 25 | Detail composition to extend                                        |
| [Decision actions](../../../src/modules/return-requests/components/ReturnRequestDecisionActions.tsx)    | Dialogs, duplicate-click lock, cache freshness                      |
| [Return audit](../../../src/modules/return-requests/components/ReturnRequestAudit.tsx), line 12         | Submitted/decision presentation, not full history ledger            |
| [Order types](../../../src/modules/orders/types/order.types.ts), line 27                                | Item, money, payment and transition models                          |
| [Order layout](../../../src/modules/orders/components/OrderDetailsLayout.tsx), line 17                  | US-049 return-section insertion point                               |
| [Orders service](../../../src/modules/orders/api/orders.service.ts), line 20                            | No refund or notes command                                          |
| [Warehouse inventory](../../../src/modules/warehouses/pages/WarehouseInventoryPage.tsx)                 | Warehouse-context page pattern                                      |
| [Warehouse service](../../../src/modules/warehouses/api/warehouses.service.ts), line 75                 | Administration, not receipt                                         |
| [Inventory service](../../../src/modules/inventory/api/inventory.service.ts), line 75                   | Warehouse-scoped reads and identity check                           |
| [Staff authorization](../../../src/modules/auth/utils/staff-authorization.ts)                           | Verified exact-permission helper plus separate role-override helper |
| [Profile](../../../src/modules/auth/service/profile.service.ts)                                         | No warehouse assignments                                            |
| [Country operations](../../../src/modules/countries/country-operation.ts)                               | Session/country mutation isolation                                  |

Documentation drift: [older Returns integration notes](../../frontend/RETURN_REQUESTS_BACKEND_INTEGRATION_NOTES.md) say there are no filters/navigation. Current source implements order/date/sort filters and infinite pagination. Source is primary.

## 4. Existing Orders and Returns data flow

Reads: route → page → TanStack query → service → `$http` → envelope/schema validation → normalization → list/workspace. Returns isolates malformed rows and uses available pagination metadata. Only legacy `pending` exposes actions.

Approve sends a single note, replaces exact detail from its canonical response, invalidates return lists and marks related Orders stale without immediate fetch. Reject requires a note, ignores undocumented response entity data and refetches return detail/list. Both suppress automatic mutation retry. Local submission locks/freshness checks are not server concurrency control.

Orders uses the same pattern. Historical item prices, personalization, discounts, VAT, payment, warehouse, history and allowed transitions are available; authoritative paid-allocation/reservation/refund records are not. Existing `returned` order presentation must not become the new return lifecycle.

Required lifecycle: Requested → Approved/Partially approved → Received → Refunded, with rejection/cancellation branches and explicit all-excluded closure. Gateway failure remains Received. Return state stays separate from fulfillment status.

## 5. Admin and warehouse permissions

Authentication and verified permission claims exist. Current Returns actions do not enforce `returns.manage`; receipt and refund do not exist. New actions require exact `returns.manage`, `returns.receive`, `orders.refund`. Refund breakdown remains viewable without execution permission according to the story.

`hasStaffPermission` supports exact grants. `canAccessStaffAction` separately permits a verified Super Admin override; do not silently use that override for these requirements. Profile country access is insufficient for warehouse receipt; an explicit assignment contract and server checks are missing. URL filters/warehouse directory membership cannot grant access. Frontend checks improve UX, not production authorization.

## 6. Coverage and rule traceability

Implemented foundations: Returns index/detail, responsive states, date/order/sort filters, request-level decisions, scoped query handling. Partial: audit presentation, Orders historical context. Missing: new line contract, status/warehouse filters, oldest-first guarantee, reservations, evidence/review, Expected Returns, receipt, exclusions/quotes/refunds, exact action permissions, warehouse claims, order return labels and shared simulation events. Legacy note-only decisions are incompatible with the new final line decision.

The source-evidence appendix below retains BR-01 through BR-17 and all six stories' AC/alternative identifiers. It is historical evidence, not an independently maintained interpretation or substitute for the synchronized [canonical requirements](requirements.md).

## 7. User-story / acceptance gap matrix

| Story and AC   | Required behavior                                                      | Audit coverage                                              |
| -------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------- |
| US-044 AC01    | Riyadh seven-day window                                                | Missing shared eligibility; storefront UI                   |
| US-044 AC02–04 | 162 estimate, remaining X3, select all returnable                      | Missing quantity ledger/calculator                          |
| US-044 AC05–06 | Engraved reasons and evidence                                          | Missing shared validation; display dependency for Dashboard |
| US-044 AC07–09 | One open return, IBAN validation, reference/Requested/processing label | Missing shared submission contract                          |
| US-158 AC01–02 | Refunded summary, counts, partial decision/instructions                | Missing public projection and Dashboard order integration   |
| US-158 AC03–04 | Cancel Requested only and release units                                | Missing shared cancellation                                 |
| US-158 AC05–06 | Full label and notification deep links                                 | Missing derived state/events                                |
| US-051 AC01–02 | Partial/all-zero final decisions                                       | Legacy note-only action insufficient                        |
| US-051 AC03–05 | Required rejection/instructions, fault default                         | Missing line form/model                                     |
| US-051 AC06–07 | 135 quote, cancellation conflict                                       | Calculator/server versions missing; local freshness only    |
| US-075 AC01–02 | Condition receipt and missing-unit limits                              | Missing workflow                                            |
| US-075 AC03–05 | Damaged/nonmatching Odoo treatment and quantity bounds                 | Missing receipt validation/event                            |
| US-159 AC01–04 | 162/378, eligible full-fault fees, no COD fee                          | Missing calculator/execution                                |
| US-159 AC05–07 | Exclusions, failed refund/retry, paid cap                              | Missing transaction/attempt model                           |
| US-159 AC08–09 | Loyalty and affiliate adjustment                                       | Product Phase 2                                             |
| US-160 AC01–04 | Amount/VAT, residual rounding, coupon allocation                       | Missing shared calculator                                   |
| US-160 AC05–06 | Historical all-fault fee eligibility                                   | Missing cross-return ledger                                 |
| US-160 AC07    | AED/original 5% VAT                                                    | Product Phase 2                                             |

All alternatives remain required in their owning phase: window/quantity races, upload retry, exhausted units, cancel/review race, guest projection, reviewer conflict, fault override without reason mutation, exceptional parcels, permission denial, zero closure and historical backfill/invalid quote quantities.

## 8. Reusable components

Use existing page headers/section cards, `ResponsiveDataLayout`, `TableProvider`, `FiltersWrapper`, `QueryProvider`, `FormWrapper` and native form controls. Existing Dialog supports confirmations/evidence enlargement. `ImageUploader`/`FormImageUploader` supports count/size/type limits but is not shared upload storage; HEIC preview must be verified. No dedicated evidence-enlargement gallery was identified.

Reuse QueryStateBoundary/Notice, EmptyState, skeletons, badges/timeline styling, Sonner, `orderMoneyLabel` and date helpers. Display formatters do not calculate refunds or decide return eligibility.

## 9. Proposed Dashboard screen structure

Extend Returns index with reference, units, estimate/currency, waiting time and status/date/warehouse filters. Extend canonical detail with order/original warehouse, previous returns, line evidence, review, receipt, refund and full history sections. Show authorized actions by state and permission; retain native composition and confirmation dialogs.

Add one Expected Returns page in warehouse context, opening canonical detail for receipt. Add one Orders returns section plus returned quantities/label. US-075 extras/late parcels require a minimal order-note operation; none was found. No separate warehouse app, general notes system or dashboard redesign was proposed.

## 10. API gaps

Existing list/show routes and envelopes are reusable, but current entity has no lines/history/receipt/refund data. Note-only approve/reject cannot express new review or zero closure. Orders status PATCH is not a refund command. Warehouse CRUD/inventory is not receipt authorization.

Proposed operations: enriched detail/list, final review, Expected Returns query, receipt, stage-specific quote, idempotent refund, zero closure, attachment references, minimal notes, customer submission/cancellation/projection. Proposed command suffixes were examples, not approved API. Preserve legacy safe reads and require an explicit capability/version discriminator. See [API evidence](references/api-reference.md).

## 11. Shared simulation options and trade-offs

Source inspected: sibling Storefront `scripts/storefront-mock.mjs` and `scripts/mock-checkout.mjs`. Native Node HTTP server defaults to 3111, binds loopback, restricts local CORS and rejects production execution. Dashboard fixtures and checkout orders currently use separate stores; no shared return ledger exists.

| Original option                               | Benefit                                        | Cost / limitation                                         |
| --------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------- |
| Extend existing server with one memory ledger | Smallest change, no dependencies, shared state | Server restart resets state                               |
| Same server plus persisted snapshot           | Restart durability                             | Atomic writes/schema/reset/sensitive-data complexity      |
| Separate service/database                     | More durability options                        | Unnecessary temporary infrastructure                      |
| Separate browser/per-app stores               | Easy in isolation                              | Cannot enforce cross-app quantities/lifecycle; unsuitable |

## 12. Original recommendation and subsequent selection

The audit recommended, but did not select, the existing server with one in-memory authoritative ledger, calculator and deterministic fixtures. Phase 00 subsequently selected this direction. Simulation owns quantities/lifecycle/versions/idempotency, safe projections and synthetic gateway/notification/audit/Odoo behavior; apps own presentation/drafts/query management. No real provider, new auth system or independent Dashboard calculator.

Ordinary HTTP queries, focus/navigation refresh and targeted invalidation are sufficient initially. No WebSocket infrastructure was recommended. Production backend replacement should preserve the approved contract, which remains pending.

## 13. File-level plan

Existing Returns schema/types/normalizers/services/keys/hooks/list/filter/workspace/decision/audit/locale/tests need extension. Orders schema/types/normalizers/layout/items/labels need return summaries. Routes and contextual warehouse navigation need one Expected Returns entry. Auth claims need a contract-approved warehouse extension.

Proposed new feature files: ExpectedReturnsPage, ReturnReviewForm, ReturnReceiptForm, ReturnRefundPanel, ReturnEvidenceGallery, focused command/quote hooks and tests; Orders OrderReturnsSection. Minimal notes remain conditional. Storefront changes belong in its existing scripts with one domain/calculator/fixture implementation. Exact planned paths and the now-selected sequence are in [implementation plan](implementation-plan.md).

## 14. Dependency order

Original audit order: approve rules/contracts → warehouse/legacy compatibility → historical snapshot/quantity ledger/calculator → atomic simulation → shared storefront submission → review → receipt → refund → summaries/events → integration regressions → handoff. The Phase 00 brief supersedes this with explicit shared Phases 00–09; the linked plan records that sequence, including US-158 at Phase 07.

## 15. Testing and regression strategy

Preserve existing parser, null/unknown-value, malformed-row, pagination/filter, route-ID, query cancellation, dialog, duplicate-click and cache tests. Add calculator/ledger tests; all staff AC/alternatives; exact permission/warehouse checks; cancellation/reviewer races; receipt/refund idempotency; cap and zero closure; stale session/country reconciliation; evidence limits, RTL, keyboard/focus and loading states.

Cross-app verification must create a return in Storefront, review/receive/refund it in Dashboard, then verify the customer card and next request's quantities. Include deterministic gateway failure/retry. Future implementation checks: scoped formatting/lint, focused Vitest/RTL, TypeScript/build and explicit integration/manual QA. None were executed during the read-only audit.

## 16. Security, concurrency and financial risks

Enforce atomic one-open-return, version checks, single receipt and idempotent refunds. Uncertain gateway outcomes need reconciliation, not blind retry. Use immutable historical financial inputs, exact rounding and an order fee-refund ledger. Never sum overlapping approved/received/refunded counters as disjoint reservations.

Server-verify original warehouse/actor scope; preserve session/country cache isolation. Mask payment data, authorize evidence, avoid logging sensitive data and use synthetic banking fixtures. Production authorization, encryption/retention and payment correctness remain backend responsibilities. Simulated events do not establish real integration readiness.

## 17. Unresolved requirements and source boundaries

Unresolved: warehouse assignment/read permissions, mixed-fault instructions, historical allocation/backfill, missing-unit release, override of nonmatching exclusions, zero-closure contract, COD transfer/banking operation, ambiguous gateway outcomes, attachments/HEIC, exception notes, legacy migration, proposed SLA/calendar/auto-cancel/engraving policy and retention. See the [decision register](architecture-decisions.md).

Source Appendix D assumptions A1–A7 cover engraved restrictions, window interpretation, 14-day auto-cancellation, COD bank transfer, external collection, encrypted/masked IBAN with proposed 90-day deletion, and historical backfill. Recording them is not approval. Appendix C also requires COD collection before Completed. Full refunded units can yield Refunded despite unrefunded ineligible fees.

Product Phase 1 includes partial returns and production Odoo return creation on confirmed receipt: sellable units to stock, damaged units to the damaged-returns location, nonmatching units excluded. The temporary simulator represents this with synthetic events; production receipt integration is not deferred. Product Phase 2 includes Odoo credit notes on refund, loyalty/affiliate adjustments and multi-country refunds. Excluded O1–O4: staff-created requests, exchanges, partial pre-shipment cancellation and carrier/waybill booking. Store-credit wallets are also excluded.

Appendix A impact: US-032 order labels; US-043/050 whole-order cancellation unchanged; US-045 account-delete blocker for any open return; US-049 order summaries; US-060 seven notification templates; US-079 multiple partial refunds, one per return; US-096 public policy; US-100/loyalty/affiliate Phase 2; US-084 credit notes Phase 2; US-136 one Odoo event per receipt; US-140 Odoo quantity changes Phase 2.

Appendix B proposes historical ORDER_ITEM paid amount/discount/refunded quantities, expanded RETURN_REQUEST, per-line RETURN_ITEM decisions/receipt/refund fields, RETURN_STATUS_HISTORY and separate order/return statuses. These are domain requirements, not approved wire DTOs or a production migration.

## 18. Documentation locations and limitations

The original audit suggested a new `docs/partial-returns/` area. Phase 00 supersedes that suggestion by reusing **`docs/features/partial-returns/`**. No duplicate hierarchy is created. Canonical Storefront [requirements](requirements.md) are synchronized as PR-REQ-0.1.0; no independent requirements interpretation is created. The approved shared API contract remains pending. Future requirements updates originate from Storefront and are intentionally synchronized.

The DOCX was read completely, including decisions, rules, six stories, ACs, alternatives, worked examples and appendices. Screenshots were inspected as customer references. Findings are source-based, not a browser/design review or proof of current backend behavior. No tests/builds/API mutations were run in the audit. No application implementation begins through this documentation.

## Worked-example evidence

Historical source example, preserved unchanged below. **P-16 remains unresolved:** R2's stated 49.30 SAR VAT differs from the US-160 rounded line sum of 49.31 SAR. See the [Finance/Backend clarification](architecture-decisions.md#financial-specification-discrepancy-p-16); these are not simultaneously valid final acceptance expectations.

RF-10517: X has five units at 90, discount 45, paid line 405 (81/unit). Y has two units at 130 plus 20 engraving each, discount 30, paid line 270 (135/unit). Shipping is 25; total paid is 700 SAR, original VAT 15% (91.30 total VAT).

| Return | Review / receipt                                                                                         | Refund                                                         |
| ------ | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| R1     | X2 not needed; approve and receive sellable                                                              | 162 SAR, VAT 21.13; no shipping                                |
| R2     | Request remaining X3 and Y2; approve X3/Y1, reject Y1 for unclear photos; receive X3 sellable/Y1 damaged | 243 + 135 = 378 SAR, VAT 49.30; no shipping                    |
| R3     | Remaining Y1, Rafal fault                                                                                | 135 SAR; still no shipping because R1 refunded non-fault units |

Product refunds total 675; shipping remains 25. All units refunded means the order becomes Refunded despite those ineligible fees. A 100 SAR three-unit line returns 33.33 then residual 66.67. A fixed 10 coupon on three eligible 100 lines allocates 3.34/3.33/3.33, remainder to the first highest-priced line. A full-fault 150 necklace plus 25 shipping refunds 175; COD fee 10 never refunds. Proposed review SLA is two business days and approved/unreceived auto-cancel is 14 days. The seven-day example allows submission on 8 December at 23:00 after delivery on 1 December, not on 9 December (Asia/Riyadh).

## Source evidence appendix — v0.1 rules, ACs and alternatives

The following historical excerpts preserve source identifiers and wording for audit traceability. They are not an independently maintained requirements specification. The synchronized [canonical requirements](requirements.md) preserve the complete original DOCX; source proposals remain proposals. Editorial wrappers identify the owning story because AC/AS identifiers repeat across stories.

### BR-01 — What can be returned

A customer can return all or part of a delivered order: any product line, and any number of its units from 1 to the line's returnable quantity. Returning the whole order is the same request with every unit selected ("‎تحديد كل المنتجات‎"). A return is always refunded; there are no exchanges.

### BR-02 — Returnable quantity

For each line: returnable quantity = delivered units − units in the open return − units approved, received or refunded in earlier returns. Units rejected at review, or in a cancelled return, become returnable again while the window is open. Units received and excluded at refund (BR-08) don't. A line with a returnable quantity of 0 is shown but can't be selected.

### BR-03 — Return window

A return can be submitted until 23:59 (Asia/Riyadh) on the 7th day after the date the order became Delivered (store setting). The window limits submission only: a return submitted in time is reviewed, received and refunded even after the window ends.

### BR-04 — One open return at a time (D-03)

A return is open from submission until it is Refunded, Rejected or Cancelled. While a return is open, the customer can't start another one on the same order. After it closes, a new return can cover the remaining returnable units if the window is still open. There is no other limit on the number of returns per order.

### BR-05 — Reasons and photos

The customer gives one reason per line. Rafal-fault reasons: "‎المنتج تالف أو معيب‎", "‎المنتج مختلف عن الوصف‎", "‎خطأ في النقش‎". Other reasons: "‎لم يعد مطلوباً‎" and "‎سبب آخر‎" (with a note). A Rafal-fault reason needs at least one photo, up to 4 per line.

### BR-06 — Engraved items [Proposed]

Units with engraving or other personalisation can be returned only for a Rafal-fault reason. Such a line offers only those three reasons and shows "‎المنتجات المنقوشة تُسترجع فقط في حال وجود عيب أو خطأ في النقش‎". This is the proposal in Phase 1 US-044 AS-01; the Returns & Refunds page (US-096) must say the same.

### BR-07 — Item-by-item review (D-04)

Staff with returns.manage decide each line: approved units from 0 to the requested units, with a reason for any rejected part, which the customer sees. For each approved line, staff confirm whether the fault is Rafal's ("‎الخطأ من رافال‎"), prefilled from the customer's reason. Result: every requested unit approved → Approved; some → Partially approved; none → Rejected, and the return closes.

### BR-08 — Receipt and refundable units

The warehouse records, for each approved line, the units received, split into "‎صالح لإعادة البيع‎", "‎تالف‎" and "‎غير مطابق‎" (not the item sold, or not in the condition the customer described). Units not received aren't refunded. At refund, staff with orders.refund can exclude received units with a reason (for example, used or damaged by the customer); "‎غير مطابق‎" units are excluded by default. Refundable units = received units − excluded units.

### BR-09 — Refund for returned units

Every order line stores its paid amount L at placement: (unit price + engraving fee per unit) × quantity − the share of the order discount (coupon or affiliate code) allocated to the line (US-160). The refund for k of the line's n units = L × k ÷ n, rounded half up to the halala. When a return covers the line's last unrefunded units, its refund = L − the amount already refunded on that line, so the refunds of a line always add up to L exactly. Amounts include VAT at the rate stored on the order.

### BR-10 — Order fees (D-02)

Shipping and gift wrapping are refunded only with the return that makes every unit of the order refunded, and only if every refunded unit of the order was confirmed as Rafal's fault (BR-07). The cash-on-delivery fee is never refunded. Return shipping isn't charged in Rafal: for Rafal-fault lines, Rafal arranges the collection at its own cost; for other reasons, the customer sends the items at their own cost, as the return instructions explain.

### BR-11 — Refund method

Online payments (mada, Visa / Mastercard, Apple Pay) are refunded to the original method through the gateway, one partial refund per return (US-079). Cash-on-delivery orders are refunded by bank transfer to the IBAN the customer enters in the return request; staff make the transfer outside Rafal and record its reference. Refunds are always in the order's currency. Phase 2: the part paid with loyalty points comes back as points (loyalty BR-09).

### BR-12 — Refund timing and cap

A refund is issued only after the return is received (US-075), by a user with orders.refund, once per return. The total refunded on an order can never exceed the amount paid for it.

### BR-13 — Return and order statuses

Each return has its own status (section 3.3). Returns no longer change the order's status: the order stays Delivered while returns run, becomes Completed when the window has ended and no return is open, and becomes Refunded when every unit has been refunded (Appendix C). The order shows a return label: "‎إرجاع قيد المعالجة‎" while a return is open; otherwise "‎مرتجع بالكامل‎" when every unit is refunded, or "‎مرتجع جزئياً‎" when some are.

### BR-14 — Cancelling a return

The customer can cancel a return while it is "‎بانتظار المراجعة‎". Rafal cancels an approved return automatically when its receipt hasn't been confirmed within 14 days of approval [Proposed], and tells the customer. Either way, the units become returnable again while the window is open.

### BR-15 — Loyalty and affiliate (Phase 2)

Each refund triggers the loyalty adjustment (loyalty BR-09: the points portion comes back as points, and earned points are recalculated on what was kept) and the affiliate commission recalculation (affiliate BR-09). Points and commission of an order stay pending while any of its returns is open (loyalty BR-06, affiliate BR-08).

### BR-16 — Odoo

Each confirmed receipt creates one Odoo return for the received sellable and damaged units: sellable to stock, damaged to the damaged-returns location (US-136, OD-13). "‎غير مطابق‎" units aren't sent to Odoo. From Phase 2, each refund creates one credit note for the refunded lines, amounts and any refunded fees (US-084).

### BR-17 — Notifications

The customer gets SMS, push and email at each return step: submitted, approved, partially approved, rejected, received, refunded and cancelled. The order manager is notified of new returns and of returns ready for refund; the warehouse sees approved returns in "‎المرتجعات المتوقعة‎".

### US-044 — Request a return for all or part of an order

- AC-01: Given the worked-example order delivered on 1 Dec 2026, when the customer opens it on 8 Dec 2026 at 23:00, then "‎طلب إرجاع‎" is shown; on 9 Dec 2026 it is hidden and "‎انتهت مدة الإرجاع لهذا الطلب‎" is shown.

- AC-02: Given no earlier return, when the customer selects product X and sets the quantity to 2, then step 3 shows an estimated refund of 162.00 SAR.

- AC-03: Given R1 refunded 2 units of X, when the customer starts a new return, then X shows "‎متاح للإرجاع: ٣‎" and the stepper stops at 3.

- AC-04: Given the customer taps "‎تحديد كل المنتجات‎", when step 1 updates, then every line with a returnable quantity is selected at its full returnable quantity.

- AC-05: Given an engraved line, when its reason list opens, then only the three Rafal-fault reasons are offered.

- AC-06: Given the reason "‎خطأ في النقش‎" and no photo, when the customer taps "‎متابعة‎", then the step is blocked with "‎يرجى إرفاق صورة واحدة على الأقل‎".

- AC-07: Given a return of the order is open, when order details open, then "‎طلب إرجاع‎" isn't shown and no new return can be started.

- AC-08: Given a cash-on-delivery order, when the customer enters an IBAN with a wrong checksum, then sending is blocked with "‎رقم الآيبان غير صحيح‎".

- AC-09: Given a valid request, when it is sent, then the return gets the reference RF-10517-R1 and the status Requested, and the order shows "‎إرجاع قيد المعالجة‎".

- AS-01 – Window ends while the customer is filling the request: On sending: "‎انتهت مدة الإرجاع لهذا الطلب‎"; nothing is created.

- AS-02 – Returnable quantity changed meanwhile (e.g. on another device): On sending, the system checks again and asks the customer to adjust: "‎تغيّرت الكميات المتاحة للإرجاع، يرجى المراجعة‎".

- AS-03 – Photo upload fails: The photo shows "‎فشل الرفع‎" with a retry; required photos must upload before sending.

- AS-04 – Every unit already returned: "‎طلب إرجاع‎" is hidden; the order shows "‎مرتجع بالكامل‎".

### US-158 — Follow my returns and cancel an open one

- AC-01: Given R1 was refunded 162.00 SAR, when the customer opens the order, then the order shows "‎مرتجع جزئياً‎", product X shows "‎تم إرجاع ٢ من ٥‎" and the R1 card shows "‎تم استرداد ١٦٢٫٠٠ ر.س إلى بطاقة مدى •••• ٤٣٢١‎".

- AC-02: Given R2 was partially approved, when the customer opens it, then product Y shows "‎مطلوب: ٢ — مقبول: ١ — مرفوض: ١‎" with the rejection reason, and the card shows "‎تمت الموافقة جزئياً‎" and the return instructions.

- AC-03: Given a return "‎بانتظار المراجعة‎", when the customer cancels it, then it shows "‎ملغي‎", its units become returnable again and "‎طلب إرجاع منتجات أخرى‎" appears while the window is open.

- AC-04: Given an approved return, when the customer opens it, then "‎إلغاء طلب الإرجاع‎" isn't shown.

- AC-05: Given every unit of the order was refunded, when the orders list loads, then the order shows "‎مرتجع بالكامل‎".

- AC-06: Given a return changes status, when the change is saved, then the customer gets SMS, push and email, and the push opens the order details on that return card.

- AS-01 – Staff reviewed the return while the customer was cancelling: The cancellation is refused: "‎تمت مراجعة طلب الإرجاع ولا يمكن إلغاؤه‎".

- AS-02 – Refund failed at the gateway (US-159): The card keeps "‎تم استلام المنتجات‎" and shows "‎جارٍ معالجة الاسترداد‎"; the failure isn't shown to the customer.

- AS-03 – Guest order: The same section shows on the guest order lookup page (US-022).

### US-051 — Review a return item by item

- AC-01: Given R2 requests 3 units of X and 2 of Y, when the user approves 3 X and 1 Y and rejects 1 Y with "‎الصور لا توضح العيب‎", then R2 becomes Partially approved and the customer sees the reason against Y.

- AC-02: Given the user sets every line to 0, when saved, then the return becomes Rejected and closes, and its units are returnable again while the window is open.

- AC-03: Given a line with fewer approved than requested units, when saved without a rejection reason, then saving is blocked with "‎يرجى إدخال سبب الرفض‎".

- AC-04: Given approved units, when saved without return instructions, then saving is blocked with "‎يرجى إدخال تعليمات الإرجاع‎".

- AC-05: Given the reason "‎لم يعد مطلوباً‎", when the review opens, then "‎الخطأ من رافال‎" isn't ticked and the instructions use the send-by-customer template.

- AC-06: Given the user approves 1 of the 2 units of Y, when the estimate updates, then it shows 135.00 SAR for Y.

- AC-07: Given the customer cancelled the return while it was open in the panel, when the user saves, then saving is refused with "‎تم إلغاء طلب الإرجاع من العميل‎".

- AS-01 – Two users review the same return: The second save is refused: "‎تمت مراجعة طلب الإرجاع من مستخدم آخر‎".

- AS-02 – The customer's reason doesn't match the photos (e.g. "‎لم يعد مطلوباً‎" with a visible defect): The user ticks "‎الخطأ من رافال‎"; the customer's reason stays on record.

### US-075 — Receive returned goods by product and quantity

- AC-01: Given R2 approved 3 units of X and 1 of Y, when the user records 3 X sellable and 1 Y damaged and confirms, then R2 becomes Received and the order manager sees it as ready for refund.

- AC-02: Given 3 approved units of X, when only 2 arrive and the user confirms, then the line shows "‎لم يُستلم: ١‎" and only 2 units can be refunded (US-159).

- AC-03: Given a unit marked "‎تالف‎", when confirmed, then it isn't added to sellable stock and goes to the damaged-returns location in Odoo (US-136).

- AC-04: Given a unit marked "‎غير مطابق‎", when confirmed, then it isn't sent to Odoo and is excluded from the refund by default (BR-08).

- AC-05: Given 3 approved units, when the user enters 2 sellable and 2 damaged, then confirming is blocked with "‎الكمية المستلمة أكبر من الكمية المقبولة‎".

- AS-01 – The customer sends units that weren't approved: They are recorded in the note and handed to the order manager; they aren't refunded in this return.

- AS-02 – The parcel arrives after the return was cancelled automatically (BR-14): The return can't be received; the user records the parcel in the order notes and the order manager decides with the customer.

### US-159 — Issue the refund for a received return

- AC-01: Given R1 received 2 units of X in sellable condition, when the refund is issued, then the gateway refunds exactly 162.00 SAR to the mada card and R1 becomes Refunded.

- AC-02: Given R2 received 3 units of X and 1 of Y, when the refund is issued, then the total is 378.00 SAR (243.00 for X, 135.00 for Y) and no shipping is included.

- AC-03: Given an order of one necklace at 150.00 SAR with 25.00 SAR shipping, returned in full as "‎المنتج تالف أو معيب‎" and confirmed as Rafal's fault, when refunded, then the refund is 175.00 SAR.

- AC-04: Given a cash-on-delivery order with a 10.00 SAR cash-on-delivery fee returned in full for Rafal's fault, when refunded, then the cash-on-delivery fee isn't included.

- AC-05: Given 1 unit excluded with "‎المنتج مستخدم‎", when the refund is issued, then that unit isn't refunded and the customer sees the reason.

- AC-06: Given a gateway failure, when the refund is sent, then the return stays Received with "‎فشل الاسترداد‎" and "‎إعادة المحاولة‎", and the order manager is alerted.

- AC-07: Given earlier refunds plus this one would exceed the amount paid, when the user confirms, then the refund is blocked and the order manager is alerted.

- AC-08: Phase 2: Given the loyalty worked-example order (500.00 SAR, 50.00 SAR paid with points), when Product B (100.00 SAR) is refunded, then 90.00 SAR goes to the card and 200 points come back (loyalty BR-09).

- AC-09: Phase 2: Given the affiliate worked-example order, when Product B is refunded before approval, then the pending commission becomes 31.30 SAR (affiliate BR-09).

- AS-01 – User without the refund permission: Sees the breakdown, but "‎إصدار الاسترداد‎" is disabled with "‎لا تملك صلاحية إصدار الاسترداد‎".

- AS-02 – Every received unit excluded: The total is 0.00; the user closes the return with "‎إغلاق دون استرداد‎", it becomes Rejected, and the customer sees the exclusion reasons.

### US-160 — Work out the refund for returned units

- AC-01: Given line X with L = 405.00 SAR and 5 units, when 2 units are quoted, then the amount is 162.00 SAR, with 21.13 SAR VAT.

- AC-02: Given 2 units of X already refunded, when the other 3 are quoted, then the amount is 243.00 SAR.

- AC-03: Given a line of 3 units with L = 100.00 SAR, when 1 unit is quoted, then the amount is 33.33 SAR; when the other 2 are refunded later, then 66.67 SAR.

- AC-04: Given a 10.00 SAR fixed coupon on three eligible lines priced 100.00 SAR each, when the order is placed, then the lines store discounts of 3.34, 3.33 and 3.33 SAR, the extra halala on the first line.

- AC-05: Given every unit of the order is in returns confirmed as Rafal's fault, when the last return is quoted, then shipping and gift wrapping are added and the cash-on-delivery fee isn't.

- AC-06: Given the worked example, when the last unit of Y is quoted after R1 and R2, then the amount is 135.00 SAR and no fees are added, because the R1 units weren't Rafal's fault.

- AC-07: Given a UAE order (multi-country, Phase 2), when quoted, then amounts are in AED and VAT is at 5%.

- AS-01 – Order placed before this change, without stored line amounts: Backfilled once: L = line price − its share of the order discount, using the same allocation rule; orders whose discount can't be split exactly are flagged for finance [Proposed].

- AS-02 – Quote asked for more units than are returnable: Refused with the error "‎الكمية أكبر من المتاح للإرجاع‎".
