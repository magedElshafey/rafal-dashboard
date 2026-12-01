# Normal Affiliate Dashboard integration — December 1, 2026

The owner confirms the current backend is authorized for development testing, disposable records, management actions, application decisions and settings changes. This supersedes the environment approval/read-only restrictions in addenda 14 and 18. No further environment approval is required. Historical live API evidence is unchanged.

## Implemented correction

- Removed the approved-target environment variable, URL comparison, DEV-only exposure, QA read-only restriction and `dev:affiliate-qa` command. Use `yarn dev` and the standard build.
- The existing feature constants now declare all implemented capabilities available in every build. No replacement flag framework was added. Routes/navigation include Affiliates, Applications, Settings and Payouts.
- Create/Edit/Suspend/Reactivate/Reset Password/code generation, application Approve/Reject, settings GET/PUT with published terms, CSV and payout Paid/Reject are available to authorized users.
- Verified Super Admin passes authorization without grants; regular staff require exact effective permissions; unauthenticated/unverified sessions deny. Backend 401/403 remains authoritative. Availability never grants authorization.
- Settings read-only feedback now states the actual missing permission instead of claiming an unverified API contract. Authorized settings users can edit and save.
- Payout mutations retain confirmation, strict reference/date/reason validation, service-level duplicate locks, authoritative read-back and no automatic retries. Ambiguous payout outcomes now produce an uncertainty warning and request read-back instead of generic failure feedback. An acknowledgment does not invent a paid state or transfer confirmation.
- Prior Create/application/password-reset locks, mutation epoch checks, cache isolation and validation feedback are preserved. Locks are runtime safeguards, not durable backend idempotency; reload is not evidence that an uncertain operation failed.
- No runtime mocks were added or discovered. Synthetic fixtures remain test-only. No backend records were deleted and no live mutations or financial transfers were executed during implementation.

## Changed files

This correction changes `package.json`, removes the prior addition to `.env.example`, and updates these files under `src/modules/affiliates/`:

- `config/affiliate-feature.ts`, `config/affiliate-access.ts`, `config/affiliate-feature.test.ts`; replaces obsolete `config/affiliate-qa.test.ts` with `config/affiliate-availability.test.ts`.
- `locale/en.json`, `locale/ar.json`, `README.md`, and the stale activation comment in `api/affiliate-review.service.ts`.
- `components/AffiliatePayoutDecision.tsx` and its tests; permission/availability assertions in `pages/AffiliateSettingsPage.test.tsx`, `pages/AffiliateApplicationDetails.contract.test.tsx`, `pages/AffiliatesList.contract.test.tsx`.
- Removes the obsolete read-only mock property from remaining Affiliate API, page, access and payout tests while retaining useful test fixtures and safety scenarios.

This addendum and supersession notices in documents 14 and 18 complete the documentation change. Earlier uncommitted management-safety work is preserved.

## Executed validation

- **327/327 tests passed:** 299 Affiliate tests plus 28 Axios auth-boundary, Profile service/hydration and Order Affiliate integration regressions. Obsolete environment-only assertions were replaced with normal build availability and permission-based denial checks; mutation safety fixtures were retained.
- TypeScript (`tsc -b --pretty false`), changed-file ESLint with zero warnings, changed-file Prettier and `git diff --check`: passed.
- Production Vite build: passed. The existing large-chunk warning remains; no unrelated bundle changes were made.
- Runtime source/config and built-JavaScript searches found no retired Affiliate mock credentials/adapters or QA URL/read-only identifiers. Historical documentation intentionally retains prior evidence.
- No failures in these runs. Previously documented unrelated repository-wide failures were not rerun or repaired.

## Browser smoke checklist and remaining evidence

1. Start `yarn dev`. Log in as real Super Admin, reload to exercise Profile hydration, and open Affiliates, Applications, Settings and Payouts. Verify restricted staff see only their exact authorized actions; unverified sessions send no protected requests.
2. Generate a code and create one disposable Affiliate with an approved test contact. Check `affiliate.id`, `sms_sent`, `sms_message` and list/detail read-back. Edit one field, suspend and reactivate with reasons. Reset a disposable account and verify reported SMS status without exposing credentials.
3. Approve one disposable pending application and reject another. Verify terminal states, linked Affiliate navigation, decision metadata and absence of pending controls afterwards.
4. Select an existing published terms page, update agreed development settings and verify GET persistence. Export CSV in the browser. Check English/Arabic, RTL, responsive layout and keyboard confirmation flows.
5. Payout fixture needs: a pending payout with positive decimal-string amount, Affiliate identity/code, valid test bank details, sufficient available approved balance and a known refund-warning case; plus separate terminal paid and rejected records for filters/detail checks. Never invent transfer evidence. Paid requires a genuine development test transfer reference/date from the financial test procedure. Use synthetic service tests for 409/422/timeout/500 and never trigger external financial transfers automatically.

No environment approval blocker remains. Still unobserved in this implementation: new live Create/Approve success envelopes after the reported serialization fix and populated payout end-to-end responses. These are browser/backend verification items, not reasons to hide the implemented UI. A conflicting or uncertain decision must be reconciled before another attempt.

Suggested commits (not created):

- `feat(affiliates): enable normal dashboard management and payout access`
- `fix(affiliates): reconcile uncertain payout decisions without failure claims`
- `test(affiliates): replace temporary QA gates with authorization coverage`
