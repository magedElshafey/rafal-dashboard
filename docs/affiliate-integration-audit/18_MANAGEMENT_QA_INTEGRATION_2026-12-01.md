# Affiliate Management QA integration — December 1, 2026

**Superseded product decision:** The owner subsequently authorized the current development backend and removed the temporary QA/environment restrictions. See [normal Dashboard integration](19_NORMAL_DASHBOARD_INTEGRATION_2026-12-01.md). Configuration and environment blockers below are historical; mutation-safety evidence remains relevant.

This addendum supersedes document 14's development-only exposure policy. Historical November 26 API evidence is unchanged. The user reports read-only browser acceptance and the prior parsing/list/date work accepted. This task made no live API requests, mutations, SMS calls, database changes, commits or deployments.

## Delivered

- Existing real Laravel integration retained: Create, partial profile Edit, Suspend, Reactivate with required reason, Reset Password, name-based code generation, Application Approve/Reject, settings GET/full six-field PUT and published terms selection. No replacement forms or adapters were needed.
- `yarn dev` now registers Affiliate routes/navigation. Existing centralized verified Super Admin/exact-grant authorization, service assertions, Profile hydration and backend 403 handling remain authoritative. Unknown sessions cannot use exposed routes to fetch protected data.
- Development writes require an explicit approved API target matching the configured API base (origin **and path**, ignoring trailing slash). Unset, invalid or mismatched targets deny writes at the existing service/action boundary. No fake permissions or runtime mock transport are used.
- `yarn dev:affiliate-qa` stays read-only even with a matching target. Production builds hide the module regardless of mode/target. Payout reads and Paid/Reject remain disabled. Production activation still requires a separate release decision.
- Edit, settings and status/reset timeout/5xx/malformed-response outcomes now warn that the result is uncertain and request narrow read-back instead of claiming failure. Existing auth-epoch fences and `retry: false` remain intact. Definitive errors retain existing API feedback; status 409 retains conflict reconciliation.
- Password Reset now locks by Affiliate ID before transport, rejects concurrent calls and retains the lock after ambiguous/409/malformed results. A valid acknowledged response or definitive 400/401/403/404/422 releases it. Reopening the dialog cannot replay an uncertain reset. Reads cannot prove credential/SMS outcomes. This runtime-only lock is not backend idempotency; reload is never permission to repeat an uncertain operation.
- Existing Create draft locks and application shared decision locks are preserved. Edit/settings/status read-back does not itself establish that an uncertain request failed or authorize a retry.

## Runtime mocks

The obsolete mock client, mock credential/environment switches, provisional activity/version adapters and sample-data branches listed in `MOCK_REMOVAL_PLAN.md` were already removed before this task. No additional active Affiliate runtime mocks were found, so no mock files or fixtures were deleted. Source searches covered Affiliate services/components, shared transport, route and navigation integration. Production JavaScript also contains none of the retired Affiliate mock-client/token/flag/conflict identifiers searched.

Vitest HTTP mocks, sanitized fixtures, synthetic authorization inputs and isolated financial scenarios are intentionally retained. They are needed to exercise unsafe/error outcomes without live requests and are not reachable by the app. No backend records or test accounts were removed.

## Writable QA setup and blockers

Resolved API base for development, affiliate-qa and production: **`https://api.rafal.shop/api/v1`**. It is not assumed to be staging. No writable target was configured by this task.

After the environment owner explicitly approves an API environment, disposable accounts, test terms page and any SMS destination, configure a local shell and restart Vite:

```powershell
$approvedAffiliateApiBase = 'https://<approved-host>/api/v1'
$env:VITE_API_BASE_URL = $approvedAffiliateApiBase
$env:VITE_AFFILIATE_MANAGEMENT_QA_API_BASE_URL = $approvedAffiliateApiBase
yarn dev
```

The second variable is an explicit local readiness acknowledgement, not authorization and not proof that the environment is disposable. Do not copy the current public host merely to unlock controls. No credentials belong in either variable. To return to read-only operation, unset the second variable and restart, or use `yarn dev:affiliate-qa`. `.env.example` leaves the writable target empty.

Ready for **authorized manual** acceptance once those prerequisites exist:

1. Log in normally as verified Super Admin, reload/Profile hydrate, then check restricted staff with exact view/manage/settings grants. Verify server 403 wins and payouts remain absent.
2. Generate a code; Create one disposable Affiliate; capture sanitized success status and the presence/types of `affiliate.id`, `sms_sent`, `sms_message`. Read back the new record. Code generation does not reserve a code.
3. Edit one profile field, suspend with a valid reason, reactivate with a required reason and verify each read-back. Reset Password only for an approved disposable account/SMS destination; confirm reported SMS outcome without exposing credentials.
4. Approve one disposable pending application and reject a different one. Verify lifecycle/linked Affiliate navigation and no duplicate submits. Do not simulate timeout/500 by replaying live decisions; use existing synthetic tests for error/ambiguity scenarios.
5. In the approved isolated environment, select an actually published terms page, submit the full settings payload and verify GET persistence. Preserve agreed programme flags; do not alter production programme settings.

**Still blocked:** all live management mutations, resets/SMS, application decisions and settings changes until the approved environment/accounts exist. Staff Create/Approve serialization was reported fixed, but no new successful live envelopes were observed here. Unit tests prove frontend parsing of the documented envelope, not the backend fix. Financial acceptance and production activation remain separate decisions.

## Files and verification

Changed files (under `src/modules/affiliates/` unless otherwise specified):

- Configuration: `config/affiliate-feature.ts`, `config/affiliate-feature.test.ts`, `config/affiliate-qa.test.ts`, root `.env.example`.
- Mutation safety/feedback: `api/affiliates.service.ts`, `api/affiliates.service.test.ts`, `components/AffiliateActionDialog.tsx`, `hooks/useAffiliateAction.ts`, `hooks/useUpdateAffiliate.ts`, `hooks/useUpdateAffiliateSettings.ts`, `hooks/affiliate-auth-boundary.test.tsx`, `pages/AffiliateDetailPage.test.tsx`, `locale/en.json`, `locale/ar.json`.
- Documentation: module `README.md` and this addendum.

Executed checks:

- Affiliate Vitest: **313/313 passed**. Covers normal-dev routes/navigation, exact approved-target matrix, Super Admin/staff/unverified sessions, service-level write denial, real request mapping, mutation validation, ambiguity/duplicate locks, SMS parsing, terms selection and financial/read-only gates.
- Direct integration regressions: **28/28 passed** across Axios auth boundaries, Profile service/hydration and Order Affiliate attribution.
- TypeScript `tsc -b --pretty false`, changed-file ESLint (`--max-warnings=0`) and Prettier: passed.
- Production Vite build: passed. Existing large-chunk warning remains; no bundle refactoring performed.
- No failures in these runs. Historical broader-suite failures remain separately recorded in `docs/frontend/DATE_TIME_DISPLAY_CONVENTION.md`; unrelated suites were not rerun or repaired.

First safe browser scenario now: run ordinary `yarn dev` with the write target unset, log in through the real Login/Profile flow and open Affiliates. Confirm reads work and management/settings-save/payout controls remain unavailable. Writable scenarios follow only after the explicit environment prerequisites above.
