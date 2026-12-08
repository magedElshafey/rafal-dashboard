# EPIC-12 dashboard API contract

Reviewed 2026-12-08 against the committed Sprint 03 source and Sprint 04 corrections. **Current** means the dashboard sends/parses this contract, not that Laravel has implemented it. **Proposed** means agreement is pending. Classifications describe changes from the Saudi dashboard. This document is intended for consolidation with the storefront API specification.

## Common contract inherited by every endpoint

All dashboard endpoints require authenticated staff Bearer authorization and `Accept: application/json`. Use JSON content type for JSON writes; let the client supply multipart boundaries. GET and DELETE have no body. Country-owned operations require `X-Country-Code: AE`, verified assignment and the action permission. The header selects scope and never grants access. Laravel must validate record ownership and nested references, including by-ID reads, independently of the UI. Shared requests have no country header unless explicitly requesting an offer projection.

Legacy Saudi requests omit the header. Preserve that compatibility only for the supported legacy profile mode; never downgrade partially supplied managed claims or silently substitute Saudi for an unauthorized managed selection. `countries.manage` and `translations.manage` are exact permissions; Super Admin display role alone grants neither. Existing CRUD retains existing Phase 1 action permissions; their canonical backend key mapping needs D2 below. No UI gate replaces server authorization.

Notation applies to each endpoint table:

- `S<T>` = `{success:true,data:T,message?:string}`. `Ack` = `{success:true,message?:string}`. Reads/updates/commands use HTTP 200; creates 200/201. Do not use 204 when an envelope is parsed.
- `Page<T>` = `S<T[]>` plus `meta:{current_page:positive integer,last_page:positive integer,per_page:positive integer,total:nonnegative integer}`. Returns/translation report exceptions appear below. Positive `page` and existing module filters apply to lists, not singleton/aggregate reads.
- Fields are required unless marked `?`; `|null` means nullable. `id` means positive safe integer; returned IDs match path IDs. `code` is uppercase ISO alpha-2. `Localized={ar:string,en:string}`. Timestamps use ISO strings. Optional update fields preserve existing values when omitted; null clears only nullable fields.
- Standard errors: 401 unauthenticated; 403 action/assignment denied; 404 absent or concealed foreign record; 409 duplicate/collision/invalid transition; 422 field validation; 429 rate limit; 5xx server failure. Body `{success:false,message:string,code?:string,errors?:{[field:string]:string[]}}`. Proposed stable codes: `unauthenticated`, `permission_denied`, `country_access_denied`, `not_found`, `conflict`, `invalid_transition`, `validation_failed`. UI currently consumes status/fields, not these proposed codes.
- Validate scope on counts, search, lookups, exports and nested relationships as well as detail/mutation routes. Audit actor/country/record/action without credentials. Do not log tokens or return integration secrets.

Ownership: staff/roles, product/variant identity, categories, customer identity, product reviews and Blog remain shared. Offers, operations, Orders/Returns, Coupons, content placements, legal pages, announcements and supported Settings are scoped. Loyalty/Affiliates remain Saudi-only. Report/integration scope needs explicit contracts.

## A. Staff profile and assignments — US-155

| ID / classification | Method and path               | Authorization and parameters                     | Request → response                                  |
| ------------------- | ----------------------------- | ------------------------------------------------ | --------------------------------------------------- |
| A1 modified         | GET `/dashboard/auth/profile` | Authenticated self; shared; no parameters/header | None → `S<Profile>`, unpaginated                    |
| A2 modified         | GET `/dashboard/admins/:id`   | Existing staff read action; shared               | None → existing `S<Admin>` including country_access |
| A3 modified         | POST `/dashboard/admins`      | Existing staff create action; shared             | Multipart below → existing Admin envelope           |
| A4 modified         | PUT `/dashboard/admins/:id`   | Existing staff update action; shared             | Multipart changed fields → existing Admin envelope  |

Profile preserves admin, roles and permissions and adds all three managed fields: `country_access:{mode:"all"}|{mode:"specific",country_codes:code[]}`, `assigned_countries:Country[]`, `default_country_code:code|null`. `all` dynamically includes future countries; specific codes are unique/nonempty. assigned_countries is the authoritative expanded list (including authorized draft/paused configurations). All managed claims omitted is legacy; a partial set fails closed. Revocation must refresh claims; no remaining countries ends dashboard access. Never authorize using a browser preference or stale identity response.

Admin record: `{id:number,name:string,email:string,roles:string[],country_access?:CountryAccess}`; managed records include country_access, legacy records can omit it. Admin mutation envelope includes success:boolean, message:string and data:Admin. No pagination on Show or writes.

Admin multipart: name, email, repeated roles[]; create also password and password_confirmation. Assignment example: `country_access[mode]=specific`, repeated `country_access[country_codes][]=SA` and `...[]=AE`. All mode does not require enumerated codes. Omission by legacy clients must not erase assignments. Passwords are never returned. Directory access for assignment editing requires D1.

Example profile extension: `{"country_access":{"mode":"specific","country_codes":["AE"]},"assigned_countries":[{"code":"AE","name":{"ar":"الإمارات","en":"United Arab Emirates"},"currency":"AED","currency_decimals":2,"dial_code":"+971","status":"live","is_main":false,"vat_rate":5,"languages":["ar","en"]}],"default_country_code":"AE"}`.

## C. Country directory and lifecycle — US-113/155

`Country={code,name:Localized,currency:uppercase-three-letter-code,currency_decimals:nonnegative integer,dial_code:string,status:draft|live|paused,is_main:boolean,vat_rate:number|null,languages:(ar|en)[]}`. Both display names required/nonempty.

`ManagedCountry=Country` plus `odoo:{has_company:boolean,mapping_complete:boolean,vat_registration_number:string|null,vat_inclusive:boolean|null,warning:string|null}`. Null does not mean zero VAT or completed mapping. Supported choice `{code,name:Localized,currency}`.

All C endpoints require exact countries.manage. Global directory/create have no selected-country header; detail/lifecycle use path code and authorized target configuration. D1 settles global-management versus assigned-detail visibility. No pagination.

| ID / classification | Method and path                                   | Request → response                                                                        |
| ------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| C1 new              | GET `/dashboard/countries`                        | None → `S<ManagedCountry[]>`; assignment editor also consumes the base Country projection |
| C2 new              | GET `/dashboard/countries/supported`              | None → `S<SupportedChoice[]>`                                                             |
| C3 new              | POST `/dashboard/countries`                       | JSON `{code}` → `S<ManagedCountry>` in draft state                                        |
| C4 new              | GET `/dashboard/countries/:code`                  | None → `S<ManagedCountry>` matching code                                                  |
| C5 new              | GET `/dashboard/countries/:code/launch-checklist` | None → `S<{eligible_to_launch:boolean,items:ChecklistItem[]}>`                            |
| C6 new              | POST `/dashboard/countries/:code/launch`          | JSON `{}` → `Ack`                                                                         |
| C7 new              | POST `/dashboard/countries/:code/pause`           | JSON `{reason:string}` → `Ack`                                                            |
| C8 new              | POST `/dashboard/countries/:code/resume`          | JSON `{}` → `Ack`                                                                         |

ChecklistItem `{code:string,description:string,state:pass|fail,severity:blocking|warning}`. Example: `{"success":true,"data":{"eligible_to_launch":false,"items":[{"code":"odoo_mapping","description":"Complete company mapping","state":"fail","severity":"blocking"}]}}`. Stable known codes are localized; unknown codes display descriptions.

Laravel validates supported/unique codes (422 unsupported, 409 duplicate), creates an independent legal-page set atomically and refreshes directory/assignments. The current form chooses supported configurations; arbitrary settings editing is not implemented. Odoo company mapping, VAT and currency precision are backend-owned.

Launch recomputes readiness transactionally; only eligible drafts launch, blocking failures reject, warnings do not. Pause requires live non-main country and trimmed reason length 10–250. Saudi main store cannot pause through direct API either. Resume requires paused/eligible state. Invalid transitions return 409. Paused stores reject new shopper orders while existing fulfillment continues. Initial legal publication policy needs D4.

## P. Product availability and country offers — US-157

Existing product actions are required; assignment additionally limits offer reads/sale writes. Aggregates are header-free but must filter unauthorized country rows. Global eligibility write authority requires D2. No aggregate pagination.

| ID / classification | Method and path                                                      | Scope and request → response                                                                                             |
| ------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| P1 new              | GET `/dashboard/products/:id/country-availability`                   | Shared eligibility; none → `S<Availability>`                                                                             |
| P2 new              | PUT same path                                                        | Shared; JSON Availability → `S<Availability>`                                                                            |
| P3 new              | GET `/dashboard/products/:id/country-prices`                         | Assigned aggregate; none → `S<Offer[]>`                                                                                  |
| P4 new              | PUT `/dashboard/products/:id/country-sale-price`                     | Country header; JSON Sale → `Ack`                                                                                        |
| P5 new              | PUT `/dashboard/products/:id/variants/:variantId/country-sale-price` | Country header; JSON Sale → `Ack`; validate variant belongs to product                                                   |
| P6 modified         | GET `/dashboard/products`                                            | Existing filters/page; selected offer projection adds country header and missing_price filter; existing catalog envelope |

Availability `{mode:"all"}|{mode:"specific",country_codes:code[]}`; specific unique/nonempty; all includes future countries without freezing an expanded list.

Offer `{country:Country,variant_id:id|null,variant_sku:string|null,state:available|disabled|missing_price|unsupported_rule,odoo_net_price:Decimal|null,regular_price:Decimal|null,sale_price:Decimal|null,sale_expires_at:string|null,synced_at:string|null,warning?:string|null}`. Unique country/variant pairs. Decimal is a nonnegative string with at most 14 integer/6 fractional digits. Display precision follows country.currency_decimals; never derive prices by FX conversion.

Sale `{sale_price:Decimal|null,sale_expires_at:string|null}`; example AE body `{"sale_price":"89.50","sale_expires_at":"2027-01-01T00:00:00Z"}`. Clear sends both null. Enforce country precision, nonnegative price, sale below regular and future expiry when supplied. Current validation accepts zero (D3). Reject unavailable/unsupported offers. Odoo net/regular/VAT are read-only. Preserve last good synchronized values, distinguish missing from zero and expire sales server-side. Core identities remain shared; Orders retain purchased amounts/currency. Backend enforces cart/checkout/feed availability.

## B/L/Q/N. Country content — US-114/156

All endpoints below inherit authenticated existing resource read/create/update/delete actions, verified assignment and country header. Exact proposed announcements.manage is used for N1/N2. Translation permission alone does not grant item writes. English optional; Arabic required fields specified below. Omitted English on partial/legacy writes must not erase existing translations.

| IDs / classification             | Methods and paths                                                      | Request → response                                                                                                                            |
| -------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| B1–B5 modified                   | GET/POST `/dashboard/banners`; GET/PUT/DELETE `/dashboard/banners/:id` | Multipart below; list `Page<Banner>`, show/create/update `S<Banner>`, delete Ack                                                              |
| L1–L4 modified                   | GET/POST `/dashboard/pages`; GET/PUT `/dashboard/pages/:id`            | **Multipart**, not JSON; list Page, show/create `S<LegalPage>`, update record or message-only success followed by Show. No established DELETE |
| Q1–Q5 modified; Show provisional | GET/POST `/dashboard/coupons`; GET/PUT/DELETE `/dashboard/coupons/:id` | JSON below; list `Page<Coupon>`, show/create/update `S<Coupon>`, delete Ack                                                                   |
| N1–N2 new                        | GET/PUT `/dashboard/announcement`                                      | Singleton; GET `S<Announcement                                                                                                                | null>`, PUT JSON upsert → `S<Announcement>` |

Banner multipart: title[ar] required, title[en] optional; placement=home; position=hero|men|gifts|loyalty; exactly one positive product_id/category_id (other empty); platform=web|mobile|both; optional starts_at/ends_at (end after start); sort_order nonnegative integer; is_active=0|1; image file required create/optional replacement update. Optional image_en file or remove_image_en=1; omission preserves EN artwork, replacement wins. Current serializer omits null schedules: clearing semantics need D5.

Banner response `{id,title:Localized,placement:home|splash,position:string|null,product_id:id|null,category_id:id|null,link_url:string|null,platform,starts_at:string|null,ends_at:string|null,is_active:boolean,sort_order:number|string,image_url:string,image_en_url?:string|null,created_at:string,updated_at:string}`. Splash/unknown positions are compatibility reads, not new form choices. Validate country eligibility of references before publication.

LegalPage multipart: slug, title[ar], title[en], content[ar], content[en], is_published=0|1. Arabic title/content required, EN empty allowed. Response `{id,slug,title:{ar:string|null,en:string|null},content:{ar:string|null,en:string|null},is_published:boolean|0|1,is_system:boolean|0|1,created_at,updated_at}`. Slug uniqueness per country; preserve system flags/reserved slugs; sanitize HTML. Index includes content; Show supports deep links and message-only Update fallback.

Coupon JSON: code, name:Localized (AR required), description:Localized, type:percent|fixed, value:number, max_discount_amount?:number|null, min_order_amount:number|null, starts_at/ends_at:string|null, is_public/is_active/new_customers_only:0|1, usage_limit_total/usage_limit_per_customer:integer|null. Fixed creates omit maximum discount; fixed updates clear with null. Preserve existing amount/percentage/limit/date validation. Response adds id,usages_count,created_at,updated_at; numeric strings are tolerated and backend boolean flags normalized. Codes, usage and redemption are country-scoped; fixed amounts use country currency. No coupon product selector contract exists.

Announcement JSON `{text:{ar:string,en:string},link_url:string,is_active:boolean}`; nonblank AR, optional EN. Link empty, a single-slash relative path (not //, no backslashes), or HTTPS URL. Response adds positive id; GET null means no singleton. Example `{"success":true,"data":{"id":12,"text":{"ar":"توصيل الإمارات","en":"UAE delivery"},"link_url":"/shipping-policy","is_active":true}}`. Server sanitizes text/links and scopes upsert.

## K. Atomic content copying — US-156

K1 new: POST `/dashboard/{type}/:id/copy`; type=banners|pages|coupons|announcements. Authenticate, authorize source read/ownership through source country header and destination writes in every assigned target. Current UI exact keys: banners.create, pages.create, coupons.create, announcements.manage (D2).

JSON `{"target_country_codes":["AE"],"conflict_policy":"reject"}`. Nonempty unique uppercase targets exclude source. Response `{"success":true,"data":{"copies":[{"id":91,"country_code":"AE","is_published":false}]}}`. Exactly one distinct positive new ID per requested target; no source ID, duplicates, extra/missing countries or published copies. No pagination. Normalized is_published=false means inactive for native is_active resources too.

One backend transaction authorizes/checks all destinations, validates natural-key/singleton collisions and creates independent records. 409 collisions reject all; never overwrite. 403/404 access denial, 422 malformed request. Editing/publishing copies never changes source.

US-156 AS01 requires unavailable linked products to produce **unpublished drafts with warnings**, with publication blocked until corrected. It does not require copy rejection for that condition. Proposed extension: `data.warnings?:[{country_code,code:"linked_product_unavailable",record_id,message}]`. Current copy parser does not present warnings; schema and frontend presentation remain D6. Natural-key collisions still reject atomically.

## T. Translation report and authorization — US-114

T1 new: GET `/dashboard/translations/missing?page=1`; authenticated exact translations.manage, assigned selected country/header; legacy Saudi may omit header. Example:

```json
{
  "success": true,
  "data": {
    "counts": [{ "type": "banners", "count": 1 }],
    "records": [
      {
        "id": 91,
        "type": "banners",
        "title": "UAE hero",
        "country_code": "AE",
        "missing_fields": ["title.en", "image_en_url"]
      }
    ]
  },
  "meta": { "current_page": 1, "last_page": 1, "total": 1 }
}
```

Type enum products|categories|banners|pages|coupons|shipping-methods|announcements|templates. Counts/total nonnegative, page/last_page positive, IDs positive, title string, missing_fields string array. Shared rows have country_code:null; scoped rows match header. Response page matches request. Server owns complete counts; list badges inspect only projected fields. Template editing remains gated.

Shared product/category English changes require exact translations.manage plus core action. Laravel rejects unauthorized English diffs while preserving omitted/unchanged fields in legacy full-form submissions. Country-owned content retains item/assignment authorization. Arabic titles/names required; existing optional descriptions remain optional. Odoo imports preserve manual English. Backend/storefront owns Arabic fallback, EN banner exclusion without artwork, template fallback and English-feed exclusion of products without EN titles. No machine/bulk translation API is implemented.

## R/Y/W/H/I/S/M. Operational scope — US-155/157

All endpoints below are modified existing endpoints unless noted. They inherit authentication, existing module action for read/create/update/delete, assigned-country header and standard errors. Lists take positive page plus existing module filters, returning Page<Record>; Show/create/update return S<Record>; delete Ack unless noted. Reject cross-country nested references even if IDs exist.

| IDs       | Methods and paths                                                            | Write schema and record                                                                                                                                                                                                                                                                                                                                                      |
| --------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1–R4     | GET/POST `/dashboard/regions`; PUT/DELETE `/:id`                             | Multipart name[ar], name[en], optional code/sort_order, is_active=0                                                                                                                                                                                                                                                                                                          | 1. Record `{id,name:Localized,code:string                                                                                                                | null,is_active:boolean,sort_order:number,cities_count?:number,created_at,updated_at}`. No established Show.                                                                                                  |
| Y1–Y4     | GET/POST `/dashboard/cities`; PUT/DELETE `/:id`                              | JSON create `{region_id,name:Localized,is_active:boolean,sort_order?:number,boundary:Coordinate[],center:Coordinate}`; update partial corresponding fields. Coordinate `{lat:number,lng:number}`. Record adds id,region:{id,name},created_at,updated_at; boundary/center nullable on read. Validate geographic bounds/geometry and same-country region. No established Show. |
| W1–W5     | GET/POST `/dashboard/warehouses`; GET/PUT/DELETE `/:id`                      | JSON `{name:string,city_ids:id[],is_active:0                                                                                                                                                                                                                                                                                                                                 | 1}`; update partial. Record `{id,name,is_active,created_at,updated_at}`; detail adds cities:[{id,name:Localized}]. Cities must belong to header country. |
| H1–H5     | GET/POST `/dashboard/shipping-methods`; GET/PUT/DELETE `/:id`                | Show provisional for report links. Multipart code,name[ar/en],eta_label[ar/en],is_pickup=0                                                                                                                                                                                                                                                                                   | 1,price,optional sort_order,is_active=0                                                                                                                  | 1; update changed fields only. Record adds id,created_at,updated_at; price number/string, flags boolean. AR name/ETA required; EN optional. Pickup price zero; otherwise nonnegative country-currency price. |
| I1        | GET `/dashboard/warehouse-stocks`                                            | Warehouse selection/filter and page; stock `{id,quantity,stock_status,warehouse:{id,name},product,variant}` with existing display projections. Quantity nonnegative safe integer. Scope warehouse and stocks together.                                                                                                                                                       |
| I2        | PUT `/dashboard/products/:productId/variants/:variantId/stocks/:warehouseId` | JSON `{quantity:nonnegative integer}` → existing success envelope. Validate product/variant and assigned warehouse. Odoo reconciliation policy D7.                                                                                                                                                                                                                           |
| I3 legacy | DELETE same nested stock path                                                | Existing delete success; managed UI does not expose deletion. Backend managed-delete policy D7.                                                                                                                                                                                                                                                                              |
| S1–S2     | GET/PUT `/dashboard/settings`                                                | Singleton S<Settings>, partial JSON below; no pagination.                                                                                                                                                                                                                                                                                                                    |
| M1–M4     | GET `/dashboard/contact-messages`; GET/DELETE `/:id`; PATCH `/:id/status`    | PATCH `{status:new                                                                                                                                                                                                                                                                                                                                                           | read                                                                                                                                                     | resolved}` → S<ContactMessage>; delete Ack; list meta also requires new_count.                                                                                                                               |

Settings fields: free_shipping_enabled:boolean, free_shipping_threshold:number|null, gift_wrap_enabled:boolean, gift_wrap_fee:number, max_addresses_per_user:number, otp_resend_cooldown_seconds:number, guest_order_verification_minutes:number, low_stock_threshold:number, return_window_days:number, vat_rate:number|null. Existing nonnegative amount/integer-limit rules apply. VAT read-only in managed mode; legacy Saudi behavior preserved without granting managed override. No contact-information fields exist here.

ContactMessage `{id,name,email:string|null,phone:string|null,subject,message,status,status_label,user:{id,first_name,last_name,email}|null,created_at,updated_at}`. Status, counts, reads and deletes share scope; customer identity remains shared.

Example: PUT /dashboard/warehouses/8 with header AE and `{"city_ids":[31],"is_active":1}` must reject a Saudi city. Empty list example `{"success":true,"data":[],"meta":{"current_page":1,"last_page":1,"per_page":20,"total":0}}`.

## O/U/J. Orders, Returns, customer order history — US-153/154/155

All are modified existing endpoints. Require existing read/transition action, authenticated verified country assignment and country header; nested order/return/customer relations are authorized server-side. Historical amounts/currency never recompute from selected country, FX or current Odoo prices.

| ID  | Method and path                               | Request → response                                                                                                |
| --- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| O1  | GET `/dashboard/orders/statuses`              | None → S<{value:string,label:string,customer_status:string}[]>; unpaginated                                       |
| O2  | GET `/dashboard/orders`                       | Existing filters + positive page → Page<OrderListItem>                                                            |
| O3  | GET `/dashboard/orders/:id`                   | None → S<OrderDetail> matching ID                                                                                 |
| O4  | PATCH `/dashboard/orders/:id/status`          | JSON `{status:string}` → success envelope, optional detail; absent detail triggers canonical refresh              |
| U1  | GET `/dashboard/return-requests`              | Existing filters/page → S<Return[]> with meta current_page/per_page required, last_page/total optional            |
| U2  | GET `/dashboard/return-requests/:id`          | None → S<Return>                                                                                                  |
| U3  | POST `/dashboard/return-requests/:id/approve` | JSON `{decision_note:string                                                                                       | null}` trimmed → S<Return> |
| U4  | POST `/dashboard/return-requests/:id/reject`  | JSON `{decision_note:string}` nonblank trimmed → existing success, detail optional; refresh canonical state       |
| J1  | GET `/dashboard/customers/:id/orders`         | Positive page → existing paginated order rows restricted to country; customer profile/block/unblock remain shared |

OrderListItem `{id,order_number,display_number,status,customer:{type,name,email:string|null,phone},warehouse:{id,name}|null,placed_at:string|null,items_count:integer,total:decimal-string,currency:string,payment_status:string,is_gift:boolean|0|1}`.

OrderDetail retains identity/customer/warehouse. Display number, customer name/phone and address display strings can be omitted/null. It includes:

- Optional nullable shipping_address:{recipient_name,recipient_phone,city:{id,name}|null,district,street_details}.
- items:[{id,product_name,variant_sku,variant_attributes?:{[key:string]:string},quantity:positive integer,unit_price,discount_amount,line_total,personalization?:{text,language,fee}|null}]; monetary values decimal strings; unsafe attribute keys rejected.
- money:{subtotal,discount_total,shipping_fee,personalization_total,gift_wrap_fee,taxable_amount?:decimal-string,vat?:{rate,amount},vat_amount?:decimal-string,total,currency}. Supply VAT object or legacy vat_amount; both must agree if present. All money values decimal strings.
- coupon existing snapshot; optional nullable loyalty snapshot: points_earned,earned_status,available_on,return_window_days,points_redeemed,amount_applied,amount_due,value_per_point,points_returned,amount_per_point,rule_version_id. Loyalty remains Saudi-only.
- payment:{method,status,reference:string|null,paid_at:string|null}; status_history:[{from_status:string|null,to_status,note:string|null,actor_type,actor_id?:id|null,actor_name:string|null,created_at}]; allowed_transitions:string[]; cancelled_at/created_at/updated_at nullable.
- Optional nullable gift:{is_anonymous:boolean|0|1,message:string|null,wrap:boolean|0|1,wrap_fee:decimal-string,buyer:{type,name,email,phone},recipient:{name,phone,city:{id,name}|null,district,street_details}}. Preserve existing affiliate snapshots; no new affiliate-country workflow.

Status body example `{"status":"processing"}`. Server revalidates transitions atomically; invalid/stale transition returns 409/422 with `{success:false,message,errors:{status:[...],allowed_transitions:[...]}}`. Audit existing fulfillment transitions.

Return `{id,order:{id,order_number,status},user:{id,name,email},status,reason,reason_label,comment:string|null,decision_note:string|null,decided_by_admin?:{id,name,email}|null,decided_at:string|null,created_at,updated_at}`. Reject terminal/incompatible decisions and cross-country linked orders. Current Return payload contains no financial snapshot; the linked order owns money/currency. No dashboard refund arithmetic is invented.

## List query parameters

All listed filters are optional; omitted filters do not constrain results. Page defaults to 1. Boolean query values use 0/1; IDs are positive integers; date filters use valid YYYY-MM-DD with start no later than end. Sort direction is asc/desc. Laravel must allowlist sort fields, never interpolate arbitrary query text. Country scope applies before filtering/counting.

| Endpoint                             | Current filter names / allowed sorting                                                                              |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| O2 Orders                            | search, status, payment_status, date_from, date_to, warehouse_id, is_gift, is_guest                                 |
| U1 Returns                           | order_id, date_from, date_to, sort_by=created_at/status, sort_dir                                                   |
| M1 Contact messages                  | created_from, created_to, sort_by=created_at/status/name, sort_dir                                                  |
| B1 Banners                           | platform=web/mobile/both, is_active, active_now, sort_by=sort_order/created_at/starts_at, sort_dir; no search field |
| L1 Pages                             | search, is_published, sort_by=created_at/slug, sort_dir                                                             |
| Q1 Coupons                           | type=percent/fixed, is_currently_valid, date_from, date_to, sort_by=created_at/code/type/is_active, sort_dir        |
| R1 Regions                           | is_active, sort_by=sort_order/name/code/created_at, sort_dir                                                        |
| Y1 Cities                            | is_active, sort_by=sort_order/name/created_at, sort_dir                                                             |
| W1 Warehouses                        | city_id, created_from, created_to, sort_by=id/name/created_at, sort_dir                                             |
| H1 Shipping                          | sort_by=sort_order/code/created_at, sort_dir                                                                        |
| I1 Inventory                         | warehouse_id, search, product_id, stock_status, existing allowlisted sort_by, sort_dir                              |
| J1 customer orders / T1 translations | page only                                                                                                           |

For example, `GET /dashboard/orders?page=1&warehouse_id=8&is_gift=0&date_from=2026-12-01` with AE header must never include SA orders, even if an explicit warehouse ID belongs to SA. Preserve existing module search/lookups separately from these serialized filter forms; adding country scope must not introduce an unvalidated arbitrary sort or filter field.

## Public projection and minimum integrated scenario

These are storefront-owned public contracts, not authenticated staff endpoints. Resolve valid public country and published/live eligibility; vary cache by country and language. Synthetic fixtures do not prove persistence.

- GET `/home`, header AE and Accept-Language ar/en: admin banners expose **image_en_url**; public fixtures expose **image_url_en**. Preserve distinct serializers and explicitly map the same stored EN asset. English storefront excludes banners without EN artwork. Retain placement/platform/date filtering.
- GET `/pages/:slug` for privacy-policy, terms-and-conditions, return-policy, shipping-policy: project country-specific published title/content with agreed Arabic fallback. Exact public envelope and provisioning publication policy require storefront agreement D4; generated fixture text is not persisted admin content.
- Announcement projection is proposed, not confirmed in /home: recommended optional `announcement:{id,text:string,link_url:string}|null` for the selected public country/language. Placement/envelope/fallback require D4. Dashboard singleton shape above is current.

Minimum acceptance: snapshot SA and AE public content; publish/edit an AE banner or legal page; read AE public response and see the change; read SA and confirm its relevant content unchanged. Repeat EN artwork removal/exclusion. The sole shared mock owner must persist admin writes and project them publicly. Missing operational mock endpoints remain approved deferrals; no second server.

## Decisions and dependencies requiring agreement

| Decision | Agreement required                                                                                                            | Frontend implication                                                                                                             |
| -------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| D1       | Country directory permission union for lifecycle/assignment consumers; global visibility versus assigned configuration detail | Return ManagedCountry superset; do not block assignment editing behind countries.manage or leak configuration                    |
| D2       | Canonical Phase 1 actions; copy/announcement keys; global availability authority; field-level English authorization           | Exact countries.manage/translations.manage remain fixed; no display-role grants                                                  |
| D3       | Zero-sale acceptance, precision catalog, expiry timezone, unsupported Odoo rules                                              | Current UI permits zero, validates precision/future dates; cannot write Odoo values                                              |
| D4       | Legal provisioning/publication and public page/announcement envelopes/fallback                                                | Integrated public propagation remains unverified until persisted projection exists                                               |
| D5       | Multipart schedule clearing and upload constraints                                                                            | Omitted null dates cannot express unambiguous explicit clearing                                                                  |
| D6       | Draft-copy warning schema and collision keys                                                                                  | Warning presentation pending; no multi-request cloning workaround                                                                |
| D7       | Inventory editing versus Odoo authority, synchronization/last-good values, managed deletion                                   | No frontend sync engine                                                                                                          |
| D8       | About Us/contact schema/ownership; editorial Testimonials ownership; shared Store Ratings order-origin country/redaction      | Existing About Us hero/story/vision/mission/features is not contact settings; Testimonials are not product reviews; gates remain |
| D9       | Home sections beyond placements; SEO fields; payment display/configuration; notification templates                            | Missing frontend modules/contracts, not purely backend-only work                                                                 |
| D10      | Country reports/exports and integration configuration/log ownership                                                           | No invented screens; exports/downloads need reauthorization and country-filtered totals; redact integration secrets              |

Backend owns record/assignment enforcement, transactional copy, independent publication, readiness, Odoo pricing/VAT, checkout/feed rules and preserving manual English. Remaining contracts and deferred acceptance mean this is not a production-readiness declaration.

## Final feature completion contracts (2026-12-08)

These additions supersede D6 and the About Us/contact/Store Ratings/SEO portions of D8/D9 above. They are implemented frontend contracts proposed for Laravel agreement, not evidence of deployed backend support. Standard authentication, errors, exact action permissions, record ownership and assignment enforcement from section 1 still apply. No additional mock server or CRUD fixtures are required.

### CC1–CC2 — country contact settings (US-113 UI 7–8; BR-15)

New GET and PUT `/dashboard/countries/:code/contact-details`. Both require exact `countries.manage`, assignment to path code, and matching `X-Country-Code`; no pagination/query parameters. GET may return empty strings for an unconfigured draft. PUT JSON requires `{email:string,phone:string}`: trim, valid email, international E.164 `^\+[1-9]\d{1,14}$`. Response for both: `{success:true,data:{country_code:code,email:string,phone:string}}`; response code must match path. Example AE PUT `{"email":"help@example.test","phone":"+971501234567"}`. HTTP 200; 401/403/404/422 standard errors. Unknown countries fail, not upsert. No VAT/currency writes are introduced.

After save, update the public country's contact page and recompute launch readiness; missing contact details block launch server-side. Frontend updates only this contact cache and its exact checklist. Pending writes retain target country/session; revoked assignment or session replacement suppresses reconciliation. Endpoint/field names are provisional; required contact behavior is confirmed by v0.2.

### AU1–AU2 — About Us static-content adaptation (US-156 description; US-114)

Existing GET `/dashboard/about-us` and multipart POST same path with `_method=PUT` now accept the explicit country header. Legacy header-free Saudi compatibility remains. Ownership follows this module's static-page content function under US-156; it is not the Contact Details editor and not a shared review resource. Preserve existing Phase 1 item permissions and enforce assignment/record ownership server-side.

Response `{success:boolean,message:string,data:{id:number,hero_title:LocalizedNullable,hero_subtitle:LocalizedNullable,hero_image_url:string|null,story:LocalizedNullable,vision:LocalizedNullable,mission:LocalizedNullable,features:[{key:string,title:LocalizedNullable,subtitle:LocalizedNullable,icon_url:string|null}],created_at:string,updated_at:string}}`. LocalizedNullable accepts missing/null EN on reads and normalizes it to null, never fabricating an English translation.

Multipart fields: hero_title[ar/en], hero_subtitle[ar/en], story[ar/en], vision[ar/en], mission[ar/en], optional hero file; when features are changed, send indexed features[i][key] for existing records, title[ar/en], subtitle[ar/en], optional icon file. Existing full-text and changed-collection semantics remain. Arabic text required; English may be empty. Omitted media preserves it; no unsupported remote-media deletion. Preserve stable feature keys/order and authoritative returned content. No pagination. Standard 401/403/422 errors. Country creation/migration must provision a valid country singleton or an explicit setup response; no browser cloning or fabricated default content. Public projection and migration remain backend work.

### SR1 — shared Store Ratings historical order projection (Appendix B / EPIC-08)

Keep GET `/dashboard/store-ratings` and PATCH `/dashboard/store-ratings/:id` shared and header-free; existing read/moderation actions and envelopes remain. Add optional nullable `order.country_code` (uppercase ISO alpha-2) beside id/order_number. No selected-country filtering or ownership migration for rating records.

Managed clients link to `/dashboard/orders/:id?country=ae` only when the historical order country is known and assigned. Missing/null/malformed/unassigned origin renders the order number as plain text. Legacy Saudi may use an origin-free link only when the field is omitted, not when explicitly invalid/null. Backend must redact unauthorized order metadata as appropriate and enforce order detail authorization even when a link is forged. Moderation retains shared cache invalidation and now suppresses previous-session completion feedback.

### K1 extension and B4 publication — US-156 AS01

The existing atomic copy envelope may additionally return `data.warnings:[{record_id:positive integer,country_code:code,code:"linked_product_unavailable"}]`. Optional server message is ignored in favor of localized text. Each warning must refer to a returned unpublished banner copy with matching target code; foreign IDs/countries reject parsing. Example:

```json
{
  "success": true,
  "data": {
    "copies": [{ "id": 91, "country_code": "AE", "is_published": false }],
    "warnings": [{ "record_id": 91, "country_code": "AE", "code": "linked_product_unavailable" }]
  }
}
```

Legacy no-warning response remains supported. Copies stay independent drafts. The dialog shows warnings, stays open for review and disables another submit until closed/reopened. No frontend cloning loop.

Banner Show/Update may return `publication_blockers:["linked_product_unavailable"]`; omitted/empty means no reported blocker. A blocked draft's active control is disabled. Staff correct the destination and save the draft first; only an authoritative response clearing blockers permits a later publish. Laravel recomputes eligibility for every publish and rejects blocked publication with 422/409 even if metadata was absent/stale. Natural-key collisions still reject the whole copy transaction; an unavailable linked product does not.

### SEO1–SEO2 — shared product SEO (US-114 description; US-040)

New GET/PUT `/dashboard/products/:id/seo`, shared/header-free. Current editor requires exact `products.update` and `translations.manage`, in addition to normal authenticated product access. Backend must enforce these proposed action mappings, including field-level English authority. No country-specific SEO record is introduced. No pagination.

PUT JSON `{meta_title:{ar:string,en:string},meta_description:{ar:string,en:string}}`; both objects/fields required in this dedicated form, EN may be empty. A nonempty EN value requires its corresponding AR value. Empty metadata remains unset for the existing storefront fallback; this does not make the product's required Arabic name optional. No invented character limit, canonical, robots, keywords or SEO scoring controls.

GET/PUT response `{success:true,data:{product_id:positive integer,meta_title:{ar:string,en:string},meta_description:{ar:string,en:string}}}`; ID must match. Example `{"success":true,"data":{"product_id":9,"meta_title":{"ar":"قلادة","en":"Necklace"},"meta_description":{"ar":"وصف القلادة","en":""}}}`. Standard 401/403/404/422 errors. Preserve manual SEO through Odoo sync. Saving updates this shared product's SEO cache and translation-report counts. Backend owns public metadata/fallback. Confirm names and fallback policy before integrating; absence of Laravel did not prevent this minimal editor.

### Prerequisite boundaries

The final matrix at the top of TRACEABILITY.md enumerates exact prerequisite stories and missing business/UI rules for sales/reports/exports, payments, notification templates, home sections, integrations, Odoo mapping and synchronization logs. Their read/write schemas cannot be made reliable merely by inventing generic tables. Testimonials retain their existing contract and gate pending an explicit shared-review-versus-country-marketing ownership decision. Category SEO is not in US-114's enumerated category requirement. Existing settings fees remain scoped; a new global engraving-fee editor needs an ownership decision relative to per-product personalization pricing.

US-156 flow 5 already specifies new-country legal pages as unpublished copies requiring review/publication before launch. This is a confirmed rule, not an open D4 publication-policy choice; only the public envelope/projection and provisioning implementation remain to agree.
