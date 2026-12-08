# Sprint 01 provisional API handoff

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

Confirm envelope shapes and backend authorization before live QA. Pending contracts include sales reporting, country lifecycle commands, Odoo mapping and read-only price and VAT projections, and country enablement for the remaining legacy modules.
