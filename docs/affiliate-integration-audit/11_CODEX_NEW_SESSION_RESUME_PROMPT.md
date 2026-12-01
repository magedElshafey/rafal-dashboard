# Codex — Resume Rafal Affiliate Dashboard in a NEW Session

**Context:** A previous Codex session was active for approximately five days and has ended. This is a **continuation of existing work**, **not** permission to rebuild the project or restart analysis/testing from scratch.

You are in the existing Rafal Staff Dashboard repository (React + TypeScript + Vite; Laravel Backend). Follow **Learn → Analyze → Decide → Implement → Review → Document**, acting as a pragmatic production Software Engineer mentor.

## First, recover actual repository state — DO NOT modify code yet

1. Identify current repository root/branch and inspect `git status --short`, recent commits and existing changes. **Do not reset, clean, stash, checkout another branch, discard modifications, commit, push, merge, or deploy.**
2. Read existing files in this order:
   - `docs/affiliate-integration-audit/07_BACKEND_HANDOFF.md` (if present)
   - `docs/affiliate-integration-audit/08_LIVE_AFFILIATE_API_SMOKE_RESULTS_2026-11-26.md`
   - `docs/affiliate-integration-audit/09_AFFILIATE_IMPLEMENTATION_HANDOFF.md`
   - **`docs/affiliate-integration-audit/10_BACKEND_FIXES_AND_IMPLEMENTATION_STATUS_2026-12-01.md` (updated backend status)**
   - **`docs/affiliate-integration-audit/12_ADR_SUPER_ADMIN_AUTHORIZATION_2026-12-01.md` (LATEST PRODUCT AUTHORIZATION DECISION — takes precedence over older guidance)**
   - Project architecture, auth modules, affiliate modules, tests, and any previous Codex audit/checkpoint files in repo.
3. Locate implementation of staff login/profile, Auth Store, permissions, routing, nav, API client, cache boundaries, Affiliate settings/list/detail/create/edit/suspend/reactivate, applications approve/reject, payouts, CSV and tests.
4. Produce a **compact resume audit**: (a) already implemented and evidence, (b) actual gaps versus documented contracts, (c) missing backend dependencies, (d) smallest safe change plan. Do not repeat the Postman smoke suite or recreate existing components.

## Verified API and newly updated Backend status

- Historic smoke tests from November 26 are preserved in doc 08 and are evidence, not current regression results.
- **NEW, observed**: Staff login response and `GET /api/v1/dashboard/auth/profile` include `data.permissions: string[]`. Login also includes `data.token`, `data.admin`, `data.roles`; Profile includes `data.admin`, `data.roles`, `data.permissions`. The response field path is `data.permissions` on both.
- **LATEST PRODUCT RULE (2026-12-01):** `Super Admin` has **full Staff Dashboard access** once the role is verified from the authenticated Backend `data.roles`; **do not check `data.permissions` for that role**. The sampled Super Admin permissions array omits `affiliates.*`, **which is not a blocker for Super Admin**.
- **All other Staff roles** require the exact grant(s) applicable to the route/action:
  - `affiliates.view`
  - `affiliates.manage`
  - `affiliates.settings.manage`
  - `affiliates.payouts.process`
- This is an approved **central role-aware authorization rule**, **not** a fake permission injection or an ad-hoc UI bypass. Verify Backend enforces the same Super Admin policy; never override an explicit server `403`. Unknown/unverified roles are fail-closed. Read ADR 12.
- **NEW, user-reported fix**: Backend fixed the prior Staff Create + Application Approve 500 serialization issue. Treat this as **reported fixed, not independently live-reverified**, until targeted results are available. Never auto-retry ambiguous Create/Approve; reconcile server state.
- **Historic verified nuances**: Settings GET nullable terms vs PUT published ID; `terms_page.title` string vs localized pages title; Reactivate requires a reason and active affiliate may have nonnull `status_reason`; money decimal strings and distinct list/detail fields; customer application returns `data.my_application`; nullable application/customer fields; approval may persist after a historical 500; pending/rejected application states in `my_application` drive storefront join UI; staff/customer/affiliate auth tokens are distinct.
- **Not yet verified**: nonzero payout data and financial mutations; real browser permissions/CSV/CORS; Storefront coupon/checkout; Affiliate Panel onboarding/auth. Do not expand phase scope.

## IMPLEMENT ONLY CONFIRMED DASHBOARD GAPS

1. Recover the existing Auth Store seam (`setVerifiedPermissions(expectedToken, permissions)` if present) and connect both **`data.roles` and `data.permissions`** from Login/Profile to the current authenticated session safely. Reuse the architecture; avoid a second auth implementation.
2. Distinguish **unverified roles** from verified `Super Admin` and verified other roles, and unknown permissions from verified empty grants. Unverified role ⇒ deny; verified `Super Admin` ⇒ allow UI actions despite absent/empty Affiliate permissions; verified other staff ⇒ check the exact grant. Protect logout/token switch/profile refresh against stale roles or permission data; evict old protected Affiliate caches and honor 401/403.
3. Centralize the **verified Super Admin OR exact grant** decision for navigation/routes/granular actions; never scatter role checks across components. Preserve independent unverified financial feature/release gates pending acceptance.
4. Review and fix only real contract mismatches in existing Affiliate UI/services: Create/Approve ambiguous error reconciliation; Reactivate `reason`; `status_reason` rendering; published terms; null/empty application/customer fields; 409/422; CSV safe filename fallback. Do not refactor unrelated modules.
5. Add/update focused tests for Super Admin with missing/empty Affiliate permissions (allowed), other roles with/without each grant (granular), unverified role (denied), login+profile hydration, token/session race, role downgrade, 403/cache isolation, and changed contracts. Only use mock/fixture claims in tests, never fake claims in production.
6. Run repo-supported TypeScript, lint, format, focused tests, broad tests, and production build. Report actual results, not past Codex counts.
7. Prepare a **manual browser QA checklist** for valid staff grant combinations and real API flow. Do not claim browser QA was completed unless actually executed.
8. Update docs with a **dated addendum** rather than overwriting November 26's historical facts. Include blockers and exact targeted API verification requests (new disposable Create, new pending Approve) without sending them yourself unless explicitly authorized.

## Hard safety/quality constraints

- No new real SMS-triggering calls, bank transfers, payout Paid/Reject actions, destructive operations, or live create/approve retries by default.
- Do not expose/store any real token, customer email, phone, bank data, OTP, or raw private CSV. Previous tokens shared in chat should be rotated; do not copy them into source or docs.
- Do not fabricate permissions or trust client-controlled role labels. **The explicit centralized Super Admin role rule in ADR 12 is REQUIRED**, not an unauthorized override. Backend remains authoritative for 403; do not circumvent financial release safeguards.
- Preserve current worktree and release gates. No commit/push/merge/deploy unless user explicitly asks.
- No Storefront or separate Affiliate Panel implementation in this session; **finish Dashboard integration first**.
- Preserve existing coding standards and architecture, avoid overengineering.

## Final response format

1. **State recovered**: branch/worktree summary; relevant existing implementation discovered; any previous checkpoint.
2. **What was already complete**: cite source paths/files so the user knows no work was duplicated.
3. **Changes made**: precise filenames and rationale; no unexplained refactors.
4. **Quality gates**: actual commands/results and test counts.
5. **Remaining dependencies**: backend authorization consistency and non-Super Admin grants (not required for Super Admin), targeted Create/Approve live success, finance test data, browser acceptance, release config.
6. **Next precise browser QA steps**; clearly separate 'implemented', 'tested locally', 'verified live', and 'blocked'.

Start with repository recovery/audit, then continue with the smallest safe set of changes in the same session. Do not ask the user to resend what is already in the repo/docs. If critical data is genuinely absent, describe the exact gap and continue with everything possible.
