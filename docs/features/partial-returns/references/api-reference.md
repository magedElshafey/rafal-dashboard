# Dashboard API reference — observed and proposed

Recorded 2026-12-08 from repository source at local checkpoint `a8b7fad`. This is **not the approved shared API contract**, which is awaiting separate engineering approval in Phase 01. No live endpoint verification or API mutation was performed for this documentation.

The Storefront-owned [canonical requirements](../requirements.md), **PR-REQ-0.1.0**, are synchronized byte-for-byte; [ownership and hash record](../README.md#canonical-synchronization-and-ownership). Dashboard is a synchronized consumer; future changes originate from Storefront. This reference remains observed API evidence, not a new requirements interpretation or Phase 01 contract design.

Production Odoo return creation on receipt (sellable stock, damaged-returns location, no nonmatching units) belongs to **Product Phase 1**; credit notes on refund belong to **Product Phase 2**. Synthetic events only represent the development integration. Financial DTO/acceptance work must retain unresolved [P-16](../architecture-decisions.md#financial-specification-discrepancy-p-16): original R2 VAT 49.30 versus per-line 49.31 SAR, pending Finance/Backend clarification. The per-line simulation recommendation is provisional, not an approved amendment.

## Evidence and transport

- [Returns service](../../../../src/modules/return-requests/api/return-requests.service.ts), [schema](../../../../src/modules/return-requests/schemas/return-request.schema.ts), [filters](../../../../src/modules/return-requests/utils/return-request-filters.ts), [hooks](../../../../src/modules/return-requests/hooks/useReturnRequests.ts).
- [Orders service](../../../../src/modules/orders/api/orders.service.ts), [schema](../../../../src/modules/orders/schemas/order.schema.ts), [filters](../../../../src/modules/orders/utils/order-filters.ts).
- [Warehouses service](../../../../src/modules/warehouses/api/warehouses.service.ts), [filters](../../../../src/modules/warehouses/utils/warehouse-filters.ts), [inventory service](../../../../src/modules/inventory/api/inventory.service.ts).
- [HTTP client](../../../../src/utils/http.ts), [Axios](../../../../src/config/axios.ts), [environment mapping](../../../../src/config/env.ts), [country operations](../../../../src/modules/countries/country-operation.ts).

Services use `$http` and `VITE_API_BASE_URL`; shared request handling supplies authenticated identity/language and explicit country scope where applicable. GETs accept AbortSignal. Existing review/status writes use JSON, not multipart. Preserve safe field errors and avoid exposing raw provider errors or secrets. No credentials or real personal data are included here.

## Observed Returns contract

| Method/path                                   | Request                                                                    | Response behavior in current frontend                                                              |
| --------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `GET /dashboard/return-requests`              | `page`; optional `order_id`, `date_from`, `date_to`, `sort_by`, `sort_dir` | `success: true`, `data` array, `meta`; rows validated independently                                |
| `GET /dashboard/return-requests/:id`          | Positive safe integer ID                                                   | Success envelope with canonical request; returned ID must match                                    |
| `POST /dashboard/return-requests/:id/approve` | `{ decision_note: string or null }`; trim, blank becomes null              | Requires canonical detail in successful envelope; exact detail cache replaced                      |
| `POST /dashboard/return-requests/:id/reject`  | `{ decision_note: nonblank trimmed string }`                               | HTTP success accepted unless explicit failure; response entity ignored, canonical detail refetched |

Observed raw request fields: `id`, `order: { id, order_number, status }`, `user: { id, name, email }`, `status`, `reason`, `reason_label`, `comment`, `decision_note`, `decided_by_admin`, `decided_at`, `created_at`, `updated_at`.

`comment` and decision fields can be null; absent optional actor normalizes to null. Status/reason are open nonempty strings; unknown statuses stay readable without granting actions. Only `pending` exposes legacy review controls. No line, receipt, refund or warehouse-assignment fields are modeled.

List metadata requires positive `current_page` and `per_page`; `last_page` and nonnegative `total` are optional. If `last_page` exists it controls continuation; otherwise a full raw page permits the next-page probe. Invalid rows are reported using field paths without discarding valid rows. This is implemented client behavior, not a claim that every deployed backend supports all optional metadata.

Supported sort values are `created_at`/`status` and `asc`/`desc`. Default sort values are null, so the frontend does not currently guarantee oldest-first. Invalid date ranges are blocked. Status, warehouse and free-text search are not current Returns query fields.

Failure parsing supports `message` and `errors.decision_note`. Approve/reject disable automatic mutation retries. On approve, related order detail/lists are marked stale without immediate refetch. Reject currently refreshes the return detail/list only. New commands need reconciliation based on their documented aggregate changes.

The older [integration notes](../../../frontend/RETURN_REQUESTS_BACKEND_INTEGRATION_NOTES.md) describe no filters/navigation. Current source supersedes that statement; do not copy the stale restriction into the shared contract.

## Observed Orders contract

| Method/path                          | Request / result                                                                                                                                 |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /dashboard/orders/statuses`     | Success envelope containing status definitions normalized to value/label/customer status                                                         |
| `GET /dashboard/orders`              | `page`, optional `search`, `status`, `payment_status`, `date_from`, `date_to`, `warehouse_id`, `is_gift`, `is_guest`; booleans serialized as 0/1 |
| `GET /dashboard/orders/:id`          | Canonical order detail, positive safe ID and identity-match validation                                                                           |
| `PATCH /dashboard/orders/:id/status` | JSON `{ status }`; success may include canonical detail; otherwise hook refetches canonical Show                                                 |

List metadata supplies `current_page`, `last_page`, `per_page`, `total`. Detail includes items/variants/engraving, historical decimal monetary fields/currency/VAT, warehouse/customer, payment, gift/loyalty/affiliate context when present, history and `allowed_transitions`. See [domain types](../../../../src/modules/orders/types/order.types.ts).

Existing item `lineTotal`/discount fields must not be assumed to be an approved US-160 immutable paid-amount/allocation ledger. No return reservation counts, prior line refunds, order-level refunded-fee ledger, refund commands or order-note write operation were found in this service. A status PATCH is not a refund operation. Legacy `returned` presentation is not the new return lifecycle.

## Observed Warehouse and Inventory contracts

| Method/path                        | Request / result                                                                                          |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `GET /dashboard/warehouses`        | `page`, optional `city_id`, `created_from`, `created_to`, `sort_by`, `sort_dir`; full pagination metadata |
| `GET /dashboard/warehouses/:id`    | Detail with ID/name/active state/timestamps and assigned cities                                           |
| `POST /dashboard/warehouses`       | JSON name, city IDs and numeric active boolean; city IDs required                                         |
| `PUT /dashboard/warehouses/:id`    | Partial fields; supplied `city_ids` replace the complete assignment; omitted fields remain unchanged      |
| `DELETE /dashboard/warehouses/:id` | Existing warehouse deletion response; backend can reject stock-owned deletion                             |
| `GET /dashboard/warehouse-stocks`  | Warehouse ID, page and inventory filters; frontend verifies returned warehouse identities                 |

Warehouse sort values: `id`, `name`, `created_at`; directions `asc`, `desc`. These are administration/inventory endpoints. They neither authorize an actor's warehouse access nor implement receiving returns. City coverage is not staff assignment.

The [profile parser](../../../../src/modules/auth/service/profile.service.ts) consumes roles, permissions and optional country-access data. An explicit verified warehouse-assignment contract is missing.

## Incompatible legacy behavior

- A single `decision_note` cannot represent per-line approval, rejection reasons, fault and instructions.
- A return's request-level reason cannot replace line reasons and evidence.
- Legacy approve/reject cannot silently become receipt/refund or all-excluded closure commands.
- Existing status strings and order status transitions do not encode versioned line-level capabilities.
- Client freshness locks do not prevent concurrent commands from separate applications.

Preserve old endpoints/reads until migration is approved. Require an explicit discriminator/capability contract before exposing new actions on enriched records. Do not fabricate missing fields to pass validation.

## Proposed operations — not approved paths or DTOs

| Operation                                  | Required information / semantics                                                                                                                                |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Enriched list/detail                       | Reference, stable item IDs, original order/warehouse, version/capabilities, historical facts, line decisions, receipt/refund data, history and safe projections |
| Final review                               | Approved quantities, rejection reasons, fault flags and instructions; expected version; atomic one-time decision                                                |
| Expected Returns                           | Authorized warehouse scope, reference/order/mobile search, pagination, approved units and waiting time                                                          |
| Receipt                                    | Condition quantities, evidence references and notes; version/idempotency; one receipt; synthetic Odoo event                                                     |
| Quote                                      | Stage-specific units/exclusions, historical calculation, line VAT/fees, remaining paid balance and quote/version identity                                       |
| Refund                                     | Current quote/version, exclusions and idempotency; COD transfer reference/date if applicable; recorded attempt and result                                       |
| Zero closure                               | Explicit all-excluded close without money movement and customer-visible reasons                                                                                 |
| Evidence upload/read                       | Bounded file validation, stable shared references and authorized access                                                                                         |
| Order note                                 | Minimal exceptional-parcel note with actor/time and approved visibility                                                                                         |
| Customer eligibility/submit/cancel/history | Same authoritative records and customer-safe projections; owner/guest authorization                                                                             |

The audit suggested command suffixes such as `/review`, `/receipt`, `/refund-quote` and `/refund` under `/dashboard/return-requests/:id`. They are examples only. Shared contract approval must settle endpoints, DTOs, JSON versus attachment transport, quote expiry/version, error codes and command responses.

Retain envelope conventions where practical. Required error distinctions include authorization, warehouse scope, invalid transition, stale version, invalid quantity/evidence, financial cap, gateway definitive failure and unresolved gateway outcome. Field errors must identify the affected line/field. Do not approve real provider integration through this reference.

## Verification limits

This document describes source consumption/serialization, not a successful call to the real backend. The Postman collection was not required or treated as current truth. The Storefront mock source was inspected during the audit, but no running-service behavior, current cross-app synchronization or production authorization was verified. Recheck the source when the shared contract arrives.
