# Rafal — Affiliate Programme: Live Manual API Smoke Test Evidence

**Report ID:** RAFAL-AFF-LIVE-2026-11-26  
**Date of observed tests:** 2026-11-26  
**Purpose:** Preserve the actual Postman findings for Dashboard, Storefront Join Programme, and future Affiliate Panel integrations **without repeating the entire smoke-test exercise**.  
**Suggested repository path:** `docs/affiliate-integration-audit/08_LIVE_AFFILIATE_API_SMOKE_RESULTS_2026-11-26.md`  
**Related documents:** `07_BACKEND_HANDOFF.md`, `AFFILIATE_INTEGRATION_GUIDE.pdf` (backend version 2026-11-24), the project Postman collection.  
**API base path:** `/api/v1` (host/environment name was not recorded).  
**Evidence source:** Responses, requests, and screenshots exchanged during live, user-executed manual Postman testing. This report is **not** a claim of automated browser, unit, or production testing.

> **SECURITY / PRIVACY:** All customer phone numbers, email addresses, tokens, passwords, OTPs, and bank details have been excluded or anonymized. One customer auth token was inadvertently shared during testing; its revocation is **recommended and not confirmed**. Do not paste or commit raw Postman responses containing live credentials or customer PII.

## 0. Executive verdict — what can be reused

- **LIVE-VERIFIED (scoped):** Affiliate Settings read/write and persistence; static pages; affiliate list, search, active/suspended filters, generation, details and date-range response, edit and persistence, suspend/reactivate and persistence; CSV export (empty and filtered active record); customer programme eligibility; application submission, duplicate-pending prevention, application list/details, approval persistence, rejection persistence, customer-facing rejection status, and correct-customer affiliate recognition.
- **BACKEND BLOCKER — P0:** `POST /dashboard/affiliates` and `POST /dashboard/affiliate-applications/{id}/approve` can **persist the intended mutation but respond HTTP 500** with `Attempt to read property "value" on null` from `AffiliateDetailResource.php:39`. The client cannot treat a 500 as proof that creation/approval failed; do **not** blindly retry. Approval retry on an already-decided application returned **409**.
- **NOT YET LIVE-VERIFIED:** Successful Create/Approve HTTP response contracts (including `sms_sent`), SMS delivery, affiliate panel login/onboarding, payout records/decisions, actual commissions and order attribution, financial totals with nonzero balances, staff effective-grant hydration, restricted-role behavior, full browser QA, and storefront coupon/checkout behavior.
- **CURRENT TEST-ENVIRONMENT STATE at last observation:** Affiliate programme `enabled: true`; `applications_enabled: true`; `terms_page_id: 9` (published **placeholder** page); discounts/commission `10% / 10%`; `min_payout: 100`. Test accounts and affiliate records exist. **Do not assume this is an acceptable public-release configuration.**

### Evidence interpretation key

| Label | Meaning |
|---|---|
| `PASS — live` | Request and expected response/field values observed in Postman. For writes, persistence is only asserted when an additional GET read-back was performed. |
| `PASS — partial` | The observed portion passed; a related effect (e.g., real filtering math, SMS, availability, frontend UI) was not demonstrated. |
| `FAIL — backend` | Real backend behavior contradicts a usable contract / returns a server exception. |
| `BLOCKED / NOT TESTED` | No live evidence yet; not synonymous with a defect. |

**HTTP status discipline:** Most pasted success JSON bodies did **not** include the numeric HTTP status. They prove a `success: true` response, **not** a verified HTTP 200/201. Explicit numeric statuses below were observed or reported: CSV `200`, reactivate missing reason `422`, create `500`, approval `500`, second approval attempt `409`. The duplicate-application error was observed without its HTTP status.

---

## 1. Observed endpoint/test coverage ledger

All Dashboard paths below are relative to `/api/v1/dashboard`; Customer paths are relative to `/api/v1`.

| ID | Method and path | Observed outcome | Coverage |
|---|---|---|---|
| CFG-01 | GET `/dashboard/affiliate-settings` | Initial six fields returned; both `terms_page_id` and `terms_page` were `null`. | PASS — live |
| CFG-02 | PUT `/dashboard/affiliate-settings` (`terms_page_id: null`) | Rejected: `errors.terms_page_id: ["يرجى اختيار صفحة الشروط"]`. Numeric status not captured. | PASS — validation observed |
| CFG-03 | GET `/dashboard/affiliate-settings` after CFG-02 | All settings unchanged. | PASS — persistence check |
| PAGE-01 | GET `/dashboard/pages?page=1` | `meta.total: 9`, `per_page: 15`; page #9 published. Page list titles are localized `{ar,en}`. | PASS — live |
| CFG-04 | PUT `/dashboard/affiliate-settings` (`terms_page_id: 9`) | Success; `terms_page` object returned. | PASS — live |
| CFG-05 | GET `/dashboard/affiliate-settings` after CFG-04 | `terms_page_id: 9` persisted; remaining values unchanged. | PASS — read-back |
| CFG-06 | PUT `/dashboard/affiliate-settings` (`enabled: true`, `applications_enabled: true`) | Success, programme enabled in test environment; published page #9 retained. | PASS — live (no later read-back) |
| AFF-01 | GET `/dashboard/affiliates?page=1&per_page=25` | Initially `data: []`, `total: 0`; `meta.totals` correctly shaped. | PASS — empty state |
| AFF-02 | GET `/dashboard/affiliates/generate-code?name=Test` | `data.code: "TEST37"`. Generation alone **does not prove reservation**. | PASS — live |
| AFF-03 | POST `/dashboard/affiliates` | HTTP `500`, `AffiliateDetailResource.php:39` null-property exception. **Record was created**. | FAIL — backend response |
| AFF-04 | GET `/dashboard/affiliates?page=1&per_page=25` after AFF-03 | Affiliate #1 exists, generated code `RAFALT88`, source `staff`, status `active`, count `1`. | PASS — persisted despite 500 |
| AFF-05 | GET `/dashboard/affiliates/1` | Full detail, nullable fields, financial string balances, empty orders/payouts. | PASS — live |
| AFF-06 | GET `/dashboard/affiliates/1?from=2026-11-01&to=2026-11-26` | `period.from/to` echoed date range; count and money zero. | PASS — parsing only, not nonzero financial math |
| AFF-07 | PUT `/dashboard/affiliates/1` with `account_handle` only | `account_handle: "rafal_test_updated"`, unchanged code/status. | PASS — partial write |
| AFF-08 | GET `/dashboard/affiliates/1` after edit | Updated handle persisted. | PASS — read-back |
| AFF-09 | POST `/dashboard/affiliates/1/suspend` with a reason | Status `suspended`, reason persisted in response. | PASS — live |
| AFF-10 | GET `/dashboard/affiliates/1` | Suspended status + reason persisted. | PASS — read-back |
| AFF-11 | POST `/dashboard/affiliates/1/reactivate` without body | HTTP `422` with `errors.reason: ["يرجى كتابة السبب"]`. | PASS — required-field validation |
| AFF-12 | POST `/dashboard/affiliates/1/reactivate` with reason | Status `active`; `status_reason` is **reactivation reason**, not `null`. | PASS — live |
| AFF-13 | GET `/dashboard/affiliates/1` | Reactivated state and reason persisted. | PASS — read-back |
| AFF-14 | GET `/dashboard/affiliates?...&status=active` / `status=suspended` | Active returned affiliate #1/`total:1`; suspended returned empty/`total:0`. | PASS — filter on actual record |
| AFF-15 | GET `/dashboard/affiliates?...&search=RAFALT88` and `search=NONEXISTENT999` | Code match returned #1/`total:1`; no-result returned `[]`/`total:0`. | PASS — code search and empty result |
| AFF-16 | GET `/dashboard/affiliates/export` | HTTP `200`; CSV MIME and attachment header; 10-column CSV header even without records. | PASS — live transport and header |
| AFF-17 | GET `/dashboard/affiliates/export?status=active` | User confirmed CSV export works with active record. Full row/status details not retained in sanitized evidence. | PASS — user-verified, partial |
| APP-01 | GET `/affiliate-program` using staff token | `accepting:true`, `show_join_link:false`, `is_affiliate:false`, `my_application:null`. | PASS — context observed; not a customer-auth test |
| APP-02 | GET `/affiliate-program` using eligible customer token | `accepting:true`, `show_join_link:true`, `is_affiliate:false`, `my_application:null`. | PASS — eligible customer |
| APP-03 | POST `/affiliate-program/applications` as customer #33 | Success; `data.my_application: {id:1,status:"pending"...}`. | PASS — live submission |
| APP-04 | POST applications again under **same customer identity**, with a different email | Rejected: `لديك طلب قيد المراجعة بالفعل`. | PASS — duplicate pending rule observed |
| APP-05 | GET `/dashboard/affiliate-applications?page=1&per_page=25&status=pending` | Application #1 listed; `meta.total:1`, `meta.pending_count:1`. Previously empty list also passed. | PASS — live list |
| APP-06 | GET `/dashboard/affiliate-applications/1` | Pending detail includes customer, suggested/proposed code, null decision fields. | PASS — live detail |
| APP-07 | POST `/dashboard/affiliate-applications/1/approve` with code `RAFALQA26` | First attempt returned `500` (reported); subsequent GET proved approved/persisted as Affiliate #2. | FAIL — backend response; mutation succeeded |
| APP-08 | Repeat POST approve #1 | HTTP `409`, already processed. **This is not evidence the first attempt failed.** | PASS — terminal conflict observed |
| APP-09 | GET `/dashboard/affiliate-applications/1` | `approved`, `affiliate_id:2`, `decided_by:"Super Admin"`, `decided_at` populated. | PASS — read-back |
| APP-10 | POST approve a second test Application #2 | HTTP `500` with same `AffiliateDetailResource.php:39` exception (screenshot evidence); mutation persisted. | FAIL — backend response |
| APP-11 | GET `/dashboard/affiliate-applications/2` | `approved`, `affiliate_id:3`, decision metadata populated. | PASS — read-back |
| APP-12 | POST `/affiliate-program/applications` as customer #35 | New Application #3, pending, no rejection reason. | PASS — live submission |
| APP-13 | GET `/dashboard/affiliate-applications/3` | Pending, `affiliate_id:null`, null decision fields, suggested code available. | PASS — live detail |
| APP-14 | POST `/dashboard/affiliate-applications/3/reject` with reason | Success, status `rejected`, reason and decision metadata returned, no affiliate_id. | PASS — live response |
| APP-15 | GET `/dashboard/affiliate-applications/3` | Rejection fields and `affiliate_id:null` persisted. | PASS — read-back |
| APP-16 | GET `/affiliate-program` under customer #35 token | `my_application.id:3`, `status:"rejected"`, reason visible to customer, `is_affiliate:false`. | PASS — customer-visible rejection |
| APP-17 | GET `/affiliate-program` with an **incorrect customer identity** | `is_affiliate:false`, `my_application:null`; later OTP verify identified different customer #36. | NOT A BUG — wrong-account test |
| APP-18 | GET `/affiliate-program` under the **correct customer #33** | `is_affiliate:true`, `show_join_link:false`, `my_application:{id:1,status:"approved"}`. | PASS — customer recognition |
| PAY-01 | GET `/dashboard/affiliate-payouts?page=1&per_page=25&status=pending` | Empty array, valid page meta, zero total. | PASS — empty state only |
| PAY-02 | GET `/dashboard/affiliate-payouts?page=1&per_page=25` | Empty for **all statuses**, `meta.total:0`. | PASS — empty state only |

**Not run:** Staff payout detail, staff payout paid/reject mutations, affiliate panel login/forced password change/terms, affiliate-side payout request, affiliate-side bank details, commission lifecycle, storefront coupon/checkout and attributed orders, reset password/SMS, granular permissions, paginated histories with actual rows, browser-level CORS/download.

---

## 2. Verified live response shapes (PII-safe examples)

All examples below are **sanitized/minimal extracts of responses actually observed**, not substitutes for full backend schema types. Do not assume that omitted fields are absent from the real API.

### 2.1 Settings, static pages, and actual configuration

**Initial GET before selecting terms page:**

```json
{
  "success": true,
  "data": {
    "enabled": false,
    "customer_discount_percent": 10,
    "commission_percent": 10,
    "min_payout": 100,
    "applications_enabled": false,
    "terms_page_id": null,
    "terms_page": null
  }
}
```

**PUT with `terms_page_id: null` failed validation** despite valid initial GET. Follow-up GET confirmed no settings changed:

```json
{
  "success": false,
  "message": "يرجى اختيار صفحة الشروط",
  "errors": { "terms_page_id": ["يرجى اختيار صفحة الشروط"] }
}
```

`GET /dashboard/pages?page=1` listed nine static pages (`meta: {current_page:1,last_page:1,per_page:15,total:9}`). Published page IDs: `3,4,5,6,9`. Page #9 is `affiliate-program-terms`, `is_published:true`, `is_system:false`; its content remains **test placeholder text**. **Static Page titles are localized:** `{ "ar": "…", "en": "…" }`.

**Valid PUT with `terms_page_id: 9` succeeded; GET read-back matched:**

```json
{
  "enabled": false,
  "customer_discount_percent": 10,
  "commission_percent": 10,
  "min_payout": 100,
  "applications_enabled": false,
  "terms_page_id": 9,
  "terms_page": {
    "id": 9,
    "slug": "affiliate-program-terms",
    "title": "شروط وأحكام برنامج التسويق بالعمولة",
    "is_published": true
  }
}
```

A subsequent PUT enabled the programme and applications. **Latest observed values:** `enabled:true`, `applications_enabled:true`, `terms_page_id:9`, other numeric settings unchanged. Importantly, the **settings `terms_page.title` is a string**, unlike the static-pages list title object.

**Implementation contract:** GET tolerates a never-configured `terms_page_id:null`; PUT requires an existing published page ID. Read-only unconfigured state must render, but save must validate the page. Do not silently replace null with ID 9 or any default. The earlier null state cannot necessarily be restored by PUT.

### 2.2 Affiliate list and financial totals

Before creation: `data:[]`, meta `total:0`, `current_page:1,last_page:1,per_page:25`. After the staff-create 500, GET returned a real record:

```json
{
  "data": [
    {
      "id": 1,
      "name": "Rafal Test Affiliate",
      "code": "RAFALT88",
      "source": "staff",
      "status": "active",
      "orders_count": 0,
      "pending": "0.00",
      "approved_unpaid": "0.00",
      "paid": "0.00",
      "created_at": "2026-11-26T16:32:39+03:00"
    }
  ],
  "meta": {
    "current_page": 1,
    "last_page": 1,
    "per_page": 25,
    "total": 1,
    "totals": {
      "pending": "0.00",
      "approved_unpaid": "0.00",
      "paid_this_month": "0.00",
      "open_requests": { "count": 0, "amount": "0.00" }
    }
  }
}
```

`GET /dashboard/affiliates/generate-code?name=Test` returned `{success:true, data:{code:"TEST37"}}`. Generated code was formatted correctly; reservation/uniqueness **at later Create time is not proven by this GET alone**.

Status filters were checked on affiliate #1 **after reactivation**: `status=active` returned one matching active row, `status=suspended` returned `[]`, both with consistent pagination and `meta.totals`. Search `RAFALT88` returned #1; `NONEXISTENT999` returned empty. **Totals changing under filters with nonzero balances is untested** because all amounts were `0.00`.

### 2.3 Affiliate details and history

`GET /dashboard/affiliates/1` returned:

```json
{
  "id": 1,
  "code": "RAFALT88",
  "platform": "instagram",
  "account_handle": "rafal_test_updated",
  "status": "active",
  "status_reason": "إعادة تفعيل الحساب التجريبي بعد الانتهاء من اختبار التعليق",
  "source": "staff",
  "application_id": null,
  "user_id": null,
  "last_login_at": null,
  "terms_accepted_at": null,
  "bank": { "beneficiary_name": null, "iban_masked": null },
  "balances": {
    "pending": "0.00", "approved": "0.00", "paid": "0.00",
    "open_request": "0.00", "available": "0.00"
  },
  "period": {
    "from": null, "to": null, "orders_count": 0,
    "pending": "0.00", "approved": "0.00", "cancelled": "0.00"
  },
  "orders": [],
  "payouts": []
}
```

With `?from=2026-11-01&to=2026-11-26`, the `period.from` and `period.to` echoed those values, and history arrays stayed empty. This proves query acceptance/serialization, **not** accurate date filtering over nonzero data. Detail balance `balances.approved` and list `approved_unpaid` are endpoint-specific keys; do not blindly rename one across all contexts. **Bank data can be nullable and only masked IBAN was in this detail shape.**

Affiliate #2, created from Application #1 approval, independently returned `status:"active"`, `source:"application"`, `application_id:1`, `user_id:33`, `terms_accepted_at` populated, balances all zero. The identity chain `Customer #33 → Application #1 → Affiliate #2` is verified.

### 2.4 Edit, suspend, reactivate

- `PUT /dashboard/affiliates/1` with **only** `{ "account_handle": "rafal_test_updated" }` succeeded; follow-up GET persisted the change, leaving code/status untouched.
- `POST /dashboard/affiliates/1/suspend` with `{ "reason": "تعليق مؤقت لحساب اختباري أثناء اختبار لوحة التحكم" }` succeeded; subsequent GET showed `status:"suspended"` and the reason.
- `POST /dashboard/affiliates/1/reactivate` with no body returned **HTTP 422**:

  ```json
  { "success": false, "message": "يرجى كتابة السبب", "errors": { "reason": ["يرجى كتابة السبب"] } }
  ```

- Reactivate with `{ "reason": "إعادة تفعيل الحساب التجريبي بعد الانتهاء من اختبار التعليق" }` succeeded; follow-up GET confirmed `status:"active"` **and a non-null `status_reason` equal to the reactivation reason**. Do not label this text as an active suspension reason in UI.
- Neither status transition was tested in a storefront checkout; operational effect on code acceptance is still unverified.

### 2.5 CSV export

- `GET /dashboard/affiliates/export`: screenshot showed HTTP **200**, `Content-Type: text/csv; charset=UTF-8`, `Content-Disposition: attachment` with timestamped filename (`affiliates-YYYYMMDD-HHMMSS.csv`), nonempty download (~801 bytes in the empty-list case).
- Verified exact CSV header: `name,code,phone,email,source,status,orders,pending,approved_unpaid,paid`.
- `GET /dashboard/affiliates/export?status=active` was later user-confirmed working with the test affiliate. Full sanitized row comparison was **not captured**.
- Browser `Content-Disposition` access, cross-origin header exposure, fallback filename, and File/Blob download not yet browser-tested. Postman showing the header does **not** prove JavaScript can read it cross-origin. Screenshot showed `Access-Control-Allow-Origin: *`; `Access-Control-Expose-Headers` was not observed in shown headers — verify actual browser behavior before creating a backend CORS ticket.

### 2.6 Customer affiliate programme — identity-dependent behavior

`GET /api/v1/affiliate-program` returns a common envelope and a programme-state object:

| Identity / lifecycle | `accepting` | `show_join_link` | `is_affiliate` | `my_application` |
|---|---|---|---|---|
| Staff token (not a customer session) | `true` | `false` | `false` | `null` |
| Eligible customer before applying | `true` | `true` | `false` | `null` |
| Customer #33 immediately after submission | `true` | `true` | `false` | `{id:1,status:"pending",...}` |
| Customer #35 after rejection | `true` | `true` | `false` | `{id:3,status:"rejected",rejection_reason:...}` |
| Correct customer #33 after approved application | `true` | `false` | `true` | `{id:1,status:"approved",...}` |

The actual observed `discount_percent` was **numeric `10`** (the integration guide sample depicts a decimal string); a Storefront parser must accept the live type, or the backend should standardize the response. `terms_page` metadata had `id, slug, title`.

**Important identity investigation:** An earlier attempt to verify approved customer #33 returned `is_affiliate:false` because the session belonged to another customer. OTP verification revealed **customer ID #36**, not #33. Correct-login GET later returned `is_affiliate:true` for #33. This is **not** evidence of an account-linking defect. The application email field is not an identity guarantee; `customer.account_email` was observed `null`.

**UI rule:** `show_join_link:true` does **not** imply that a pending customer should see an empty form; use `my_application.status` to show pending/rejected screens. After rejection, the guide describes a reapply action, but a second submission **after rejection** was not tested.

### 2.7 Customer application submission and duplicate prevention

Verified sanitized submission shape (the `email` placeholder must be replaced with a controlled customer-test address):

```json
{
  "email": "<controlled-test-email>",
  "platform": "instagram",
  "account_handle": "@rafal_test_customer",
  "followers_range": "1k_10k",
  "other_accounts": [],
  "promotion_plan": "Test application for Rafal affiliate dashboard integration",
  "suggested_code": "RAFALQA26",
  "terms_accepted": true
}
```

Success returned **programme state**, not a bare application record:

```json
{
  "success": true,
  "data": {
    "accepting": true,
    "show_join_link": true,
    "is_affiliate": false,
    "discount_percent": 10,
    "terms_page": { "id": 9, "slug": "affiliate-program-terms", "title": "شروط وأحكام برنامج التسويق بالعمولة" },
    "my_application": {
      "id": 1, "status": "pending", "rejection_reason": null,
      "created_at": "2026-11-26T17:23:24+03:00"
    }
  }
}
```

A second submission using the **same Customer Token** but a different `email` was refused: `{ "success":false, "message":"لديك طلب قيد المراجعة بالفعل" }`. Thus, changing the submitted email **did not** bypass the pending-application rule. No definitive conclusion about persistence across logout/login or all identity mechanisms was tested.

### 2.8 Dashboard applications — list and details

With `GET /dashboard/affiliate-applications?page=1&per_page=25&status=pending`, a real pending record appeared with `meta.total:1`, `meta.pending_count:1`. Actual list item shape included `id`, `name`, `phone`, `platform`, `followers_range`, `status`, `created_at`. **`name` was `""` (empty string) for test customers**, not always a useful display label.

Details for a pending application had:

```json
{
  "id": 1,
  "status": "pending",
  "customer": {
    "id": 33, "name": "", "account_email": null,
    "customer_since": "2026-11-26T17:20:55+03:00", "orders_count": 0
  },
  "email": "<application-submitted-email>",
  "platform": "instagram",
  "account_handle": "@rafal_test_customer",
  "followers_range": "1k_10k",
  "other_accounts": [],
  "promotion_plan": "Test application for Rafal affiliate dashboard integration",
  "suggested_code": "RAFALQA26",
  "terms_page_id": 9,
  "terms_accepted_at": "2026-11-26T17:23:24+03:00",
  "rejection_reason": null,
  "decided_by": null,
  "decided_at": null,
  "affiliate_id": null,
  "proposed_code": "RAFALQA26",
  "suggested_code_unavailable": false,
  "suggested_code_message": null
}
```

The full response also included `customer.phone` and `created_at`; this extract omits personal contact details. `suggested_code_unavailable:false` means availability **at detail-read time only**. `proposed_code` became `null` after a decision (both approved and rejected observations). Code must be validated on approval rather than assumed reserved.

### 2.9 Approval — **confirmed persisted despite HTTP 500**

- Application #1: POST `/dashboard/affiliate-applications/1/approve` with `{ "code":"RAFALQA26" }` returned **500** on the first attempt (user reported). A repeat returned **409** with the already-processed message `تمت معالجة هذا الطلب من مستخدم آخر`.
- GET `/dashboard/affiliate-applications/1` afterwards returned `status:"approved"`, `affiliate_id:2`, `decided_by:"Super Admin"`, `decided_at:"2026-11-26T17:28:00+03:00"`. Affiliate #2 detail confirmed `application_id:1`, `user_id:33`, code `RAFALQA26` and active status.
- Application #2: a separate POST approve returned **500** with the same `AffiliateDetailResource.php:39` error (screenshot evidence). Subsequent GET returned `status:"approved"`, `affiliate_id:3`, `decided_by:"Super Admin"`, `decided_at:"2026-11-26T17:33:46+03:00"`.
- **Implication:** both approvals persisted; neither proved the intended success-response shape `{ affiliate, sms_sent, sms_message }` or whether a welcome SMS was delivered. `409` on retry was consistent with the prior mutation already being recorded.

**Backend exception evidence (observed at staff Create and application Approve):**

```text
ErrorException: Attempt to read property "value" on null
app/Http/Resources/Dashboard/AffiliateDetailResource.php:39
```

One trace also passed through `AffiliateController@store` / `withSms`, and appeared during response rendering. **Do not assert which exact model property was null without seeing the PHP at line 39**. Failure must be fixed on the backend, not papered over by the frontend.

**Safe client behavior:** On timeout/500 after a potentially committed Create/Approve request, show an ambiguous-result notice and **refetch** the relevant list/detail (and/or search by unique code) before suggesting any manual retry. A retry should not be automatic. Consider backend transaction/serialization ordering and idempotency/reconciliation.

### 2.10 Rejection — end-to-end verified (API level)

Application #3 was submitted by separate customer #35, `pending` with no previous decision. Staff detail confirmed `affiliate_id:null`, `decided_by:null`, `decided_at:null`.

`POST /dashboard/affiliate-applications/3/reject`:

```json
{
  "reason": "تم رفض الطلب لأغراض اختبار نظام التسويق بالعمولة فقط"
}
```

returned success, `status:"rejected"`, the same `rejection_reason`, `decided_by:"Super Admin"`, `decided_at:"2026-11-26T17:46:46+03:00"`, `affiliate_id:null`. GET detail confirmed persistence. GET `/affiliate-program` using **the same customer #35's token** returned `my_application:{id:3,status:"rejected",rejection_reason:...}`, `is_affiliate:false`, `show_join_link:true`. **Actual SMS delivery and resubmission after rejection were not verified.**

### 2.11 Payouts — only the list empty state was verified

Both:

```http
GET /api/v1/dashboard/affiliate-payouts?page=1&per_page=25&status=pending
GET /api/v1/dashboard/affiliate-payouts?page=1&per_page=25
```

returned `success:true`, `data:[]`, `meta:{current_page:1,last_page:1,per_page:25,total:0}`. There are no observed payout records, bank/IBAN list samples, detail/warning samples, or payout status transitions. The real Affiliate #2 balance was `approved:"0.00"`, `available:"0.00"`; **creating a payout without an approved balance was not attempted**.

The guide (not live proof) describes affiliate-side `GET/POST /api/v1/affiliate/payouts`, staff-side `GET /dashboard/affiliate-payouts/{id}`, `POST .../{id}/paid`, `POST .../{id}/reject`, and commission approval after eligible orders. These belong in the outstanding acceptance suite, not in the PASS ledger.

---

## 3. Durable test entity registry (test identifiers only)

| Entity | Identity / state at last GET | How created / relevance |
|---|---|---|
| Static page #9 | Published, `affiliate-program-terms`; **placeholder contents** | Linked to live Affiliate Settings |
| Affiliate #1 | `active`, code `RAFALT88`, `source:staff`, `user_id:null`; all money zero | Staff-create POST returned 500 but persisted; edit/suspend/reactivate verified |
| Application #1 | `approved`, `affiliate_id:2`, `customer.id:33` | First customer approval, returned 500 then 409 on retry |
| Affiliate #2 | `active`, code `RAFALQA26`, `source:application`, `application_id:1`, `user_id:33`; all money zero | Approval persisted; correct customer token recognizes affiliate |
| Application #2 | `approved`, `affiliate_id:3`, `customer.id:34` | Second approval returned 500, persisted |
| Affiliate #3 | Linked from Application #2, status of associated application approved | Affiliate #3's **individual detail was not independently captured** |
| Application #3 | `rejected`, `affiliate_id:null`, `customer.id:35` | Reject success, read-back and customer-visible reason verified |
| Customer #36 | Separate login identity discovered during auth troubleshooting | **Not** owner of Application #1; incorrect-token results are not account-linking failures |
| Payouts | None (`total:0` at last GET) | No finance mutations tested |

Do not publish or seed these IDs into application logic. IDs and codes are **test-environment artifacts**, not universal fixtures across deployments.

---

## 4. Confirmed defects, risks, and contract differences

### P0 — Backend: post-commit 500 during Create and Approve

**Repro evidence:** Staff Create #1 returned HTTP 500 but GET list showed affiliate #1; Approve Application #1 and #2 returned HTTP 500 but GET application details showed approved records linked to affiliates #2 and #3. Relevant PHP resource: `AffiliateDetailResource.php:39`, `Attempt to read property "value" on null`.

**Required backend actions:** Identify nullable value at line 39; fix serialization and lifecycle consistency; add regression coverage for staff create **and** customer application approval, including the real response payload and SMS result fields. Verify when transactions commit and whether SMS was queued/sent before the failed response. Consider idempotency/transaction boundaries for ambiguous client errors. Ensure production API errors do not expose framework stack traces. A fixed endpoint must be **retargeted, not blindly replayed** on existing IDs.

**Required frontend actions:** Show nonmisleading errors; reconcile/refetch server state after ambiguous errors; block blind automatic retries; never claim SMS failed/succeeded without explicit evidence. Keep create/approve release acceptance blocked until a fixed live success response is observed.

### CONTRACT — Reactivate requires `reason`

Live `POST .../reactivate` without body => HTTP `422`, `errors.reason`. With a reason it succeeded; `status_reason` remained **non-null on active account**, containing the reactivation reason. Require reason in UI/dialog and tests; do not assume active implies `status_reason:null`. The guide presents a reason field, so this is a **verified validation detail**, not automatically a guide contradiction.

### CONTRACT — Nullable read state vs non-null save in Settings

GET permitted unset terms page; PUT rejected null; published ID 9 succeeded and persisted. Separate nullable form/display type from validated save input; support localized page title lists vs single-language selected page metadata.

### CONTRACT — Exact field and type differences

- List financial field `approved_unpaid`; detail balance `balances.approved`. Both string money with two decimals in live data.
- `meta.totals.open_requests` is `{count:number, amount:string}`.
- Customer programme `discount_percent` was a **number** (`10`), whereas the guide sample showed a string; do not use a strict `string`-only assumption without backend clarification or tolerant parsing.
- Customer application `POST` returns programme state containing `data.my_application`, not direct `data.application`.
- Application detail `customer.name` can be empty; `customer.account_email` can be null while `application.email` has a value. Never silently treat application email as verified login identity.
- Decided Application `proposed_code` may become `null`; `suggested_code_unavailable` remained false in observed decisions.
- Staff-created affiliate can have `user_id:null`; application-approved Affiliate #2 had `user_id:33`.
- Affiliate details may have null `bank.beneficiary_name`, `bank.iban_masked`, `terms_accepted_at`, and `last_login_at`; history arrays may be empty.
- `show_join_link:true` was observed with **pending and rejected** applications; rendered UI should use `my_application.status` for its content.

### SECURITY / RELEASE — unverified effective staff permissions

The guide lists `affiliates.view`, `affiliates.manage`, `affiliates.settings.manage`, and `affiliates.payouts.process`. Staff Super Admin access was used to smoke test endpoints, but **no authoritative, refetchable effective-permissions source for the Frontend was verified**. Role names alone must not be treated as grants. Preserve fail-closed permission behavior, do not expose financial actions merely because the page loads, and verify permission-scope changes and 403 cache isolation in browser.

### SECURITY / OPERATIONS — exposed token, PII, CORS, SMS

- A raw Customer Bearer Token appeared in testing correspondence. **Revoke the exposed credential; completion not confirmed.** Do not save it in reports, screenshots, version control, or fixtures.
- Do not store full customer contacts, login credentials, full IBANs, or raw sensitive CSV exports with QA artifacts.
- Real SMS may be dispatched by create/approve/reject/reset; delivery was not independently checked and must not be inferred from backend `message` text.
- CSV headers were visible in Postman; browser access to `Content-Disposition` with cross-origin requests is not yet validated. Avoid treating missing screenshot header visibility as definitive server CORS failure.
- Current test page #9 is published with placeholder copy while settings are enabled; replace/disable before real users can encounter the feature. The exact deployment/environment exposure is not known from this record.

---

## 5. Work that **does not** need a full repeat (unless backend contract changes)

The following API response contracts already have live manual evidence. Prefer unit/contract fixture tests and focused browser integration rather than rerunning this whole chain:

- Settings GET nullable initial state; PUT published page; server validation for null; persistence.
- Static page published selector shape, including title localization differences.
- Affiliates empty and populated lists; metadata, totals **shape**, search by code, no-results, active vs suspended filtering.
- Generate-code response structure; affiliate detail nullable fields and date-period echo.
- Partial Edit, Suspend with reason, Reactivate with reason and read-back.
- CSV MIME, attachment, and exact header names in Postman; active CSV download user-confirmed.
- Customer programme eligibility with a correct token; application submission response nested under `my_application`; pending duplicate prevention.
- Application list/detail; approved records' persisted link; rejection response/read-back/customer visibility; correct Customer #33 affiliate recognition.

**Focused retest after backend fix:** Only (1) corrected Staff Create success response, (2) corrected Approve success response with a *new disposable pending application*, (3) SMS side-effect status, (4) ambiguous-error reconciliation UX. **Do not send approving actions again for Applications #1/#2.**

---

## 6. Unverified acceptance matrix (for upcoming implementation)

| Surface | Required next verification | Why not marked PASS |
|---|---|---|
| Dashboard Auth/Permissions | Real current-staff effective grants source; V/M/S/P combinations; denial on 403 and cache boundary | No verified frontend grant hydration/live browser role tests |
| Dashboard UI | Navigation, loading/empty/error states, dialogs, field validation, saving, refetch, deep links, RTL/EN, accessibility | Postman is not browser acceptance |
| Staff Create + Approval | Fixed 2xx/201 contract, `affiliate`, `sms_sent`, `sms_message`; post-commit safety | Both returned 500 |
| Customer join page | Correct eligible, pending, rejected, approved screen states; resubmission after rejection | Only API states verified; resubmission untested |
| Affiliate login/panel | Independent token, login, mandatory first password change, terms acceptance, `next_step`, balance dashboard | Not run; no verified welcome SMS/password |
| Storefront coupons | Case-insensitive code, apply/remove, duplicate coupon conflict, self-use check, suspended/off code rejection | Not run |
| Storefront checkout | Quote/place 409 handling, fresh totals, VAT/shipping/discount, cart response, order attribution | Not run |
| Commission | Order placed -> pending -> approved (return window/job) -> adjusted/cancelled; nonzero balances | No attributed order test |
| Payout request | Affiliate-side GET/POST with sufficient available balance, minimum, IBAN validation and bank masking | Balances zero; no payout records |
| Dashboard payout review | List with records, detail/warning, permissions, Paid/Reject (disposable only), read-back, no double mutation | Only empty list, no financial transition authorized/tested |
| Pagination/aggregates | Multiple records / pages, detail nested history pagination and nonzero filtered `meta.totals` | Only zero balances and at most a few entities |
| SMS/reset | Welcome/reset/rejection SMS delivery and invalidation semantics | External message result not tested |
| Security | Exposed credential revoked, no verbose production traces, private CSV, permission checks | Needs operational verification |

**Finance guard:** Before testing a real `paid` or payout `reject` mutation, confirm the payout is explicitly disposable and the environment causes **no external transfer**. Use unique requests for independent terminal transitions; never retry an ambiguous paid request just to test 409. If isolation is unavailable, test these flows with controlled backend fixtures/mocks and mark live financial acceptance pending.

---

## 7. Implementation-ready assertions / regression acceptance

### Dashboard (Codex / Frontend)

1. Staff grants are fail-closed until verified from a backend-owned source; Super Admin effective grants must be explicit/authoritative rather than inferred from role labels.
2. Settings form can display `terms_page_id:null`; save requires a published page. All six settings fields are round-tripped and 422 errors are attached to fields without losing draft data.
3. Static pages selector maps `title:{ar,en}`; saved settings metadata maps `terms_page.title:string`.
4. List shows correct `meta.totals`, decimal strings, empty state, URL search/status/page, and code-generation state/race handling.
5. Detail differentiates `balances.approved` from list `approved_unpaid`, supports nullable account/bank fields, and can render empty `orders`/`payouts` arrays and date range.
6. Create and Approve never auto-retry ambiguous 500/timeouts; refetch/reconcile and communicate that a server operation may have completed. After the backend fix, validate the successful response and SMS status fields.
7. Suspend and Reactivate dialogs require a reason; after Reactivate, keep `status_reason` as a historical status-change explanation, not current suspension.
8. Applications handle empty `customer.name`, null `account_email`, pending/approved/rejected, `proposed_code:null` after decision, 409 already-decided refresh, and structured rejection reasons.
9. CSV browser download uses safe filename fallback if `Content-Disposition` cannot be read cross-origin; never expose private exported data in logs.
10. Payout action and order-affiliate links remain gated until actual permissions plus live/fixture financial QA are complete; no claims of successful transfer from an HTTP request alone.

### Storefront

1. Treat `/affiliate-program` as public/optionally customer-authenticated; **the user's actual customer session matters**. Never reuse staff token as a customer session.
2. Use `show_join_link` for footer discovery; **use `my_application.status` for join page UI** so `pending` does not show an editable application form; `rejected` displays `rejection_reason`; `approved` shows appropriate existing status.
3. Interpret `discount_percent` with observed numeric compatibility; ensure `terms_page` is rendered safely. Avoid unsafe HTML rendering of page content.
4. Customer application submission consumes the returned **programme-state object** and `data.my_application`, not a fabricated direct application resource.
5. Application email is a field supplied by a user; do not treat it as the primary authenticated identity. Test duplicate-pending rule and rejected reapplication UX separately.
6. Coupon, cart totals, checkout 409 reconciliation, order attribution and affiliate discount display are **guide-specified but NOT smoke-tested here**. Do a scoped integration pass when implementing them.

### Affiliate Panel (later)

1. Use independent affiliate auth/token storage; staff/customer tokens are not interchangeable. Implement `next_step` onboarding, terms and password change per guide.
2. Validate balances and payout submission using controlled nonzero test data. Avoid displaying full IBAN returned to staff endpoints in general affiliate UI/logs.

---

## 8. Handoff checklist and cleanup

- [ ] Backend fixes `AffiliateDetailResource.php:39` for Staff Create and Application Approve; proves success response with no new partial-success bug.
- [ ] Confirm SMS dispatch/delivery semantics for failed HTTP requests; do not send duplicate welcome messages.
- [ ] Revoke the previously disclosed Customer Bearer Token and verify rotation.
- [ ] Identify and wire the authoritative effective-staff-permissions endpoint/response and refetch rules.
- [ ] Codex reconciles actual contracts; runs TypeScript, lint, tests, build; performs real browser QA without bypassing release gates.
- [ ] Replace page #9's placeholder content with reviewed programme terms or point settings to an approved published page before public release.
- [ ] Review the fact that `enabled:true` and `applications_enabled:true` were left on in the test API; disable or approve them according to the environment's release policy.
- [ ] Confirm test records #1–#3 and test customer accounts are disposable/segregated; avoid deleting anything tied to real customers.
- [ ] Prepare isolated nonzero commission/payout records to test financial UX; do **not** simulate real transfer externally.
- [ ] Verify storefront integration separately when its implementation starts, using this document as the baseline rather than repeating unrelated Dashboard CRUD testing.
- [ ] Capture future findings as dated **addenda**, preserving this historical report and not overwriting verified evidence.

## 9. Repro snippets (safe; no credentials)

```http
# Dashboard — Staff Bearer Token, intentionally omitted
GET  /api/v1/dashboard/affiliate-settings
GET  /api/v1/dashboard/pages?page=1
GET  /api/v1/dashboard/affiliates?page=1&per_page=25
GET  /api/v1/dashboard/affiliates/generate-code?name=Test
GET  /api/v1/dashboard/affiliates/1?from=2026-11-01&to=2026-11-26
GET  /api/v1/dashboard/affiliates?page=1&per_page=25&status=active
GET  /api/v1/dashboard/affiliates?page=1&per_page=25&status=suspended
GET  /api/v1/dashboard/affiliates?page=1&per_page=25&search=RAFALT88
GET  /api/v1/dashboard/affiliates?page=1&per_page=25&search=NONEXISTENT999
GET  /api/v1/dashboard/affiliates/export?status=active
GET  /api/v1/dashboard/affiliate-applications?page=1&per_page=25&status=pending
GET  /api/v1/dashboard/affiliate-applications/1
GET  /api/v1/dashboard/affiliate-applications/2
GET  /api/v1/dashboard/affiliate-applications/3
GET  /api/v1/dashboard/affiliate-payouts?page=1&per_page=25

# Customer — correct Customer Bearer Token when signed in
GET  /api/v1/affiliate-program
POST /api/v1/affiliate-program/applications
```

**DO NOT replay state-changing requests in this appendix against IDs #1–#3.** Their recorded state is deliberate test evidence. The detailed sections above provide the historical request bodies and outcomes needed for code review and regression fixtures without requiring another live mutation.

---

**Final status at report cut-off:** Core Dashboard/CUSTOMER application *read/CRUD semantics* have substantial live coverage; staff Create and Approve HTTP responses are broken even though mutations persisted; rejection is verified from both staff and customer views; Payouts and Storefront Checkout are not yet end-to-end tested; frontend browser release acceptance and verified permissions remain outstanding.
