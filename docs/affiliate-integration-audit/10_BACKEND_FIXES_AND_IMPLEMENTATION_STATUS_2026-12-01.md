# Rafal Affiliate — Backend Fixes, Permission Contract & Implementation Status

**Status date:** 2026-12-01  
**Document role:** Current-state addendum to `08_LIVE_AFFILIATE_API_SMOKE_RESULTS_2026-11-26.md` and `09_AFFILIATE_IMPLEMENTATION_HANDOFF.md`.  
**Reading order:** 08 (historical evidence) → 09 (historical implementation contract) → **10 (current status)** → **12 (authoritative product ADR for Super Admin)** → 11 (Codex new-session runbook).

> **Evidence discipline:** The November 26 Postman observations stay unchanged. The statements below distinguish **actual response payloads supplied on December 1**, **the user's report of backend fixes**, and **frontend/browser behavior not yet verified**. Do not silently change historical FAIL entries to PASS.

## 1 — Changes since November 26

| Item | Evidence now | Current classification | Next evidence needed |
|---|---|---|---|
| Source for effective staff permissions | User supplied login and profile JSON, both including `data.permissions` (string array) | **Response contract verified** | Frontend hydration and live refresh tests |
| Super Admin missing `affiliates.*` entries | Four Affiliate grants absent from sampled login/profile permissions | **Expected under NEW product rule: verified `Super Admin` has full access regardless of permissions list** | Verify frontend role-aware access and **backend-side Super Admin authorization**; non-Super Admin staff still need explicit Affiliate grants |
| Staff Create HTTP 500 | User reports Backend corrected previous error | **Reported fixed; live 2xx not reverified** | One new disposable Staff Create, successful response + read-back |
| Application Approve HTTP 500 | User reports Backend corrected previous error | **Reported fixed; live 2xx not reverified** | One new pending disposable application, successful Approve + read-back |
| Payouts with nonzero data | No new tests/results | **Unverified** | Controlled approved commission & payout fixtures; no external transfer |
| Dashboard browser flows | No new browser run evidenced | **Unverified** | Permission-gated real API browser walkthrough |
| Storefront & Affiliate Panel | No change in current implementation scope | **Separate later phase** | Dedicated implementation and QA |

## 2 — Updated staff authentication response contract

### Login

`POST /api/v1/dashboard/auth/login` (existing endpoint; validate actual routing in repository).

Response includes:

```json
{
  "success": true,
  "data": {
    "admin": { "id": 1, "name": "Super Admin", "roles": ["Super Admin"] },
    "token": "<REDACTED>",
    "roles": ["Super Admin"],
    "permissions": ["orders.view", "settings.view"]
  }
}
```

**The permissions above are sanitized illustrative members of the supplied response, not the full sample or a statement that only these two grants exist.** The real backend payload supplied by the user included many general admin permissions but no `affiliates.*` entries. Do not commit actual admin email, tokens, or credentials.

### Current staff profile

`GET /api/v1/dashboard/auth/profile` includes `data.admin`, `data.roles`, and `data.permissions`; the admin object can contain `warehouses`. This is the **refetchable authoritative effective-permissions source** for this integration.

### Required Affiliate permission strings

```text
affiliates.view
affiliates.manage
affiliates.settings.manage
affiliates.payouts.process
```

**Current product decision (2026-12-01):** These four exact strings are required for **non-Super Admin** staff as applicable. Their absence in sampled **Super Admin** `permissions` is **not a blocker** because a verified Backend-supplied `Super Admin` role authorizes all Staff Dashboard actions without checking the permissions array. This is an **intentional centralized role rule**, not a temporary hardcoded bypass or synthetic permission injection. Never derive that role from client-controlled values. Backend must enforce the same rule on every protected endpoint; server-side acceptance still needs verification. See `12_ADR_SUPER_ADMIN_AUTHORIZATION_2026-12-01.md`.

## 3 — Authentication integration acceptance criteria (new Super Admin policy)

1. Inspect existing Auth Store, login mutation, profile refetch and reported `setVerifiedPermissions(expectedToken, permissions)` seam; **reuse verified existing work**. Implement the smallest central role-aware authorization policy, not per-component checks.
2. Read **both** `data.roles` and `data.permissions` from authenticated Login and Profile responses. Bind both to the same current session/token and handle profile refresh. Treat unverified/absent **roles** as **deny**, even if stale permissions or the last session said `Super Admin`.
3. **Verified `Super Admin` → allow all Staff Dashboard actions**, including Affiliate settings/manage/payout processing at the **UI-authorization layer** without requiring matching strings in `data.permissions`. The existing financial **release/acceptance safety gates remain independent**; this role rule must not override an unapproved financial operation or safety lock.
4. **Verified non-Super Admin staff → require exact permission string** per route/action (`affiliates.view`, `affiliates.manage`, `affiliates.settings.manage`, `affiliates.payouts.process`). A missing or empty permissions list never grants those users access; no role-name guessing or synthetic grants.
5. On logout, token switch, login switch, failed refresh, 401/403 or session change: clear/replace obsolete roles and permissions and protected Affiliate cache. A late Profile response from session A must not elevate session B. Explicit Backend 403 always wins; do not suppress 403 due to the `Super Admin` label.
6. Test verified Super Admin with no Affiliate grants, Super Admin with an empty permissions array, non-Super Admin with specific grants, non-Super Admin without grants, unknown roles, login/profile role changes, stale refresh races, 401/403 and cache isolation. **Live browser and server-side role enforcement remain outstanding**.

**Policy precedence:** `12_ADR_SUPER_ADMIN_AUTHORIZATION_2026-12-01.md` supersedes any older text in docs 08/09 that forbids a Super Admin override. Do not alter the dated November 26 Postman evidence.

## 4 — Create and Approve 500: resolved-report vs verified-response

**November 26 historical behavior:**
- Staff Create returned 500 from `AffiliateDetailResource.php:39` but Affiliate #1 persisted.
- Approve Applications #1/#2 returned 500 but were approved and linked to Affiliate #2/#3; retrying #1 returned 409.

**December 1 update:** User reports these Backend failures were fixed; **no new successful response body/status is included yet**. Continue treating the old evidence as history, not a current repro or a confirmed live fix.

**Targeted verification, once authorized and with new disposable identities only:**
- Staff Create: valid success status/body including expected affiliate and SMS result fields, no 500, GET read-back. Avoid generating duplicate accounts or resending SMS.
- Application Approve: one new pending Application only; check success payload and GET read-back. Never reapprove Applications #1/#2.
- Confirm actual SMS status independently if needed; never infer delivery from message text.
- Frontend must still reconcile ambiguous timeouts/5xx via safe GET before allowing manual retry; do not add blind mutation retries even after the fix.

## 5 — Previous live API findings still binding for frontend

- GET Settings allows null terms page; PUT requires published terms page ID. `terms_page.title` string in Settings, `{ar,en}` in Static Pages.
- Decimal money comes as strings in Affiliate List/Detail; `meta.totals.open_requests` is `{count:number, amount:string}`; endpoint-specific `approved_unpaid` vs `balances.approved` paths.
- Reactivate requires `reason` and **active** Affiliate can retain non-null `status_reason` containing reactivation reason.
- Application records can have empty customer name, null account email, proposed_code null after decision; customer application submission returns programme state at `data.my_application`.
- `show_join_link` may be true even with pending/rejected application; render join-state based on `my_application.status`.
- Staff token != customer token != independent affiliate token.
- CSV export observed in Postman, but browser filename/CORS still unverified.
- Do not hardcode test entity IDs or use their personal contact values as fixtures.

## 6 — Codex continuity and known last reported implementation

**These are earlier Codex reports, not independently verified in the current repository. Check before changing code.**

- Affiliate Dashboard screens/services/adapters implemented for settings, affiliates, applications, payouts, financial histories, order attribution, and exact permission gates.
- Auth Store reportedly has a token-bound verified-permissions seam (`setVerifiedPermissions`); at that point there was **no authoritative backend response source**. The latest Backend change supplies the response source, so the likely remaining task is to **wire** it into real login/profile flows, not rewrite authorization.
- Recent targeted patches reportedly added auth-boundary Affiliate cache eviction, payout financial mutation in-flight locks, and generator request race/abort handling.
- Previously reported checks: 484 tests/49 files in a broad run, then 123 tests/14 files for targeted patches; TS/lint/format/build passed at the time. **Do not report these as current green checks without running them.**
- Previously, Affiliate authorization and financial-action gates were kept closed pending backend grant hydration. **Update:** after verifying current Backend-sourced `Super Admin` roles, UI authorization may grant full access even without `affiliates.*` permissions; non-Super Admin staff still require grants. Financial **acceptance/release** safeguards, live browser checks and server 403 must remain in force.
- No commit/push/deploy was requested. Preserve worktree and unrelated changes.

## 7 — Next execution plan (Dashboard only)

1. **Inspect/recover local state** — working tree, branch, recent commits, pending diffs, docs 07–12, existing Auth Store / query boundaries, Affiliate UI/services, tests. Do not reset/stash/clean or overwrite.
2. **Gap analysis** — compare current implementation to evidence in 08–10; list exact differences and already-complete items. Avoid building a second implementation.
3. **Focused implementation** — wire **`data.roles` and `data.permissions`** from login/profile into centralized role-aware checks; guarded async refresh and logout/token-switch; fix only real Affiliate UI contract mismatches. Preserve financial release gates.
4. **Review / tests** — focused auth/permission tests + contract/Reactivate/error reconciliation tests; TS, lint, existing test suite, formatting, build; inspect current outcomes.
5. **Browser QA** — real approved environment using available test records, with permission-gated flows and safe read-only reconciliation; no blind live financial mutation or real SMS.
6. **Documentation & handoff** — dated addendum with files changed, new verified results, remaining **non-Super Admin** grants and server enforcement, financial gaps, and an exact reproducible browser QA checklist.

**Scope:** Finish **Staff Dashboard Affiliate integration first**. Storefront Affiliate code / application join experience and independent Affiliate Panel are later phases. Do not silently expand this Codex session into a full Storefront/Panel build.

## 8 — Remaining security/release checks

- A Customer token and later a Staff Login token were exposed in previous shared response text; **revocation/rotation not confirmed**. Do not repeat or store them; request rotation through proper account/Backend controls.
- Published terms page #9 contains placeholder text, and latest observed test configuration had `enabled:true`, `applications_enabled:true` — confirm exposure before public release.
- Payout balances and list were zero at last live read; staff Paid/Reject mutations **not verified**. No claim of a real transfer, no double submits, and no financial release approval based on UI tests alone.
- Browser CORS/CSV download, responsive/i18n/RTL/accessibility, stale permission cache, and restricted-role 403 behavior remain to be accepted.

**Bottom line (updated product rule):** Implementation may proceed now using Backend-sourced **`data.roles` + `data.permissions`**. A verified `Super Admin` is authorized without Affiliate grants; other staff need exact grants. Final release still requires backend role/permission enforcement, targeted browser/critical-flow checks, Create/Approve success-response verification, and separate financial acceptance. See ADR 12.
