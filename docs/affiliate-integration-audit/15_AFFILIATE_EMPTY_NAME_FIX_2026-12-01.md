# Affiliate List empty-name read-contract fix — 2026-12-01

## Root cause and data flow

The user reported a successful browser List response with three records: two application-created affiliates with empty names and one named staff-created affiliate. No live requests or mutations were made to reproduce it in this task; local regressions use synthetic records only.

`affiliatesService.list` calls the shared HTTP client and passes the response envelope to `affiliatesIndexSchema.parse`. Its row schema extends `affiliateSchema`, whose `name: z.string().min(1)` rejected the empty strings. Zod rejects the entire array when a row fails; the relevant issue is `too_small`, minimum 1, at `data.<row-index>.name`. Mapping to `items`, pagination and totals never completes. `useAffiliates` delegates to `useInfinitePaginatedQuery`; the rejected service promise becomes a TanStack Query error (retry is false). `AffiliatesPage` passes that initial error to `QueryStateBoundary`, producing the generic Arabic loading-error state despite a successful HTTP/API envelope.

`source: "application"` was already accepted by `source: z.string()` and was not the cause. Pagination and decimal-string finance validation were not changed.

## Evidence comparison

November 26 report 08, section 2.3, records an affiliate with `source: "application"`. Sections 2.8 and 4 record empty application/customer names. These historical observations support treating application-origin names as potentially empty, but are not rewritten as proof that the exact new three-row Affiliate List had been tested then. The user's current browser observation supplies that additional List evidence.

## Changes

- `schemas/affiliate-api.schema.ts`: read names now require a string but permit `""`. Missing/null/non-string names still fail; malformed required lists, row fields and pagination are not replaced with successful empty data.
- `components/AffiliatesList.tsx`, `locale/en.json`, `locale/ar.json`: desktop and mobile detail links use `Unnamed affiliate #{{id}}` / `مسوق بدون اسم #{{id}}` when the name is empty or whitespace-only. Named records are unchanged. The fallback is display-only; services, cached data and edit drafts retain the original name.
- `components/AffiliateDetailsHeader.tsx`: the same fallback protects the direct detail consumer of the shared read schema, avoiding an empty heading after opening an unnamed record.
- `pages/AffiliatesList.contract.test.tsx`: real service/parser/adapter/query/page integration with three synthetic records in EN/AR, application source, exact large/signed decimal strings, totals, server pagination, accessible desktop/mobile links and malformed required-response rejection.
- `api/affiliates.service.test.ts`, `pages/AffiliateDetailPage.test.tsx`: detail preserves empty names, renders the fallback, and keeps the edit draft empty rather than inserting the label.
- `schemas/affiliate.schema.test.ts`: both Create and Edit still reject empty and whitespace-only names. Their separate Yup input validation is unchanged.

No authorization, feature gates, HTTP/query architecture or mutation behavior changed. No dependencies, commits, pushes, deployments or live writes were performed. Historical smoke evidence remains untouched.

## Verification

Focused command: `vitest run src/modules/affiliates/pages/AffiliatesList.contract.test.tsx src/modules/affiliates/pages/AffiliatesPage.test.tsx src/modules/affiliates/pages/AffiliateDetailPage.test.tsx src/modules/affiliates/api/affiliates.service.test.ts src/modules/affiliates/schemas/affiliate.schema.test.ts --maxWorkers=2 --minWorkers=1`.

**94 tests passed across 5 files**, 36.43 seconds. `tsc -b --pretty false`, changed-file ESLint with `--max-warnings 0`, changed-file Prettier check (including this report), and `git diff --check` passed. Repository-wide tests/formatting were not rerun.

Browser confirmation remains pending: refresh the Affiliate List in the existing QA session, verify all three records and localized unnamed labels, open an unnamed record, and repeat in English/Arabic. Confirm totals, filters and pagination remain server-driven. No Create/Edit submission or other live mutation is needed.
