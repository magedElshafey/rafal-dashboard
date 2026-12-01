# Controlled browser QA preparation — 2026-12-01

**Historical configuration:** The QA command, read-only restrictions and environment-approval requirements in this note are superseded by the owner's [normal Dashboard integration decision](19_NORMAL_DASHBOARD_INTEGRATION_2026-12-01.md). The authorization and mutation-safety findings remain relevant.

The accepted December 1 recovery is the baseline. This addendum records only controlled QA preparation. November 26 manual evidence and the recovery report remain unchanged. No browser acceptance, live API requests or live mutations were performed in this phase.

## Explicit local configuration

Run `yarn dev:affiliate-qa`. This runs `vite --mode affiliate-qa --host 127.0.0.1`.
Module exposure requires both Vite development execution and the exact `affiliate-qa` mode. Normal development and production builds remain closed, including production builds using `--mode affiliate-qa`. There is no storage switch, role injection or default environment-variable activation.

Before starting, select the approved API environment explicitly. `.env.example` names the public API; do not assume that is an approved test environment. In PowerShell:

```powershell
$env:VITE_API_BASE_URL = 'https://<approved-api-host>/api/v1'
yarn dev:affiliate-qa
```

Replace the placeholder with the approved base URL. Use the exact loopback URL printed by Vite; the API must permit that origin through CORS. No credentials belong in this command or an environment file. This task prepared the command but did not start a server or select an API environment.

| Existing operational gate    | Local QA mode                              | Normal development / production |
| ---------------------------- | ------------------------------------------ | ------------------------------- |
| Affiliate module exposure    | Enabled, subject to verified authorization | Disabled                        |
| Payout screen exposure       | Disabled                                   | Disabled                        |
| Payout Paid/Reject readiness | Disabled                                   | Disabled                        |
| Settings-write readiness     | Disabled                                   | Disabled                        |

An additional read-only restriction in the existing centralized action-release check denies `manage` during QA. Create, edit, suspend/reactivate, reset password, code generation and application Approve/Reject are hidden/blocked at both UI and service boundaries. Settings writes and payouts remain blocked by their existing gates. Lists, details, applications, settings reading and permitted CSV export are available. This restriction is operational, not a change to the verified Super Admin-or-exact-permission policy.

## Targeted corrections

- **Concurrent Reject:** Reject previously checked the approval lock without acquiring it. Approve and Reject now share `decideApplication`, acquiring the application-ID lock before transport. Concurrent Reject/Reject and Reject/Approve cannot send a second request. Success, 409, timeout, 5xx and malformed success retain the lock. Definitive 400/401/403/404/422 release it. Locks remain runtime-only, not backend idempotency. Pending read-back never unlocks an uncertain decision.
- **Ambiguous Reject UI:** Uses the same safe read-back, preserved draft, resubmit block and bilingual decision warning as Approve. The warning now refers to an application decision rather than only approval.
- **Unrelated 403:** Global claim revocation now applies only to the Affiliate endpoint families and `/dashboard/auth/profile`. Expected domain 403s with local handling retain Affiliate claims and cache. Unrelated 403s without local handling retain the existing global forbidden redirect, but do not explicitly revoke Affiliate claims. A full redirect/reload still requires normal Profile verification; that is distinct from treating an unrelated denial as global permission revocation.
- **Affiliate/Profile 403:** Still revokes current verified claims, including Super Admin, even if redirect suppression is enabled. Old-token responses remain ignored. 401 handling is unchanged.

## Authorization-path review

| Surface                                                                 | Current enforcement                                                                                                                                                                                             |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/routes/privateRoutes/index.tsx`                                    | Operational flags control route registration; every registered Affiliate page independently checks centralized access before rendering protected content. Route registration alone does not authorize requests. |
| `dashboard-navigation.ts` / `DashboardNavItem.tsx`                      | Operational flags control entries; `useAffiliateAccess` filters the list, application, settings and payout links by the corresponding action.                                                                   |
| Affiliate list/detail/application/settings/payout pages and query hooks | `useAffiliateAccess` controls content and enabled reads; services independently assert access.                                                                                                                  |
| `affiliates.service.ts`                                                 | Every exposed transport operation asserts `view`, `manage`, `settingsRead` or `settingsWrite` as appropriate, including CSV and generator.                                                                      |
| `affiliate-review.service.ts`                                           | Application reads assert view, decisions assert manage; payout operations assert payout access plus financial readiness for decisions.                                                                          |
| Create/edit/status/reset/application/settings/payout controls           | Central access hooks govern rendering; service assertions protect invocation. No component role-name exception exists.                                                                                          |
| `OrderAffiliateSection.tsx`                                             | Affiliate detail link requires central view access; order-returned attribution facts retain the existing Orders behavior.                                                                                       |

No direct authorization bypass was found in these paths. `canAccessStaffAction` remains the sole verified Super Admin-or-exact-grant rule; operational gates cannot create permission grants. Unknown roles still deny. Existing pure grant helper tests are not runtime hydration sources.

## Manual browser acceptance sequence

Record build/mode, API environment, browser/version, locale, viewport, backend-provisioned role/grants, sanitized request method/path/status, expected result and observed result. Do not save raw HARs, tokens, contacts, bank data or CSV contents in evidence.

1. **First safe scenario: Super Admin login and one read.** Start the explicit local QA command against the approved API. Sign in through the normal form using the user's real staff credentials. Verify Login supplies top-level roles/permissions, without copying values containing credentials. A verified `Super Admin` can see Affiliates, Applications and Settings even with no Affiliate grants. Open Affiliates and confirm the list GET, visible rows or a valid empty state. Confirm Create and payout navigation are absent. Stop on CORS, auth, contract or server errors; do not bypass them or attempt writes.
2. **Reload/Profile.** Reload the list with Network open. Before Profile resolves, no Affiliate data/request may be authorized by stored roles alone. After successful Profile, the list becomes available. Switch away/back and test reconnect: one root Profile observer refreshes claims; no duplicate listener/observer or old cached identity should appear. Offline/failed Profile denies access; focus/reconnect can retry verification.
3. **Role/grant matrix.** Use existing backend-provisioned accounts: Super Admin with omitted Affiliate grants; regular staff with V (`affiliates.view`); S (`affiliates.settings.manage`) only; M (`affiliates.manage`) only; no grants. V sees lists/details/applications and settings read; S sees settings only; M alone cannot read lists; no grants sees no Affiliate content. All management/settings-write/payout actions remain disabled in this QA mode, including Super Admin. Exact action-grant combinations remain covered locally; writable browser acceptance is deferred.
4. **Changes and isolation.** With an administrator-authorized role/grant change prepared outside this task, focus the QA tab to refresh Profile. Confirm downgrade/revocation removes old protected data and unavailable links. Logout/login as a different staff user; repeat using another tab's session change. Delay Profile with controlled browser interception if available and verify old results cannot elevate the new session. Do not inject claims into localStorage or the Auth Store.
5. **List/details.** Search by an existing approved QA record/code, change active/suspended filters, clear search, paginate if data exists, refresh and use browser back/forward. Compare URL, request filters, rows and server totals. Open a detail and change date range. Check exact money strings, nullable values, empty histories and active status reason; avoid assuming empty data proves populated-history correctness.
6. **Applications/settings.** Read pending/approved/rejected applications and existing detail pages. Check empty customer names, null account email and post-decision null code. Verify decision controls are unavailable. Read settings, selected terms title and current enabled state; save remains unavailable. Do not change programme settings. Editable published-page selection/pagination and 422 draft acceptance require a later isolated write-UI test setup.
7. **CSV.** Export an authorized filtered list. Verify one file downloads, valid CSV MIME, correct filter scope, safe header filename and browser access to Content-Disposition. Using a local intercepted read response if available, omit the header and verify `affiliates.csv`. No blank tab or repeated downloads; keep downloaded data private.
8. **Errors.** Use offline mode/request blocking for failed reads and retry behavior. With approved response interception, test an Affiliate/Profile 403 (denies/evicts even for Super Admin), unrelated expected domain 403 (local handling preserves Affiliate authorization), 401 and stale responses. Do not provoke errors through real mutation replays. Ambiguous Create/Approve/Reject, duplicate clicks, 409 and 422 are tested locally; browser mutation acceptance is explicitly deferred because this build cannot issue those operations. Do not relax the QA guard just to test them against a live API.
9. **Presentation.** Repeat read flows in English and Arabic, desktop and narrow/mobile widths. Check RTL layout, LTR codes/numbers, labels and accessible names, Tab/Shift+Tab order, visible focus, keyboard filters, screen-reader loading/error announcements, retry controls and stable loading dimensions. Record actual observations, not inferred passes.

## Remaining release acceptance

- Real-browser login/Profile, server-side Super Admin policy and restricted-role denial are not yet accepted.
- No new successful live Create/Approve response or SMS evidence was captured; reported backend fixes remain unverified.
- Read-only QA does not establish writable browser acceptance or server idempotency. Runtime decision locks do not survive full reload; operational reconciliation remains necessary after ambiguous writes.
- Nonzero history/payout fixtures and financial acceptance remain absent; payout exposure and Paid/Reject stay disabled.
- Real CSV/CORS, EN/AR/RTL/responsive/accessibility results remain pending until the checklist is executed.
- Approved terms content, programme exposure, prior credential rotation and final release configuration remain release-owner dependencies.
- Existing repository-wide failures/formatting recorded in report 13 were not retested or repaired here. November 26 evidence was not repeated or edited.

## Validation in this phase

- Focused command: `vitest run src/modules/affiliates src/modules/auth src/store/auth.test.ts src/config/axios.auth-boundary.test.ts src/modules/orders/__tests__/orders.affiliate.test.tsx src/utils/files/download-file.test.ts --maxWorkers=2 --minWorkers=1` — **304 passed, 28 files, 50.01 seconds**, no failures or unhandled errors.
- Changed-file ESLint with `--max-warnings 0`, changed-file Prettier check, `tsc -b --pretty false` and `git diff --check` passed.
- `vite build --mode affiliate-qa --outDir <temporary validation directory>` passed in 12.20 seconds with the existing >500 kB chunk advisory. Output stayed in the temporary directory; no deployment occurred. The environment matrix tests separately prove production execution with this mode keeps all four gates closed.
- New tests cover QA-mode gating (including production with the QA mode name), real centralized access under QA, all mutation service denials before transport, concurrent Reject/Reject and Reject/Approve, ambiguous Reject locks/422 recovery, preserved Reject draft/read-back, and scoped 403 behavior.
