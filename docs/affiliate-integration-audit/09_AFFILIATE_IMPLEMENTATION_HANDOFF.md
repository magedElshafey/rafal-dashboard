# Rafal Affiliate Programme — Implementation Handoff (Dashboard + Storefront)

**Evidence date:** 2026-11-26  
**Read with:** `08_LIVE_AFFILIATE_API_SMOKE_RESULTS_2026-11-26.md` (source-of-truth manual smoke history); `10_BACKEND_FIXES_AND_IMPLEMENTATION_STATUS_2026-12-01.md` (**most recent status addendum**); `AFFILIATE_INTEGRATION_GUIDE.pdf` (backend guide dated 2026-11-24).  
**Role of this document:** A compact engineering contract for later Codex/engineer sessions. **Do not repeat the entire Postman smoke-test sequence.** This is API-level evidence, not completed browser QA or a production release sign-off.

> **CURRENT STATUS OVERRIDE — 2026-12-01 (LATEST PRODUCT DECISION):** This handoff records historical behavior from 2026-11-26. Backend reports Staff Create / Application Approve 500 errors fixed (new successful live responses **not yet captured**). Login and `GET /dashboard/auth/profile` now return `data.roles` and `data.permissions`. **Product rule:** a **verified** `Super Admin` role receives full Staff Dashboard access even when `data.permissions` omits `affiliates.*`; other staff roles require the corresponding explicit permission grants. The earlier guidance to disallow a Super Admin role override is **superseded**. Read `10_BACKEND_FIXES_AND_IMPLEMENTATION_STATUS_2026-12-01.md` and **`12_ADR_SUPER_ADMIN_AUTHORIZATION_2026-12-01.md`** before coding. The backend must enforce the same Super Admin rule; this enforcement is **not yet live-verified**. Historical failures remain evidence of past behavior. Never insert real tokens from chat into repo docs.

## Working agreement

**Learn → Analyze → Decide → Implement → Review → Document.** Start by comparing the existing implementation against the verified live contracts. Preserve existing modules and tests; apply focused fixes rather than rebuilding the Affiliate Dashboard. Unverified behaviors require targeted testing or backend confirmation, not invented defaults.

## Verified contracts to implement and test locally

### Settings

- `GET /api/v1/dashboard/affiliate-settings` can return `terms_page_id:null` and `terms_page:null` in an unconfigured state.
- `PUT` with null was rejected: `errors.terms_page_id` / `يرجى اختيار صفحة الشروط`; a published positive page ID (`9` in the test environment) saved and persisted.
- Settings `terms_page.title` was a **string**; `GET /dashboard/pages` titles are localized `{ ar, en }` objects. Distinct parsing/view models are appropriate.
- All six write fields: `enabled`, `customer_discount_percent`, `commission_percent`, `min_payout`, `applications_enabled`, `terms_page_id`.
- Latest observed test settings: `enabled:true`, `applications_enabled:true`, `customer_discount_percent:10`, `commission_percent:10`, `min_payout:100`, `terms_page_id:9`. **Page #9 contains placeholder terms**; review test-environment exposure and reset/replace before public release.

### Affiliate Management

- GET List: `{data: Affiliate[], meta:{current_page,last_page,per_page,total,totals:{pending,approved_unpaid,paid_this_month,open_requests:{count,amount}}}}`; money values are decimal strings, count is numeric. Status filters `active` and `suspended` and code search were tested with a real record; no-result behavior works.
- Generate code: `GET /dashboard/affiliates/generate-code?name=Test` returned `data.code:"TEST37"`; generation is not proof of reservation.
- Details: `GET /dashboard/affiliates/{id}` returns `bank:{beneficiary_name,iban_masked}`, `balances:{pending,approved,paid,open_request,available}`, `period:{from,to,orders_count,pending,approved,cancelled}`, `orders:[]`, `payouts:[]` in empty state; nullable user/application/bank/login/terms fields exist. Date range `from/to` reflected input.
- List `approved_unpaid` and Detail `balances.approved` are **different field paths**. Do not reuse one parser carelessly.
- Partial Edit succeeded and persisted. Suspend requires a reason. Reactivate **requires a reason** (`422` without it), and `status_reason` remains populated with the **reactivation** reason while `status:"active"`; follow-up GET confirmed persistence.
- CSV: `text/csv`, attachment filename, exact header `name,code,phone,email,source,status,orders,pending,approved_unpaid,paid`; filtered active export user-confirmed. Browser cross-origin download/header exposure remains to test.

### Customer Application (Storefront join page)

- `GET /api/v1/affiliate-program` is public with optional Customer Bearer Token. Eligible signed-in customer: `accepting:true`, `show_join_link:true`, `is_affiliate:false`, `my_application:null`. Staff token is **not** a customer session. Correct approved customer #33: `is_affiliate:true`, `show_join_link:false`, `my_application.status:"approved"`.
- Live `discount_percent` was a **number** (`10`) rather than the string shown in the guide example. Align parser to actual behavior or get backend standardization.
- `POST /api/v1/affiliate-program/applications` returns **programme state**, with the submitted request nested in `data.my_application`, e.g. `{id:1,status:"pending",rejection_reason:null,created_at}`. Do not assume response `data.application`.
- A second POST using the same customer token with changed body email was refused while the first request was pending. Identity is server-authenticated; the supplied application email is not proof of login identity.
- `show_join_link:true` was observed with pending **and** rejected application states. Use `my_application.status` to render pending/rejected and avoid showing a fresh form for an in-review application. Post-rejection resubmission remains untested.
- Application list: `meta.pending_count`, rows with possibly empty `name`. Application details: `customer.name:""`, `customer.account_email:null` observed; `email` may nevertheless be populated. Pending `proposed_code` was a string; after decision it was `null`. Support `suggested_code_unavailable` + optional message.
- Reject Application #3 with a reason: success; follow-up staff GET persisted `rejected`, reason, decided-by/date, and no affiliate ID. Customer #35 GET showed the rejected application and the same reason.
- Approve Application #1 and #2: **DO NOT consider their HTTP paths passing**. Both returned `500` yet persisted approved states linked to Affiliate #2/#3. A repeat approve #1 returned `409` because it had been decided. On 500/timeout, perform a safe GET/read-back before asking for retry.

## Original blockers / owner / acceptance evidence (historical snapshot — 2026-11-26)

| Priority | Owner | Blocker or remaining evidence | Completion criteria |
|---|---|---|---|
| **P0** | Backend | `AffiliateDetailResource.php:39` null `->value` exception on Staff Create and Application Approve after committed mutation | Valid success response on new disposable Create and Approve, no 500; read-back still consistent; error handling + SMS fields verified |
| **P0 (historical)** | Backend + Frontend | Authoritative effective staff permissions source had not been confirmed | **Updated:** verified login/profile `data.roles` and `data.permissions`; enforce Super Admin full access from verified role, explicit grants for other staff, with role/permission race tests (see docs 10 and 12) |
| **P1** | Frontend | Integrate verified contract changes, post-commit error reconciliation, reason dialogs, nullable fields | Focused tests green; browser QA including the **authorized Super Admin exception** and standard-role checks |
| **P1** | Browser QA | CSV filename/CORS, dialogs, search/filter, client-side 422 and 409 handling, i18n/RTL/accessibility | Manual browser acceptance recorded |
| **P1** | Backend / QA | Payouts have `total:0`, all balances zero, no affiliate panel login tested | Controlled approved-commission test data; read/draft/validation/payout-request/detail tests; terminal financial actions only when confirmed disposable/no transfer |
| **P1** | Storefront | Coupon apply/remove, checkout 409 totals, order attribution, discount/commission data | Targeted live storefront integration tests after implementation |
| **Release** | DevOps / project owner | Test page #9 placeholder; programme/application enabled; disclosed Customer token; verbose exception traces | Approved terms/config, credential revoked, no sensitive production error traces, cleanup/release approval |

## Known test data (IDs are **not** constants)

- Affiliate #1: staff-created, active after suspend/reactivate; code `RAFALT88`; `user_id:null`; zero balances.
- Application #1: approved, linked to Affiliate #2 / Customer #33; code `RAFALQA26`; correct Customer #33 recognized as affiliate.
- Application #2: approved, linked to Affiliate #3 / Customer #34; approval HTTP response failed 500.
- Application #3: rejected, linked to Customer #35, `affiliate_id:null`; dashboard and customer rejected states verified.
- Wrong customer token during troubleshooting belonged to Customer #36; resulting `is_affiliate:false` was not a backend linking bug.
- Payout records: none. Last observed settings: programme and applications enabled, published **test** terms page #9.

## Tests not to rerun routinely

Settings GET/PUT/null validation and persistence; static pages title shapes; list pagination and `meta.totals` shape; code generation; search and active/suspended filters; affiliate detail/period echo; partial Edit; Suspend/Reactivate reason persistence; CSV headers; eligible customer programme; create application / duplicate pending; application detail; approval **database persistence**; rejected application persistence/customer visibility; correct customer affiliate recognition. Evidence exists in `08_*`.

## Only the necessary next live tests

1. **After backend P0 fix:** Staff Create **once on a fresh disposable identity**, capture correct HTTP success and `{affiliate,sms_sent,sms_message}`. Then Approve **once on a new pending Application**, capture valid success and verify read-back. Do not reapprove #1/#2 or create duplicates blindly.
2. **When completing Dashboard:** one browser walkthrough of settings/list/details/application decisions/CSV using real API, plus role-aware access testing: verified Super Admin full access, non-Super Admin explicit grants, server-side 403 behavior, and token-switch isolation.
3. **When completing Storefront:** apply a real test affiliate code in cart; verify quote/place and error reconciliation; verify attributed order and commission lifecycle with disposable order data.
4. **When completing Affiliate Panel / Payouts:** use independent affiliate login/token, forced onboarding as applicable, approved commission (not a fabricated positive balance), and check payout read/write and staff-side details. Only trigger Paid/Reject after confirming no external money transfer and using specifically authorized disposable payout fixtures.
5. **Before deployment:** replace test terms content, review feature flags, revoke exposed token, verify SMS and error trace policies, and clean up disposable records per environment policy.

## Original Codex instruction (HISTORICAL; superseded by docs 10, 11 and 12)

> Historical prompt (do not follow for authorization): read 08/09, avoid repeating Postman work, preserve existing modules, run focused checks and no deploy. **For current authorization policy and Codex execution use docs 10, 11, and 12; old generic fail-closed guidance is superseded for verified Super Admin only.**

**Status:** Useful manual integration evidence captured; not a production acceptance sign-off.
