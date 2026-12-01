# Application detail contract correction — December 1, 2026

## Root cause and evidence

`affiliateApplicationsService.show()` receives the HTTP success envelope and parses it with Zod. The detail schema extended the list-row schema, incorrectly requiring `data.name` and `data.phone`. The detail endpoint supplies `data.customer.name` and `data.customer.phone` instead. Missing top-level fields therefore throw a Zod validation error, reject the TanStack Query request, and trigger QueryStateBoundary's loading-error state. There is no intermediate detail adapter that repairs or transforms this shape.

November 26 evidence in `08_LIVE_AFFILIATE_API_SMOKE_RESULTS_2026-11-26.md`, sections 2.8–2.10, documents this list/detail distinction and the linked affiliate/decision metadata. Empty customer names, null account emails and null proposed codes were already permitted; they were not the failing restrictions. The previous detail fixture spread a list row into its response, masking the missing-field failure.

## Changes

- `src/modules/affiliates/api/affiliate-review.service.ts`: omit list-only name/phone from the detail schema; retain nested customer validation; explicitly parse nullable string `decided_by` and nullable positive safe integer `affiliate_id`. Malformed structures still fail. Input validation, authorization, operational gates and decision locks are unchanged.
- `src/modules/affiliates/pages/AffiliateApplicationDetailPage.tsx`: use customer identity for the heading and customer fact, with a localized unnamed-customer fallback; show decision maker/date and linked Affiliate ID; expose the existing authorized detail route for an approved record after a fresh read. Preserve the successful approval response link behavior. Customer phone remains in customer context. Null values retain the existing em-dash placeholder; submitted email remains separate from account email.
- `src/modules/affiliates/locale/{en,ar}.json`: customer fallback and metadata labels.
- `src/modules/affiliates/pages/AffiliateApplicationDetails.contract.test.tsx`: 16 synthetic service/page regression cases, including two approved records, one rejected record, EN/AR rendering and navigation, null values, missing names, malformed responses, denied sessions and QA read-only service/UI enforcement. Fixtures intentionally omit list-only fields and contain no customer PII.
- `src/modules/affiliates/api/affiliate-review.service.test.ts` and `src/modules/affiliates/pages/AffiliateReviews.test.tsx`: align existing detail fixtures with decision fields and target the customer heading explicitly.

## Executed validation

- Focused Vitest: 69 tests passed across the new detail contract suite, AffiliateReviews, affiliate-review.service, and AffiliateApplicationsList.
- TypeScript: `tsc -b --pretty false` passed.
- Scoped ESLint with zero warnings: passed for the five changed TypeScript files.
- Changed-file Prettier check: passed, including this note and EN/AR resources.
- React Router emitted future-version notices; no test failures remained.

## Remaining browser acceptance (not historical smoke evidence)

No live requests or mutations were executed for this fix. The November 26 manual evidence is unchanged. Actual browser verification remains outstanding:

1. With `yarn dev:affiliate-qa`, log in using a verified Super Admin session and open applications #1 and #2; reload each detail route. Verify approved status, customer fallback, decision metadata and links to Affiliates #2 and #3 respectively.
2. Follow each Affiliate link and return to the application list.
3. Open application #3 and reload. Verify rejected status, rejection reason, decision metadata, and no linked-affiliate action.
4. Check EN/AR, RTL, mobile layout and keyboard focus; account email must remain a placeholder when null, distinct from the application email. No pending decision controls should appear on terminal records.
5. Keep QA read-only mode and financial gates unchanged. Do not approve, reject, create, send SMS or perform financial actions during this acceptance check.

No implementation blocker remains from the focused checks. Real-browser confirmation against the running Laravel backend remains the acceptance gap. No commits, pushes or deployments were performed.
