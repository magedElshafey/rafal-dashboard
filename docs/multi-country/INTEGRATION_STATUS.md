# EPIC-12 integration status — D01 checkpoint

## Final Dashboard UX refinements, 2026-12-15

The topbar identifies a single market without a selector and keeps the market code visible for multiple markets. Translation report announcement links follow the destination permission. Banner validation reveals and focuses the first actionable invalid control, including the English upload button for `image_en`.

Banner filter counts and filtered empty states use applied narrowing filters, including explicit false. Clearing preserves sorting, country, content scope and unrelated URL state. Failed refreshes retain cached empty results and offer Retry. The filter and Banner create drawers return keyboard focus to their openers.

Local Chrome verification used fixtures in English LTR and Arabic RTL at 360, 768 and 1280 CSS pixels. Products used cards at the two smaller widths and a horizontally scrollable desktop table. Live Banner save enforcement and RAF-787 outgoing serialization remain independently unverified.

## D01 checkpoint

Updated 2026-12-12. `references/MULTI_COUNTRY_INTEGRATION_GUIDE.pdf` is the approved backend contract and business behavior source, including Section 8 differences. D01 covers country management and country-owned settings; the wider integration remains in progress.

- Implemented numeric-ID dashboard country list, detail, create, update, activation, deactivation and delete using `countries.view/create/update/delete`. Country code and currency are immutable on update; default countries cannot be deactivated or deleted. Laravel handles in-use delete conflicts.
- Country navigation and settings entry use `countries.view`. The selector reads the public `/countries` directory, independent of historical staff assignments. Successful writes invalidate dashboard country list/detail and public directory queries.
- VAT, free-shipping, gift-wrap and affiliate minimum payout are edited on the country form. Legacy Settings and Affiliate Settings forms no longer send these country-owned values; affiliate `min_payouts` is read-only.
- The configured public `/countries` endpoint returned a successful active-country directory with the documented seven fields. Focused D01 tests passed locally. Authenticated dashboard CRUD could not be exercised without authorized test credentials/data; no manual smoke test was run.
- Product pricing, content, orders, loyalty and affiliate workflows remain outside D01 and are not claimed complete. Existing Partial Returns route work was preserved.

## D02 product and variant pricing checkpoint — 2026-12-12

- Integrated Laravel `prices[]` for product and variant create/update using numeric country IDs, including inactive countries. Product create requires a country price; changed updates send the complete intended rows, while unchanged pricing is omitted. Decimal strings and KWD precision are preserved without conversion.
- Product list uses the documented `country_id` parameter for country price filtering and sorting. Legacy availability, country offer, and top-level pricing controls are removed from active product forms and outgoing requests.
- Focused service, utility, and page tests and TypeScript passed; coverage includes price-row preservation, unchanged omission, and three-decimal amounts. Authenticated Laravel writes still require authorized test credentials/data; no browser smoke test was run.
- D02 correction: untouched discount timestamps and country rows are preserved on updates. Explicit empty `prices: []` uses JSON; clearing all prices while uploading images is blocked because the guide documents no multipart encoding for an empty array. The unsupported Product SEO edit endpoint was removed from the active edit page. Focused tests: 141 passed; TypeScript passed.
- Backend limitation: `/dashboard/countries` requires `countries.view`, so product staff without that permission cannot load numeric country IDs or inactive country options for pricing. The public directory lacks those options; backend read access is needed without weakening authorization.

## D02 stock restoration checkpoint — 2026-12-12

- Re-enabled the existing variant warehouse stock rows on product creation and the add/edit/remove stock controls on product edit. Selected-country warehouse lookup and stock reads/writes use existing endpoints and scoped cache keys; the Laravel guard allows the nested stock PUT/DELETE routes.
- The approved guide changes product pricing but does not specify stock-route permissions or remove the legacy stock routes. Live stock writes and permission behavior remain unverified without authorized backend credentials/data.
- Stock submit correction: authenticated Laravel profiles without obsolete country assignments are accepted by the session/country mutation guard. The stock drawer now shows inline required-field, forbidden-country and save errors instead of silently swallowing a blocked submission. Focused SA regression covers the PUT path; live write remains unverified.

## D03 content and operations checkpoint — 2026-12-13

- The approved Laravel guide remains authoritative. Categories, banners, testimonials, pages and blog posts now send nullable numeric `country_id` ownership; new forms default to the selected country and allow explicit shared ownership. Lists use exact `country_id` filters with an unfiltered view for shared rows. Category parent choices follow matching country ownership; existing About Us, Contact and Why Rafal remain shared.
- Coupons and shipping methods send required country IDs, keep currency amounts as decimal strings, and leave percentages numeric. Used coupons lock country selection; changing a shipping method's country clears its price and requires a replacement. Regions send country ownership on create and filter by numeric country ID; cities retain their selected-country request and cache scope.
- Backend blockers: country options require `/dashboard/countries` (`countries.view`), which content or operations staff may lack. Blog post update is not documented in the guide or present in the existing module, so no speculative edit endpoint was added. Live authenticated writes and city filtering still need manual smoke verification.
- Validation: 87 directly affected service and D03 contract tests passed; focused category, coupon and shipping form regressions passed; changed-file formatting, lint and TypeScript passed. No browser or production build was run.

### D03 category rendering and query checkpoint — 2026-12-13

- Arabic-only Laravel category names now render in English via Arabic display fallback; empty description arrays and null shared ownership map safely. Invalid list responses remain query errors. The closed category drawer no longer starts a hidden unfiltered parent query.
- Exact country filtering and the All Content list remain separate. Category writes invalidate only relevant country and all-content/parent lists. Authenticated country consumers share one query hook with a 30-minute stale time; public and authenticated directories retain separate keys. Dashboard focus refetch was already disabled.
- Focused category, country-filter, country-management and product-list tests passed after correcting stale category test expectations; TypeScript, changed-file lint and formatting passed. Manual authenticated smoke check remains outstanding.

## December 13 release-candidate checkpoint

- Phase 00 VERIFIED. Clean dev at 61a3ae46a8a3c65394d3663a19f8680119e43a3a, expected HTTPS origin, guide v1.0 sections 4.4–4.6, 7 and 8 inspected.
- Phases 01–04 IMPLEMENTED pending consolidated verification. Orders accept historical currency objects and strings. Customer lifetime spend keeps decimal strings and response currency. Loyalty writes require a directory ID, ledger and summary use country ID, and settings/history use the request header. Affiliate lists, detail, export and payout lists accept the directory ID. Staff payout decisions retain the existing endpoint safeguards.
- BE01 country directory permissions, BE02 blog update, BE03 regular-staff stock permissions, GAP01 location list ownership, and GAP02 authenticated D03 smoke remain open. No location changes. Affiliate self-service wallets and payout submission belong to the separate affiliate panel. Dashboard loyalty CSV has no existing workflow or documented URL in the guide or loyalty API notes.

### Phase disposition and verification

| Phase | Status | Evidence and outstanding review |
| --- | --- | --- |
| 00 Repository | VERIFIED | Clean starting tree on dev, expected HTTPS origin and approved guide. |
| 01 Orders | VERIFIED | Global list is labeled in English and Arabic. List and detail accept historical currency strings and metadata. Backend decimal strings retain their precision. Existing request/cache isolation and backend-driven transitions remain in place. Authenticated legacy profiles can use allowed transitions. |
| 02 Customers | VERIFIED | Customer list uses the request-country header and a country-specific list cache key. Lifetime spend renders the returned currency and exact decimal string. Customer orders retain their historical currencies. |
| 03 Loyalty | IMPLEMENTED | Settings and history reads use X-Country. Settings writes and point adjustments require a numeric ID. Summary and ledger reads use country_id. Tests exercised scoped requests, settings serialization, cache reconciliation and mocked adjustments. CSV route confirmation remains BLOCKED. |
| 04 Affiliates and payouts | VERIFIED | Staff lists, detail, export and payout list use country_id. Balances and commission/payout history preserve monetary strings and returned currencies. Minimum payout amounts are displayed read-only. Decisions retain permission, duplicate and uncertainty guards. Self-service affiliate-panel routes are outside this dashboard. |
| 05 Regression closure | VERIFIED | TD01's expectation was updated to the implemented country-owned VAT rule. Eight failures also reproduced in an isolated copy of the starting commit. Details below. |
| 06 UI | IMPLEMENTED | Selector follows language and direction and displays currency. Pricing rows exclude other rows' countries, show currency and precision, and identify invalid amounts at the field. Variant and stock alignment updated. Keyboard and form interactions tested in jsdom. Browser visual review is DEFERRED. |
| 07 Cleanup | VERIFIED | Removed the unused product market editor, its obsolete endpoint adapter, its endpoint-specific test, and unused legacy type fields. Kept the Laravel unsupported-route guard, current pricing/stock regression coverage and original reference documents. |
| 08 Consolidated checks | VERIFIED | TypeScript, lint for changed TypeScript/TSX files, Prettier for changed source/locales, Git whitespace validation and the Vite production build passed. Bundle size warning remains. Authenticated smoke and final QA approval are DEFERRED. |

Current-session Vitest runs used mocked HTTP. The expanded 76-file run covered 994 tests (958 passed, 36 failed initially). The seven affected files were rerun after correcting the currency suffix rendering and selector expectations: 119 passed and eight failed out of 127. The eight failures matched the starting commit comparison (61 passed, eight failed across four baseline files). Across the expanded set, the latest result per test is 986 passed and eight baseline failures. The final three service suites with explicit country and decimal assertions passed all 69 tests. These runs overlap.

The six ProductDetailsPage failures concern expected GET counts, section order and retry controls after the earlier country-price directory/section integration. The other two are the existing variant-conflict toast expectation and the Store Ratings order-link expectation. No changes to those unrelated behaviors. No browser or authenticated API test was run this session. The supplied December 13 QA report records successful shared category CRUD and exact filtering, and KWD coupon/shipping input blur checks; persistence, location filtering, regular-staff permissions, focus and deduplication still require live verification.

Review package: rafal-dashboard-review-61a3ae4-20261213 under the developer's local Temp directory. It contains the diff from the starting SHA, Git status, untracked inventory, engineering report, cleanup manifest and eight grouped smoke checks.

### Final senior review corrections — December 13

- Loyalty settings and wallet requests (VERIFIED). Guide v1.0 §4.5 explicitly permits either country_id or X-Country on settings GET. The selected-country GET uses the header and does not require countries.view. Settings PUT and adjustments retain numeric country_id. Customer summary and ledger use the numeric query filter. Rule history keeps its country header and scoped key; §4.5 specifies per-country versions without specifying a numeric history filter.
- Money (VERIFIED). Settings response, form state, validated money values and writes retain decimal strings. Write serialization pads to the authenticated country currency precision and rejects excess precision without rounding. Kuwait 1.125 and 5 serialize as "1.125" and "5.000". Point counts and percentages remain numeric.
- Affiliate isolation (VERIFIED). A selected country with a pending, missing or failed authenticated directory record has a separate query key, disabled reads and a guard against manual unscoped fetches. Export requires the resolved ID in selected-country mode. Unselected lists and exports retain their existing behavior. Summary labels use a consistent returned row currency where available, with the resolved country's currency as the fallback for scoped totals (§4.6). No additional totals-currency field or public-directory fallback was introduced.
- Cache reconciliation and payouts (VERIFIED within mocked scope). Deferred settings saves and point adjustments completed after a KW-to-AE switch updated the KW cache and invalidated only its history or ledger. The existing scopedKey prefixes and mutation guards required no change. Payout decision tests covered the existing staff authorization, identity, duplicate/uncertain outcome and stale-session guards. No live payout operation was performed.
- Focused checks: 135 tests passed across 13 files, TypeScript passed in one run, and git diff --check passed. The eight previously reproduced baseline failures and the existing backend/live QA gaps remain recorded above. No build or broader suite was run for this correction.


## Round 02 deployed QA follow-up — 2026-12-13

Baseline: `dev` at `ff1798e73e98772a6a002ae12f5f3c35a042778a`. Requests below used the signed-in QA Dashboard and its HTTP client against `https://api.rafal.shop/api/v1`. Directory and inventory captures include page-generated requests. Create comparisons replayed multipart payloads through the deployed client. The frontend corrections are local.

### BUG-02 — Saudi entries in AE and KW directories

The authenticated country directory returned SA = 1, AE = 2 and KW = 3. The region screen sent `GET /dashboard/regions?country_id=2&page=1` with `X-Country: AE` and the equivalent request with ID 3 and header KW. Each returned **200**, 14 rows, all with `country_id: 1`. For both countries, `GET /dashboard/cities?page=1` returned **200** and all 15 first-page cities belonged to those Saudi regions. The warehouse picker uses that city query. Country codes scope the query keys, and the region key also includes the numeric ID. Public `GET /regions` returned 14 rows for SA and zero for AE and KW.

The Dashboard API returned Saudi-owned records with the selected country explicitly supplied. Guide v1.0 distinguishes the country-scoped Storefront directories from Dashboard §4.3, which specifies region ownership but does not promise a Dashboard list filter. No client filter was added. Backend/product QA must confirm the intended administrative directory scope and whether a warehouse may be assigned a city from another country.

### BUG-07 — product create rejected optional discount values

`POST /dashboard/products`, multipart, `X-Country: SA`. The fixture used Saudi category 23, unique product and variant SKUs, an Arabic name, a synthetic PNG, inactive product, cart maximum 1, base prices `1:21.25` and `3:1.125`, variant override `3:1.375`, and warehouse 1 quantity 2. With the absent discount percentage, end date and personalization fee serialized as text `null` on both price rows, Laravel returned **422**. Exact validation messages:

| Field | Backend message |
| --- | --- |
| `prices.0.discount_percentage` | يجب أن يكون حقل prices.0.discount_percentage عددًا صحيحًا. |
| `prices.1.discount_percentage` | يجب أن يكون حقل prices.1.discount_percentage عددًا صحيحًا. |
| `prices.0.discount_end_at` | يجب أن يكون حقل prices.0.discount_end_at تاريخًا صحيحًا. |
| `prices.1.discount_end_at` | يجب أن يكون حقل prices.1.discount_end_at تاريخًا صحيحًا. |

Omitting the absent optional price fields returned **201**. A separate detail GET confirmed both exact base prices, the three-decimal override, and quantity 2 in warehouse 1. Product create now omits absent price fields and retains supplied values, including zero. Product, variant and stock travel in one POST, with no secondary client write. The fixture's stock, variant and product were deleted in dependency order (all **200**). Product detail then returned **404** and the fixture SKU search returned no matching product. Recheck the create form after deployment.

#### BUG-07 follow-up — multipart Product Update with a PNG

Guide v1.0 §4.2 defines `prices` as optional on update and a complete replacement when present. Authenticated QA used `PUT /dashboard/products/{fixture}` with `images[]` and a separate detail GET after each write.

| Update | HTTP | Persisted result |
| --- | --- | --- |
| Upload image, omit entire `prices` array | 200 | Both SA and KW rows retained their original values. |
| Change KW base price, send optional KW fields as literal `"null"` | 422 | Laravel rejected `prices.1.discount_percentage` (integer), `discount_end_at` (date) and `personalization_fee` (number). Both prices remained unchanged. |
| Submit both rows, omit absent KW optionals | 200 | KW changed from `1.125` to `1.375`. SA retained base `21.25`, discount 10, its original expiry and fee `2.25`. |
| Clear existing SA optionals by omitting them in the submitted SA row | 200 | SA discount, expiry and fee read back as null. Both countries remained. Restoring the populated row via JSON and then sending empty multipart values independently produced the same clear. |
| Submit KW as the only replacement row | 200 | Only KW remained. |

The multipart serializer omits null optional fields within complete price rows. Image-only edits omit the entire array, and JSON updates retain native nulls. A distinct PNG changed the image ID while preserving the corrected prices. The detail response showed one image before and one after; append-versus-replace media behavior remains a separate QA question. Both disposable products were deleted and subsequent detail reads returned 404.

### BUG-05 — inventory HTTP 200 rejected by the frontend parser

With `X-Country: AE`, warehouse 1 was listed and `GET /dashboard/warehouses/1` returned **200** with city ID 3. `GET /dashboard/warehouse-stocks?warehouse_id=1&page=1` returned **200**, 15 of 27 rows, all 15 for warehouse 1. A product name contained only `ar`. The parser required a string `en` on every row, so it rejected the entire page and showed retry. The parser now accepts absent English and supplies the empty translation expected by the existing localized display. Regression tests cover missing English alongside stock identity and quantity checks. The QA account can read warehouse 1 under AE; the warehouse response carries no ownership field. Backend/product QA must confirm business eligibility independently. Recheck inventory rendering after deployment.

### BUG-03 — shipping create requires English and display order

`POST /dashboard/shipping-methods`, multipart, `X-Country: SA`, `country_id=1`. Comparisons used a unique code, Arabic name and ETA, price zero, inactive delivery, pickup off and display order zero. Sending both English fields blank and omitting both produced the same **422** errors:

| Field | Backend message |
| --- | --- |
| `name.en` | حقل الاسم (بالإنجليزية) مطلوب. |
| `eta_label.en` | حقل مدة التوصيل (بالإنجليزية) مطلوب. |

Omitting display order also produced `sort_order: حقل ترتيب العرض مطلوب.` With both English fields supplied and display order zero, create returned **201**. The fixture was deleted (**200**) and was absent from the follow-up list. The create form now requires both translations and display order and directs Arabic-tab users to the English fields. Guide v1.0 §4.3 specifies shipping country/price behavior and is silent on these translation fields. The deployed validator conflicts with the historical optional-English requirement. Recheck Arabic-only validation and bilingual creation after deployment.

### BUG-06 — WebGL2 city dialog crash

MapLibre can throw during construction before its error listener is registered. The canvas now routes this failure to the editor's existing localized retry and Advanced Coordinates controls. Manual coordinates use the same geographic validation. Focused tests cover successful initialization, constructor failure without coordinate writes, and editor recovery. A GPU-disabled browser smoke check on the released change remains open.

### Verification

175 focused tests passed, including the three shipping create-page cases selected from the page suite. TypeScript, changed-source formatting, changed-file ESLint, Git whitespace checks and the production build passed. Vite reported chunks over 500 kB. All successful disposable writes were cleaned up. The remaining release checks are post-deployment UI smoke and the two backend ownership/scope decisions above.


## Round 03 targeted QA — 2026-12-13

**Deployment.** The initial worktree and index were clean on `dev` at `907d03d6a3be335e0475c1c7e82a8158d44787c7`, matching local `origin/dev`. GitHub marked production deployment `8513008103` successful for that SHA. The signed-in custom domain served `index-DoVzoFxJ.js`. The custom domain did not independently expose a SHA. The following observations verify both serialization fixes on the deployed UI.

**BUG-07, actual create form.** In the Arabic SA Dashboard, the disposable inactive product used category 23, cart maximum 1, a PNG, SA (ID 1) base price `21.25`, KW (ID 3) base price `1.125`, KW variant override `1.375`, and warehouse 1 quantity 2. Both discount percentages and expiry inputs were left blank. The form initializes price optionals to null and displays them as empty inputs. Its write conversion normalizes empty percentages and dates to null, validates the country rows, and the multipart serializer omits the absent optionals. The browser sent `POST /dashboard/products` with `X-Country: SA`, both country IDs and exact base prices, the nested override and stock, and no discount keys. Laravel returned **201**, with no field errors. The form navigated to edit. A fresh load showed both base prices and four blank discount fields. Product detail subsequently confirmed the override and stock. The earlier reported failure could not be attributed to this deployment; reproducing it would require the failing tab's entry asset, outgoing fields and HTTP status or local validation state.

**BUG-11, deletion restriction and feedback.** With the fixture variant and stock present, `DELETE /dashboard/products/48` returned **409** with only `success` and `message`. The message was “لا يمكن حذف المنتج لأنه ما زال يحتوي على خيارات. يرجى حذف خياراته أولاً.” This explicitly requires variant removal. The frontend recognized the English response only. It now recognizes the observed Arabic variant-specific 409 and shows the existing localized guidance. The delete action performs no cascade. After explicit cleanup approval, the fixture SKU, variant ID 73 and warehouse 1 stock were verified. Separate stock, variant and product DELETE requests each returned **200**. The final detail GET returned **404**.

**QA-09, media.** The same editor submitted a distinct PNG through its multipart PUT. Fresh detail showed one image, ID 146. The preceding controlled Round 02 comparison recorded the ID changing from 140 to 141 with count one. The editor advertises append behavior, consistent with the older product integration notes, but the current v1.0 guide does not define product media replacement. Backend/product must confirm intended semantics before the UI promises append or warns that replacement is intended.

**QA-10, expiry.** In the Africa/Cairo browser, the SA price input was `2027-12-13T12:00` (UTC+02:00). The actual multipart PUT sent `2027-12-13T10:00:00.000Z`. Laravel returned **200**. A fresh detail GET returned `2027-12-13T10:00:00+03:00`, which denotes a different instant. The reopened editor displayed `2027-12-13T09:00`, the Cairo representation of that response. The unchanged KW row retained `1.125` and null discounts, with both optional keys absent from the PUT. Guide §4.2 illustrates a UTC expiry; it does not establish the intended input/display timezone. Backend/product must confirm whether expiry means an absolute instant or country-local wall time and how offsets should be interpreted.

**Verification.** 69 focused tests passed across the product service, pricing and deletion hooks. The deletion hook tests cover the English and Arabic conflict responses. TypeScript, changed-file ESLint, formatting and Git whitespace checks passed. The deletion test emitted a React act-environment warning.


## Targeted UX sprint — 2026-12-13

The worktree and index were clean on `dev` at `a652869`. Browser observations used the signed-in QA Dashboard and an isolated local table fixture. All affiliate API checks were reads.

| Finding | Evidence and disposition |
| --- | --- |
| DB-01 · Product Create route | A fresh tab opened the Arabic SA form, and an already-loaded Dashboard tab navigated from Products to Create through the UI. Both rendered. Product Create uses a lazy import. The route boundary offers a user-confirmed refresh and the preload listener reports recognized chunk errors. The original failing tab and asset response were unavailable, so its cause remains open. Route and recovery code stayed as reviewed. |
| DB-02 · English product name | The QA account saw a disabled name and generic permission text. The shared product translation editor requires the exact `translations.manage` grant (US-114). New English and Arabic guidance beside the disabled editor explains that the user can save Arabic and ask an authorized staff member to add English. The permission check still controls input access. |
| DB-03 · Shared tables | The scroll wrapper did not inherit the table's accessible name. An overflowing wrapper now becomes a named, keyboard-focusable region with a visible focus outline and native horizontal scrollbar. Resize observation removes the extra tab stop when the table fits. No sticky columns were needed in the checked layouts. |
| DB-04 · Affiliate money | Authenticated KW list/detail GETs with `country_id=3` returned 11 list rows. For the same affiliate the list had `pending`, `approved_unpaid` and `paid` explicitly set to `"0.000"`. Detail omitted these root fields and returned `balances.pending`, `balances.approved` and `balances.paid`, each `"0.000"`, in KWD. The December 1 affiliate integration notes confirm the endpoint-specific approved paths. Detail now reads the nested balances, retains flat-response compatibility when the container is absent, and leaves null or missing amounts unavailable. List totals and individual balances keep their separate sources. No backend clarification is needed for this mapping. |
| DB-05 · Affiliate query states | Resolving the selected country ID disables the list query temporarily. During that interval its previous loading flag was false and the page rendered an empty list. Directory resolution now shows loading, and a missing/failed country lookup shows an error with directory retry. Only a successful empty list gets the empty state. A loading header uses a placeholder for the unconfirmed count. Existing country-scoped cache keys and same-key background refetch behavior remain in use. |
| DB-06 · Loyalty preview | The preview now uses the existing Intl number-formatting approach with the selected currency's fixed precision on the order and reward amounts. The focused KW case reads `500.000 KWD`, 50 points, `2.500 KWD` and 0.5%. Calculations and settings writes were outside the change. |

**Responsive evidence.** Chromium emulation covered 390, 768 and 1440 CSS px with Arabic RTL and English LTR. English was selected through the app's i18n runtime in the QA tab. The country selector, product pricing rows, variant and warehouse stock controls fit at each width. The affiliate list showed 11 mobile cards at 390/768 and a desktop table at 1440. Filter surfaces measured 390/480/480 px and Create Affiliate drawers 390/480/560 px with no measured horizontal clipping. In a local fixture using the changed table at all three widths, a physical arrow key scrolled 40 px in LTR and −40 px in RTL; Tab reached the action control from the named scroll region. Both temporary QA tabs were closed and the local fixture was removed.

**Verification.** 33 focused tests passed across six files. TypeScript, changed-file ESLint, formatting and Git whitespace validation passed. One production build passed with the existing large-chunk warning. The final loading-count placeholder was subsequently type-checked and tested. Under Node 24 the router HTTP-status tests encountered a Node/jsdom AbortSignal mismatch and the route-registration case timed out under load. All 23 route tests passed under installed Node 23.6.0 with a longer per-test timeout. The original intermittent route failure still needs the failing asset URL/status and entry-bundle version if it recurs.
