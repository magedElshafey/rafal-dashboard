# Multi-country provisional API handoff

## Sprint 03 additions (2026-12-08)

These are provisional frontend contracts requiring Laravel/storefront agreement. Managed reads/writes use `X-Country-Code: AE`. Legacy Saudi calls without managed claims remain header-free. The header selects scope, not authorization: enforce assignment, item permission and record ownership, including by-ID requests; reject wrong-country records with 403/404.

| Resource           | Paths/methods                                                                         | Extension                                                                                                                                                                                                                                                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Banners            | GET/POST `/dashboard/banners`; GET/PUT/DELETE `/dashboard/banners/:id`                | Existing multipart/envelopes, scoped. `title[ar]` required, `title[en]` optional. Add optional `image_en` file or `remove_image_en=1`; omission preserves EN image, replacement wins. Response adds nullable `image_en_url`. Arabic `image`, home placement/position, destinations, schedule, ordering and `is_active` retain existing behavior. |
| Static/legal pages | GET/POST `/dashboard/pages`; GET/PUT `/dashboard/pages/:id`                           | Existing JSON/envelopes, scoped. Arabic title/content required; EN optional. `is_published` affects only this country. Preserve system flags.                                                                                                                                                                                                    |
| Coupons            | GET/POST `/dashboard/coupons`; GET/PUT/DELETE `/dashboard/coupons/:id`                | Existing fields/envelopes, scoped. Provisional Show returns the same record as Index for report links. Arabic name required, EN optional. Server owns currency/eligibility.                                                                                                                                                                      |
| Shipping           | GET `/dashboard/shipping-methods/:id`                                                 | Provisional Show for report links, same record/envelope as Index. Existing CRUD already scoped. EN name/ETA optional; AR required.                                                                                                                                                                                                               |
| Returns            | GET `/dashboard/return-requests`, GET `/:id`, POST `/:id/approve`, POST `/:id/reject` | Existing filters/envelopes/decision body, scoped. Validate return/order ownership, preserve original currency and historical amounts.                                                                                                                                                                                                            |
| Customer orders    | GET `/dashboard/customers/:id/orders?page=1`                                          | Existing pagination/order rows filtered by header country. Identity/detail/block/unblock remain shared.                                                                                                                                                                                                                                          |
| Contact messages   | GET `/dashboard/contact-messages`, GET `/:id`, PATCH `/:id/status`, DELETE `/:id`     | Existing envelopes/filters, scoped counts and ownership. Status body example: `{ "status": "read" }`.                                                                                                                                                                                                                                            |

Shared: product/category core, product reviews, staff/roles, customer identity and Blog. Settings keep Sprint 02 scope/read-only VAT and have no contact fields. Current Coupons have no product selector contract; none was invented.

### Atomic copy

POST `/dashboard/{banners|pages|coupons|announcements}/:id/copy`, source-country header. Proposed grants: `banners.create`, `pages.create`, `coupons.create`, or `announcements.manage`, plus source-read permission and every target assignment. Confirm exact existing Laravel action names before integration. Neither display roles nor `translations.manage` alone grant copying.

Request:

```json
{ "target_country_codes": ["AE", "KW"], "conflict_policy": "reject" }
```

Response:

```json
{
  "success": true,
  "data": {
    "copies": [
      { "id": 201, "country_code": "AE", "is_published": false },
      { "id": 202, "country_code": "KW", "is_published": false }
    ]
  }
}
```

Backend executes one transaction, validates all grants/product destinations, rejects duplicate/source targets and collisions (409, no partial writes), and creates independent globally distinct IDs/content. For active-flag resources, result `is_published:false` also means actual `is_active:false`. Source stays unchanged. Existing singleton announcement collisions must be rejected. Use 422 validation and 403 access errors. Country creation's legal copies remain a separate backend transaction.

### Announcement singleton

GET/PUT `/dashboard/announcement`, country header and exact proposed `announcements.manage` plus assignment. GET returns `{ "success": true, "data": null }` when no singleton exists. The frontend then starts an empty inactive draft; PUT creates or updates the country's singleton and returns its positive ID. Copy into a country with no singleton creates an independent inactive record; an existing singleton is a collision. PUT saves required AR text, optional EN text, optional relative/HTTPS link and visibility.

```json
{ "text": { "ar": "عرض جديد", "en": "" }, "link_url": "/products", "is_active": false }
```

```json
{
  "success": true,
  "data": { "id": 12, "text": { "ar": "عرض جديد", "en": "" }, "link_url": "/products", "is_active": false }
}
```

Storefront resolves its country/locale. Confirm singleton provisioning and copy collision semantics before production usage; no builder or multi-country frontend writes.

### Missing translations

GET `/dashboard/translations/missing?page=1`, exact `translations.manage`, managed-country header. Include shared (`country_code:null`) and selected-country owned records only. Counts cover all authorized matching records independently of current page.

```json
{
  "success": true,
  "data": {
    "counts": [
      { "type": "products", "count": 34 },
      { "type": "banners", "count": 1 }
    ],
    "records": [
      { "id": 7, "type": "products", "title": "منتج", "country_code": null, "missing_fields": ["name.en"] },
      { "id": 9, "type": "banners", "title": "عرض", "country_code": "AE", "missing_fields": ["image_en_url"] }
    ]
  },
  "meta": { "current_page": 1, "last_page": 3, "total": 35 }
}
```

Types: `products`, `categories`, `banners`, `pages`, `coupons`, `shipping-methods`, `announcements`, `templates`. Positive integer IDs. No template editor exists; links show unavailable. Backend defines which optional fields count as missing and excludes unauthorized records/counts. Frontend rejects wrong-country rows or mismatched pages.

Shared English edits require `translations.manage` plus existing item update authorization. Country content retains item action grants. Preserve manual English during Arabic-only/Odoo synchronization. Storefront owns Arabic text fallback. English feeds exclude missing `name.en`; English banners without artwork stay hidden. Reject publishing unavailable product links per country.

### Shared mock and backend dependencies

Storefront owns the only mock (`scripts/storefront-mock.mjs`, port 3111). No second server, MSW or dependencies added. Lifecycle integration is developer-confirmed; operational omissions remain approved deferrals. These contracts are the coordination handoff; no external agent message or live content mutation is claimed.

Minimal proposed scenario: independent SA banner 9/AE banner 19, one product available in both, synthetic assigned staff with item grants and `translations.manage`, optional EN artwork and one report page. Support banner GET/PUT and copy only as needed. Edit AE, refresh AE storefront, prove SA unchanged; copy to an empty target and confirm inactive state. Use service mocks for collision/permission/artwork cases until endpoints exist. Browser/storefront propagation is still deferred.

Pending contracts: contact information/About Us, rating-linked order country, Testimonials, separate home sections, SEO, payment display/configuration, notification templates, reports/exports and integrations. Loyalty/Affiliates stay SA-only. Laravel must enforce assignments/actions, atomic copy, provisioning, destination eligibility, publication/audit, Odoo English preservation and feed exclusion before production acceptance.

Run the storefront repository's `scripts/storefront-mock.mjs`. Set `VITE_API_BASE_URL=http://127.0.0.1:3111` for dashboard development and restart Vite. Configure CORS for the dashboard origin and allow `Authorization`, `Content-Type`, `Default-Language`, `Accept-Language`, `X-Locale`, and `X-Country-Code`. Use synthetic accounts and tokens exclusively.

| Endpoint                                                                                                                     | Provisional contract                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /dashboard/auth/profile`                                                                                                | Existing envelope and identity/grants plus `data.country_access`, `data.assigned_countries`, `data.default_country_code` (uppercase code or null). Missing all three fields preserves compatibility with the legacy dashboard. Partial claims fail closed. A complete profile with zero authorized records signs out. |
| `GET /dashboard/countries`                                                                                                   | Shared `{ success: true, data: Country[] }` assignable-country list for authorized staff managers.                                                                                                                                                                                                                    |
| `GET /dashboard/admins/:id`                                                                                                  | Existing admin detail with `data.country_access`.                                                                                                                                                                                                                                                                     |
| `POST /dashboard/admins`, `PUT /dashboard/admins/:id`                                                                        | Existing multipart fields plus `country_access[mode]` and repeated `country_access[country_codes][]` for specific mode. All mode omits codes.                                                                                                                                                                         |
| `GET /dashboard/orders`, `GET /dashboard/orders/:id`, `GET /dashboard/orders/statuses`, `PATCH /dashboard/orders/:id/status` | Existing payloads/envelopes with explicit `X-Country-Code: AE` for assigned sessions.                                                                                                                                                                                                                                 |
| `GET /dashboard/warehouses`                                                                                                  | Existing paginated envelope and filters, scoped by the same header when used as an Orders filter.                                                                                                                                                                                                                     |

Country codes are uppercase ISO alpha-2 on the wire and lowercase in dashboard URLs. Country records include `code`, `name: { ar, en }`, `currency`, `currency_decimals`, `dial_code`, `status`, `is_main`, `vat_rate` (nullable), and `languages` (ar/en).

Effective permission keys answer which actions staff may take. Country assignments answer where those actions may be taken. In specific mode the dashboard intersects the provided codes with the assigned records. In all mode the backend returns the current complete country catalog, including new countries on subsequent profile reads. Global permission keys and any Super Admin treatment do not grant extra country context in the dashboard. The backend enforces both action and country authorization per request and validates staff assignment writes.

A profile with all country fields omitted is accepted in the legacy Saudi workflow for staff identities without a recorded managed profile. For managed accounts, return the complete claim set even after revocation. Legacy routes without country headers continue to serve Saudi data during the transition.

## Synthetic request and response examples

### Authentication

`POST /dashboard/auth/login` takes multipart `email=staff@example.test` and `password=test-password`. Use a synthetic token in subsequent `Authorization: Bearer synthetic-staff-token` headers.

```json
{
  "data": {
    "admin": { "id": 10, "name": "Test Staff", "email": "staff@example.test", "roles": ["Staff"] },
    "token": "synthetic-staff-token",
    "roles": ["Staff"],
    "permissions": []
  }
}
```

`GET /dashboard/auth/profile` is shared. This profile can operate in AE even while it is paused.

```json
{
  "success": true,
  "data": {
    "admin": { "id": 10, "name": "Test Staff", "email": "staff@example.test", "roles": ["Staff"] },
    "roles": ["Staff"],
    "permissions": [],
    "country_access": { "mode": "specific", "country_codes": ["AE"] },
    "assigned_countries": [
      {
        "code": "AE",
        "name": { "ar": "الإمارات", "en": "UAE" },
        "currency": "AED",
        "currency_decimals": 2,
        "dial_code": "+971",
        "status": "paused",
        "is_main": false,
        "vat_rate": null,
        "languages": ["ar", "en"]
      }
    ],
    "default_country_code": "AE"
  }
}
```

For all-country access return `{"mode":"all"}` and the current catalog in `assigned_countries`. To simulate revocation of every assignment, return `{"mode":"specific","country_codes":[]}`, an empty `assigned_countries` array and a null default. For switch testing, seed SA and AE records with different order data and currencies.

### Staff management

`GET /dashboard/countries` is a shared assignable list.

```json
{
  "success": true,
  "data": [
    {
      "code": "AE",
      "name": { "ar": "الإمارات", "en": "UAE" },
      "currency": "AED",
      "currency_decimals": 2,
      "dial_code": "+971",
      "status": "paused",
      "is_main": false,
      "vat_rate": null,
      "languages": ["ar", "en"]
    }
  ]
}
```

`GET /dashboard/roles?page=1` supplies the roles picker.

```json
{
  "success": true,
  "message": "OK",
  "data": [{ "id": 2, "name": "Staff", "permissions": [] }],
  "meta": { "current_page": 1, "last_page": 1, "per_page": 15, "total": 1 }
}
```

`GET /dashboard/admins?page=1` supplies the staff list.

```json
{
  "success": true,
  "message": "OK",
  "data": [{ "id": 11, "name": "Test Operator", "email": "operator@example.test", "roles": ["Staff"] }],
  "meta": { "current_page": 1, "last_page": 1, "per_page": 15, "total": 1 }
}
```

`GET /dashboard/admins/11`, `POST /dashboard/admins` and `PUT /dashboard/admins/11` each return an admin envelope like this one. Return the persisted `country_access` after each assignment write.

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "id": 11,
    "name": "Test Operator",
    "email": "operator@example.test",
    "roles": ["Staff"],
    "country_access": { "mode": "specific", "country_codes": ["AE"] }
  }
}
```

For POST and PUT send multipart `name`, `email`, repeated `roles[]`, and `country_access[mode]=specific` plus repeated `country_access[country_codes][]=AE`. POST also sends `password` and `password_confirmation`. For all mode send `country_access[mode]=all` and omit the country code fields. These requests are shared.

### Orders and warehouse lookup

For the following five requests, send `X-Country-Code: AE` along with the existing locale and bearer headers.

`GET /dashboard/orders?page=1`

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "order_number": "AE-1",
      "display_number": "#AE-1",
      "status": "new",
      "customer": { "type": "guest", "name": "Test Customer", "email": null, "phone": "" },
      "warehouse": { "id": 3, "name": "Test Warehouse" },
      "placed_at": "2026-11-01T10:00:00Z",
      "items_count": 1,
      "total": "100.00",
      "currency": "AED",
      "payment_status": "paid",
      "is_gift": false
    }
  ],
  "meta": { "current_page": 1, "last_page": 1, "per_page": 15, "total": 1 }
}
```

`GET /dashboard/orders/1`

```json
{
  "success": true,
  "data": {
    "id": 1,
    "order_number": "AE-1",
    "display_number": "#AE-1",
    "status": "new",
    "customer": { "type": "guest", "name": "Test Customer", "email": null, "phone": "" },
    "warehouse": { "id": 3, "name": "Test Warehouse" },
    "placed_at": "2026-11-01T10:00:00Z",
    "items": [
      {
        "id": 1,
        "product_name": "Test Product",
        "variant_sku": "TEST-1",
        "quantity": 1,
        "unit_price": "100.00",
        "discount_amount": "0.00",
        "line_total": "100.00"
      }
    ],
    "money": {
      "subtotal": "100.00",
      "discount_total": "0.00",
      "shipping_fee": "0.00",
      "personalization_total": "0.00",
      "gift_wrap_fee": "0.00",
      "vat_amount": "0.00",
      "total": "100.00",
      "currency": "AED"
    },
    "coupon": null,
    "payment": { "method": "card", "status": "paid", "reference": null, "paid_at": null },
    "status_history": [],
    "allowed_transitions": ["confirmed"]
  }
}
```

`GET /dashboard/orders/statuses`

```json
{
  "success": true,
  "data": [
    { "value": "new", "label": "New", "customer_status": "processing" },
    { "value": "confirmed", "label": "Confirmed", "customer_status": "processing" }
  ]
}
```

`PATCH /dashboard/orders/1/status` sends JSON `{"status":"confirmed"}`. This minimal success envelope causes an exact Show refetch. Persist the transition so the following GET returns the new status.

```json
{ "success": true, "message": "Updated", "data": null }
```

`GET /dashboard/warehouses?page=1` supplies the Orders warehouse filter.

```json
{
  "success": true,
  "message": "OK",
  "data": [
    {
      "id": 3,
      "name": "Test Warehouse",
      "is_active": true,
      "created_at": "2026-11-01T10:00:00Z",
      "updated_at": "2026-11-01T10:00:00Z"
    }
  ],
  "meta": { "current_page": 1, "last_page": 1, "per_page": 15, "total": 1 }
}
```

Confirm envelope shapes and backend authorization before live QA. Sprint 02 frontend contracts follow below; real backend implementation remains pending.

## Sprint 02 contracts

Country management is global and sends no operational country header. Require exact `countries.manage`. Existing staff assignment reads may use the same country list without granting lifecycle permission. Extra managed fields are ignored by the basic assignable-country parser.

`GET /dashboard/countries` returns `{ "success": true, "data": [<managed country>] }`; `GET /dashboard/countries/AE` returns the same envelope with a single record:

```json
{
  "success": true,
  "data": {
    "code": "AE",
    "name": { "ar": "الإمارات", "en": "UAE" },
    "currency": "AED",
    "currency_decimals": 2,
    "dial_code": "+971",
    "status": "draft",
    "is_main": false,
    "vat_rate": 5,
    "languages": ["ar", "en"],
    "odoo": {
      "has_company": true,
      "mapping_complete": true,
      "vat_registration_number": "TEST-123",
      "vat_inclusive": true,
      "warning": null
    }
  }
}
```

Use nullable VAT/registration/inclusion values when unavailable, never fabricated prices or mapping. `GET /dashboard/countries/supported`:

```json
{ "success": true, "data": [{ "code": "AE", "name": { "ar": "الإمارات", "en": "UAE" }, "currency": "AED" }] }
```

`POST /dashboard/countries` accepts `{"code":"AE"}` and returns the single managed-country envelope with matching code and draft status. Reject duplicates atomically. The backend creates independent unpublished legal-page copies; the frontend makes no extra legal-page mutations. Refresh verified all-country claims to grant newly created stores.

`GET /dashboard/countries/AE/launch-checklist`:

```json
{
  "success": true,
  "data": {
    "eligible_to_launch": false,
    "items": [
      {
        "code": "coverage",
        "description": "An active covered city needs a valid warehouse",
        "state": "fail",
        "severity": "blocking"
      },
      { "code": "feed", "description": "Product feed is not configured", "state": "fail", "severity": "warning" }
    ]
  }
}
```

This shortened example illustrates the schema, not a complete readiness checklist. Backend items must cover Odoo mapping, covered city/warehouse, active mapped shipping and payment methods, enabled priced product, published Arabic privacy/terms/returns/shipping pages and contact information. Analytics/integrations, feed, missing prices and English translations are warnings. `coverage`, `warehouse`, `shipping`, `products` link to existing setup screens with the target country; other codes render without invented links.

`POST /dashboard/countries/AE/launch` and `/resume` accept `{}`. `/pause` accepts `{"reason":"Planned maintenance"}` (10–250 trimmed characters). All return `{"success":true}`. Enforce status transitions, main-store protection, authorization and readiness server-side. Pause preserves existing order workflows while blocking new orders. Broken Odoo mapping must not automatically pause a live store; retain last valid backend prices. Audit events are backend-owned.

### Product core and projected lists

`GET /dashboard/products?missing_price=1` with `X-Country-Code: AE` returns the existing paginated envelope. Each row must add a matching `country_offer`. Minimal list example:

```json
{
  "success": true,
  "message": "OK",
  "data": [
    {
      "id": 55,
      "category_id": null,
      "sku": "TEST-55",
      "name": { "ar": "منتج", "en": "Product" },
      "slug": "test-55",
      "earns_loyalty_points": false,
      "is_personalizable": false,
      "is_new_arrival": false,
      "is_active": true,
      "sort_order": 0,
      "simulated_viewers_count": 0,
      "simulated_orders_count": 0,
      "variants": [],
      "images": [],
      "created_at": "2026-12-08T10:00:00Z",
      "updated_at": "2026-12-08T10:00:00Z",
      "country_offer": { "country_code": "AE", "state": "missing_price", "regular_price": null, "sale_price": null }
    }
  ],
  "meta": { "current_page": 1, "last_page": 1, "per_page": 15, "total": 1 }
}
```

`GET /dashboard/products/55` shared core returns `{"success":true,"data":<product>}`. Use the row fields above, omit `country_offer`, and add `description:{"ar":"","en":""}`, `category:null`, `personalization_max_length:null`, `personalization_fee:null`, `personalization_languages:[]`, `max_cart_item_quantity:1`. Empty variants/images are accepted for this minimal read example. Core responses must not contain country-dependent stock under shared keys. Inventory explicitly reads this endpoint with the country header under a separate stock-detail key; populate variant warehouse stock for that request.

Managed product creation uses the existing multipart endpoint with `availability[mode]=all` or `availability[mode]=specific` plus repeated `availability[country_codes][]=AE`. Omit legacy base price, discounts, variant price overrides and unscoped stock. Managed core edits likewise omit legacy price fields. Legacy Saudi create/edit contracts remain supported without the managed availability fields.

### Availability and country offers

`GET` and `PUT /dashboard/products/55/country-availability` use no operational header. PUT body is `{"mode":"all"}` or `{"mode":"specific","country_codes":["SA","AE"]}`. Return `{"success":true,"data":{"mode":"all"}}` or the specific mode object in `data`. All includes future countries; specific requires at least one code. Failed reads do not enable an empty replacement form.

`GET /dashboard/products/55/country-prices` returns `{ "success": true, "data": [<offer>] }`. An offer is:

```json
{
  "country": {
    "code": "AE",
    "name": { "ar": "الإمارات", "en": "UAE" },
    "currency": "AED",
    "currency_decimals": 2,
    "dial_code": "+971",
    "status": "live",
    "is_main": false,
    "vat_rate": 5,
    "languages": ["ar", "en"]
  },
  "variant_id": 7,
  "variant_sku": "TEST-AE",
  "state": "available",
  "odoo_net_price": "150.00",
  "regular_price": "157.50",
  "sale_price": null,
  "sale_expires_at": null,
  "synced_at": "2026-12-08T10:00:00Z",
  "warning": null
}
```

`variant_id`/`variant_sku` may be null for a product-level offer. Each country/variant pair must be unique. States are `available`, `disabled`, `missing_price`, `unsupported_rule`. Monetary values are nullable decimal strings, never frontend tax calculations. Return only authorized country offers; the UI additionally filters against verified assignments.

`PUT /dashboard/products/55/variants/7/country-sale-price` (or `/dashboard/products/55/country-sale-price` for a null variant) sends `X-Country-Code: AE`, body `{"sale_price":"150.00","sale_expires_at":null}`, and expects `{"success":true}`. Clear using `{"sale_price":null,"sale_expires_at":null}`. Nonempty prices must be nonnegative, below regular price and within currency precision; optional expiry must be a future valid date. Enforce these rules and country/action permissions server-side. Only the exact country/variant offer changes.

### Shared mock integration status

Port 3111 was unreachable on 2026-12-08; no integrated browser smoke was completed. Required compatibility checks: exact `countries.manage` fixture claim, managed country metadata, supported options, full checklist, lifecycle persistence, product list `country_offer`, availability persistence, price rows and country-specific sale persistence. Validate pause/resume against storefront visibility, AE sale isolation from SA, and eligibility against storefront catalogue visibility. No second mock server was created; operational CRUD simulation is optional.

Regions, Cities, Warehouses, Inventory, Shipping Methods and Settings retain existing envelopes with `X-Country-Code` and scoped keys. Shared product/variant core, categories and staff remain header-free. Backend must reject VAT writes in managed mode and enforce assignments on all operational requests. Remaining non-Saudi gates are listed in IMPLEMENTATION.md.
