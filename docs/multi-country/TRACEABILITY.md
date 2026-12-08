# EPIC-12 dashboard requirements traceability

## Final feature completion pass — 2026-12-08

This matrix supersedes the Sprint 04 remaining-screen classifications below for the named adaptations. Source: User Stories v0.2 US-113 UI fields 1–8, US-114 description/flow, US-155, US-156, D-07/D-08/D-11/D-17, Appendices A–C; current module code and existing integration notes. No missing screen is counted as implemented. Backend persistence/enforcement and manual QA remain separate from frontend delivery.

| Story / criterion                                                | Required frontend functionality                                                              | Current implementation                                                                                                                                                                           | Backend dependency / provisional contract                                                                           | Prerequisite and whether present                                                  | Exact unresolved decision                                                                                                                                                        |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| US-113 main flow 2/4, UI fields 7–8; BR-15                       | Country contact email and international phone; Save and launch readiness                     | Implemented country-detail card, exact countries.manage plus assignment, E.164/email validation and scoped reconciliation                                                                        | GET/PUT countries/:code/contact-details; backend updates public contact projection and readiness                    | US-096 public contact; existing country detail UI, no earlier contact editor      | Agree endpoint/field names; email/phone requirements are already specified, not deferred                                                                                         |
| US-113 UI fields 1–6, AC01–03                                    | Supported country, currency/languages and Odoo/VAT summary                                   | Existing supported-choice creation/read-only values retained; contact completes specified editable country fields                                                                                | Directory, supported currency catalog and Odoo projection                                                           | US-131 absent; country management present                                         | No invented currency/VAT editor; backend supplies completeness and canonical precision                                                                                           |
| US-156 description (static content), US-114 description          | Country About Us with Arabic/English content                                                 | Existing singleton adapted as static-page content: scoped HTTP/cache, country remount, AR-required/EN-optional tabs; existing cards/media/features preserved                                     | Existing GET and multipart POST /dashboard/about-us (_method=PUT) gain country header                               | US-097 static content; About Us module exists                                     | Agree migration of singleton into country-owned instances and public projection; do not clone automatically in browser                                                           |
| US-156 / Appendix B review boundary; no explicit Testimonials AC | Editorial Testimonials ownership                                                             | Existing module retained; no country ownership assigned and non-SA gate remains                                                                                                                  | Existing global-looking multipart index/create/update/delete is insufficient evidence of intended country ownership | No Testimonials story ID supplied by v0.2; module exists                          | Are curated testimonials shared review content or country marketing placements? Need explicit ownership/public placement rule; not interchangeable with Store Ratings            |
| US-155 shared-resource behavior / Appendix B EPIC-08             | Shared Store Ratings, safe historic order navigation                                         | Shared read/moderation retained and enabled for assigned non-SA context; links use order.country_code only if assigned; unknown/unassigned origin renders plain text; session-guarded moderation | Optional order.country_code projection; server must redact unauthorized historical order data and authorize detail  | EPIC-08 module exists                                                             | Agree optional projection; legacy header-free Saudi links retained only for absent origin, not invalid/null origin                                                               |
| US-156 AS01, flow 3                                              | Independent draft copies with unavailable-product warning; block publication until corrected | Warning envelope validated against copied ID/target; dialog retains localized warning; repeated submit disabled; banner editor blocks publish until a corrected draft response clears blockers   | Atomic copy warnings and Banner publication_blockers; Laravel recomputes eligibility on every publish               | US-098 banner form exists                                                         | Agree field names; no policy ambiguity: unavailable product creates draft, collision rejects all                                                                                 |
| US-114 description/flow 1–2; AC07; US-040                        | Bilingual shared product SEO                                                                 | Product Edit SEO card with native tabs/forms; exact products.update + translations.manage; separate shared service, identity/session validation                                                  | GET/PUT products/:id/seo with meta_title/meta_description per language; preserve Odoo/manual values                 | US-040 product editor exists; no previous SEO fields                              | Agree metadata names and default fallback; optional unset metadata remains unset; EN requires corresponding AR value. Canonical/robots/keywords controls are not specified       |
| US-155 flow 2; Appendix B fees                                   | Country operational settings and fees                                                        | Existing scoped settings/gift-wrap/free-shipping retained; contact added. Engraving global-fee editor not implemented                                                                            | Current settings supports gift_wrap_fee, thresholds etc.; no global engraving field                                 | Phase 1 settings exist; US-078 fee-service-product mapping is external            | Define global engraving fee versus existing per-product personalization rules and mapping; do not invent a new pricing owner                                                     |
| US-155 AC06, D-11                                                | Country Sales Dashboard and reports in its currency                                          | Not implemented; DashboardPage is a header shell, not a sales dashboard                                                                                                                          | Proposed country-scoped read endpoint requires defined metrics/dimensions before schema                             | US-064 Sales Dashboard absent; v0.2 supplies only adaptation, not US-064 workflow | Missing revenue/order status basis, refunds/tax treatment, date/timezone, periods, metrics, chart/table design and report permission. No approved report workflow in repository  |
| US-155 flow 3; AS02; D-11                                        | Exports contain selected country's records only                                              | Not implemented; no existing report/export workflow to scope                                                                                                                                     | Need export resource/column schema, format, sync/async lifecycle, download authorization and limits                 | US-064/reporting prerequisite; no separate export story ID supplied               | Which reports/lists export, columns/format, date semantics and artifact lifecycle? Bulk translation export explicitly excluded by D-21                                           |
| US-155 flow 2; US-154; US-113 AC04; US-114 names                 | Country payment methods, gateway account, COD fee/limit, bilingual names                     | Not implemented                                                                                                                                                                                  | Provisional country ownership known; provider/config schemas and journal reference contract missing                 | US-062 absent; US-131 mappings absent                                             | Provider set, credentials/reference workflow, supported method types, COD rule validation/limits, activation prerequisites and approved UI absent. Do not build a payment engine |
| US-114 AC03, description; Appendix B                             | Shared notification templates with EN editor/Arabic fallback                                 | Not implemented; report can identify templates but editor remains gated                                                                                                                          | Shared template read/update and per-language content; delivery fallback backend-owned                               | Phase 1 templates absent; v0.2 gives no prerequisite story ID                     | Template catalog, variables/escaping, email/SMS/push field shapes, immutable system templates, preview and permissions missing; no approved template workflow                    |
| US-156 description; Appendix B                                   | Country home sections                                                                        | Partial: existing country banner placements implemented; separate section editor absent                                                                                                          | Need section types, product/category references, ordering, visibility/public projection                             | US-098/099 references; banners/announcement present, no section model/editor      | Whether sections are existing fixed banner positions or additional reorderable blocks; content type/validation and approved workflow unspecified                                 |
| US-155 AC07, D-17                                                | Country integration cards, shared-credential label, no local store selector                  | Not implemented                                                                                                                                                                                  | US-143 card/account sharing and redacted configuration contract missing                                             | US-056 integration permission keys; US-143 absent; source v0.1 not supplied       | Platform catalog, credential/reference fields, shared-account editing scope, testing/activation/privacy warning workflow; UI only country adaptation specified                   |
| US-113 flow 3, D-07/08; US-155                                   | Country Odoo mapping with read-only country summary                                          | Summary/checklist implemented; mapping editor not implemented                                                                                                                                    | Odoo company/pricelist/tax/warehouse/journal/team/reference lookup and validation contracts                         | US-130/131 absent; prerequisite v0.1 not supplied                                 | Mapping requiredness/dependencies, lookups and missing/archived reference handling, save/connection workflow; no fake Odoo selectors                                             |
| US-155 AC08; US-157 AC07/AS01; D-17                              | Sync log with selected-country and shared rows, country column/filter                        | Not implemented                                                                                                                                                                                  | Need log event schema, shared row visibility, filtering/paging and retry authority                                  | US-137 absent; US-144 delivery log and US-151 feed workflows also absent          | Event taxonomy/status, payload redaction, retention, details/retry behavior and approved UI absent. A generic log table would invent prerequisite semantics                      |

Ownership conclusion: product SEO and Store Ratings stay shared; About Us is treated as the existing static-content surface under US-156; contact details are explicitly country-owned by US-113. Testimonials are deliberately not reclassified from their existing endpoint solely because the route was previously gated. Category SEO is not required by US-114's enumerated fields (category names only), so no unsupported category SEO model was added.

Minimum future work is adaptation of the named prerequisite workflows once their rules are supplied, not implementation of complete unrelated epics. These deferrals are based on missing business/UI semantics, not the absence of Laravel. Manual acceptance remains deferred; validation evidence is in IMPLEMENTATION.md.

Reviewed against **Rafal Multi-Country User Stories v0.2**, all ten stories, and dashboard checkpoint `189263f1060f4561ca54f499eb5f43287ac70d50` (Sprint 04 working changes included). The document is requirements evidence, not proof of backend delivery. Every numbered acceptance criterion is listed; storefront-only criteria are retained to make ownership explicit.

Status: **A** = Implemented and automated-tested; **M** = Implemented, manual QA pending; **P** = Partially implemented; **B** = Backend-dependent; **N** = Not implemented; **O** = Outside dashboard ownership. A status applies to the stated dashboard slice, not an unexecuted cross-project outcome. Automated evidence and known failures are recorded in IMPLEMENTATION.md.

Evidence groups:

- **C**: `src/modules/countries/` contracts, boundary, switcher, management page, HTTP/session/assignment tests.
- **P**: `src/modules/products/components/ProductCountryMarkets*`, product market service, product list/filter/schema/service tests.
- **T**: translations report/service tests, ContentLanguageFields, MissingTranslationBadge, existing product/category/content form tests.
- **K**: banners/static-pages/coupons/announcements services, forms, scoped hooks; ContentCopyDialog and copy service tests.
- **R**: orders, return-requests, customers, contact-messages; scoped services/hooks and existing module tests.
- **S**: admins country assignment form/serializers, Settings and scoped Regions/Cities/Warehouses/Inventory/Shipping; country-operation tests.

## US-110 — Choose My Country Store

| AC  | Requirement                                           | Status / ownership and evidence                                                           |
| --- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 01  | Geo-IP preselects live UAE                            | O — storefront/backend geo-IP; C exposes lifecycle data only.                             |
| 02  | Unsupported location defaults to main store           | O — storefront.                                                                           |
| 03  | Campaign country overrides IP                         | O — storefront URL resolution.                                                            |
| 04  | App deferred link and onboarding order                | O — mobile/attribution.                                                                   |
| 05  | Draft absent from shopper picker                      | B — public country directory must filter drafts; C supports assigned drafts in dashboard. |
| 06  | UAE city, AED and `/ae-ar` route                      | O — storefront; S provides scoped cities.                                                 |
| 07  | Preserve separate country carts                       | O — storefront/backend.                                                                   |
| 08  | Shared tracking consent and necessary country storage | O — storefront consent.                                                                   |
| 09  | Account country preference across devices             | O — shopper account backend; dashboard staff preference is separate, A (C).               |

## US-112 — Country Currency

| AC  | Requirement                                 | Status / ownership and evidence                                                                       |
| --- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 01  | 140 SAR →161; 150 AED →157.50 VAT-inclusive | B — Odoo/backend calculation; read-only dashboard offer rendering A (P). No frontend VAT calculation. |
| 02  | UAE cart VAT 8.45                           | O — checkout/backend totals.                                                                          |
| 03  | No UAE price means absent from search       | B — storefront catalogue eligibility; dashboard missing-price filtering A (P).                        |
| 04  | No VAT means no shopper VAT label           | O — storefront.                                                                                       |
| 05  | English `AED 157.50` display                | O — storefront; dashboard historical currency display retained (R).                                   |
| 06  | KWD three-decimal precision                 | A — dashboard sale precision follows country decimals (P); shopper rendering outside dashboard.       |
| 07  | UAE sale does not alter Saudi price         | A — origin-scoped sale command/cache tests (P); public price propagation M.                           |

## US-111 — Arabic and English Storefront

| AC  | Requirement                                       | Status / ownership and evidence                                                                                                         |
| --- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 01  | Same product, locale URL and LTR                  | O — storefront. Dashboard chrome stays Arabic.                                                                                          |
| 02  | Arabic fallback for absent English description    | O — storefront projection; bilingual storage/editing A (T).                                                                             |
| 03  | Hide banner without English artwork               | B — public projection/storefront rule; independent optional artwork serialization A (K). Explicit admin/public name mapping in handoff. |
| 04  | Order email/SMS/push in selected language         | B — notification templates/delivery; editor absent (N).                                                                                 |
| 05  | Web language alternates                           | O — storefront SEO.                                                                                                                     |
| 06  | Persist mobile locale                             | O — mobile.                                                                                                                             |
| 07  | Localized consent independent of consent decision | O — storefront/mobile.                                                                                                                  |

## US-153 — Shared Customer Account

| AC  | Requirement                                         | Status / ownership and evidence                                                              |
| --- | --------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 01  | One account/session across stores                   | B — shopper auth; dashboard customer identity remains shared A (R).                          |
| 02  | International phone defaults/validation             | O — shopper registration. No new dashboard phone-number flow is implied.                     |
| 03  | Addresses filtered to checkout country              | O — shopper checkout/backend.                                                                |
| 04  | Country orders and original currency                | A — dashboard customer-order projection/navigation (R, C); shopper filter outside dashboard. |
| 05  | Shared wishlist with unavailable-country state      | O — storefront/backend.                                                                      |
| 06  | Same Odoo contact, distinct order companies         | B — integration.                                                                             |
| 07  | Shared tracking consent                             | O — consent system.                                                                          |
| 08  | Cross-country deletion and single analytics request | B — account deletion/integration; dashboard does not orchestrate deletion.                   |

## US-154 — Country Checkout

| AC  | Requirement                                         | Status / ownership and evidence                                                                 |
| --- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 01  | Country payment-method availability                 | B — payment configuration/display contract missing; dashboard screen N.                         |
| 02  | UAE gateway charges AED177.50                       | B — payment backend; no fake gateway configuration.                                             |
| 03  | Reject foreign-country coupon                       | B — redemption/checkout enforcement; country coupon CRUD A (K).                                 |
| 04  | Loyalty unavailable outside Saudi                   | A — dashboard gates and shared-customer loyalty tab (C, R); shopper message O.                  |
| 05  | UAE Odoo company/pricelist/tax and shared RF number | B — order integration.                                                                          |
| 06  | Staff sees UAE order in AED with 5% VAT             | A — scoped order read and original backend monetary presentation (R, C); real-backend values M. |
| 07  | English confirmation with AED                       | B — storefront/message projection.                                                              |
| 08  | Single consented purchase event in AED/store AE     | O — analytics/backend.                                                                          |

## US-113 — Country Lifecycle

| AC  | Requirement                                             | Status / ownership and evidence                                                                                           |
| --- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 01  | Create draft, assigned staff see it, shoppers do not    | A — supported-country create/profile refresh/assigned draft context (C); public omission B.                               |
| 02  | Unmapped Odoo blocks launch and hides VAT               | A — C management tests.                                                                                                   |
| 03  | Read-only VAT and company tax number                    | A — C tests; Odoo authoritative values B.                                                                                 |
| 04  | Unmapped payment journal is a blocking checklist item   | B — backend readiness calculation; generic blocking-item UI A (C), journal configuration N.                               |
| 05  | All blockers pass; feed warning does not block launch   | A — launch command and warning behavior (C); backend admission B.                                                         |
| 06  | Live country appears publicly                           | B — public directory/storefront; developer reports lifecycle integration accepted, no new Sprint 04 browser verification. |
| 07  | Main Saudi store cannot be paused                       | A — C UI tests; backend must independently enforce.                                                                       |
| 08  | Pausing blocks new orders but preserves existing orders | B — order admission/integration; pause reason/command and existing order workspace A (C, R).                              |

Also reviewed: exact `countries.manage` (A), global management directory (A), supported currency/configuration choices (A), resume (A), unknown checklist descriptions (M), alerts on broken live Odoo mapping (B). Country name/currency/languages are provisioned by supported-country configuration; a general country-settings editor is **P**, not silently claimed complete.

## US-155 — Dashboard Country Scope

| AC  | Requirement                                                   | Status / ownership and evidence                                                                   |
| --- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 01  | One assignment hides switcher and scopes data                 | A — C, S/R/K; unsupported non-SA routes remain gated.                                             |
| 02  | UAE Orders only, in AED                                       | A — country-order tests and services (C, R); ownership enforced by backend.                       |
| 03  | UAE-created banner appears only there                         | P — frontend header/cache/draft isolation A (K); mutable public projection B.                     |
| 04  | Unauthorized UAE order URL denied                             | A — boundary assignment checks (C); per-record API enforcement B.                                 |
| 05  | Product description edit remains shared                       | A — shared core endpoints/forms and English permission (P, T); public propagation M.              |
| 06  | Sales dashboard shows UAE totals in AED                       | N — home is heading only; reporting query/export contract required, no aggregate totals invented. |
| 07  | Integration cards use UAE/shared credentials without selector | N — integration configuration surface/contract absent.                                            |
| 08  | Sync log combines UAE and marked shared rows                  | N — sync-log query/column contract absent.                                                        |

Also reviewed: shared staff/roles and exact permission keys (A); all/specific assignments and future-country mode (A); preference/history (A); operational draft reset (A); origin/session mutation guards and contact pending locks (A); last-assignment revocation/logout (A); consolidated reports explicitly excluded (O). Generic legacy business-action permissions are server-owned: their exact Phase 1 catalog is not inferred from role names. See handoff decisions.

## US-156 — Country Content

| AC  | Requirement                                                      | Status / ownership and evidence                                                                         |
| --- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 01  | UAE banner absent from Saudi Home                                | P — country write/read keys A (K); live public projection B.                                            |
| 02  | Copied UAE returns page independent of Saudi                     | P — single confirmed atomic-copy command and distinct draft IDs A (K); backend deep-copy persistence B. |
| 03  | New country gets four unpublished legal pages/checklist failures | B — country provisioning transaction; no frontend multi-write clone engine.                             |
| 04  | Blog published across countries                                  | A — existing shared Blog routes/endpoints retained; storefront propagation M.                           |
| 05  | UAE20 AED coupon rejected in Saudi                               | B — redemption ownership and currency; dashboard country CRUD A (K).                                    |
| 06  | Consent links current country's privacy policy                   | O — storefront consent routing; country legal-page editing A (K).                                       |

Also reviewed: country labels and copy targets/confirmation (A), publication flags (A frontend/B enforcement), home banner positions/order (A), announcement singleton (A frontend/B proposed endpoint), dedicated home sections (N). **AS-01:** unavailable product destination must still copy as draft with warning and block publishing; corrected handoff, backend warning/publication handling **B**. This differs from collision/authorization rejection. AS-02 privacy-update tracking platform reminder is proposed and N.

## US-114 — Translation Management

| AC  | Requirement                                                 | Status / ownership and evidence                                                                         |
| --- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 01  | Existing English product name appears in English store      | P — bilingual field preservation/serialization A (T); storefront projection O.                          |
| 02  | Missing-title product appears in report with edit link      | A — backend report response/count/page validation and existing editor links (T). Production endpoint B. |
| 03  | Missing EN order template falls back to Arabic              | B — notification backend; template editor N.                                                            |
| 04  | Empty Arabic product name blocks save                       | A — existing product schema/form tests (P); no required-English rule added.                             |
| 05  | Exact permission required to open report                    | A — T tests; display-role bypass rejected.                                                              |
| 06  | Missing EN title excluded from feed, counted and identified | P — report feed-exclusion label/count rendering A (T); generator exclusion/monitoring B.                |
| 07  | Odoo changes never overwrite manual English                 | B — synchronization ownership; dashboard sends separate locale fields.                                  |

Also reviewed: language tabs, LTR English, required AR/optional EN, independent EN artwork (A); missing-English tags on existing list projections added in Sprint 04 (A after focused validation); report counts remain server-owned. SEO fields, payment names and notification templates have no current editor (N), not merely a disabled completed feature. Machine/bulk translation excluded (O). Shared English requires exact `translations.manage`; country content uses existing item authorization plus country assignment.

## US-157 — Product Eligibility and Prices

| AC  | Requirement                                                | Status / ownership and evidence                                                           |
| --- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 01  | Read-only net/gross country rows                           | A — market schema/rendering (P); actual VAT/Odoo computation B.                           |
| 02  | UAE exclusion shows disabled and hides publicly            | A — availability model/status (P); public exclusion B.                                    |
| 03  | Removed UAE price becomes missing without changing SA      | A — missing-price state/filter (P); sync/public filtering B.                              |
| 04  | Formula rule shows unsupported and hides product           | A — offer state (P); rule recognition B.                                                  |
| 05  | UAE sale leaves Saudi unchanged                            | A — origin-country variant mutation/cache tests (P); storefront acceptance M.             |
| 06  | All-country mode includes future countries                 | A — literal `mode:all`, no materialized ID list (P); backend future-country resolution B. |
| 07  | Failed UAE pricelist read preserves last prices/logs error | B — Odoo sync and logs; dashboard displays supplied sync time/warning.                    |
| 08  | Existing order preserves original amount                   | A — original order currency/amount display (R); backend immutable order snapshot B.       |

Also reviewed: positive-ID variants, unique country/variant offers, currency precision, expiry and removal of both sale fields, no manual regular-price/VAT writes (A). Date-limited/formula/quantity-break synchronization alternatives are B. Stock remains warehouse-owned (S); global core remains shared.

## Remaining screens: reason for deferral

| Surface                                    | Status | Concrete missing decision/work                                                                                                                                                                                  |
| ------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| About Us/contact info                      | P      | Existing About Us singleton has hero/story/mission/features, not contact settings; country ownership and public projection are not specified in v0.2. Keep non-SA gate.                                         |
| Testimonials                               | P      | Existing editorial testimonials are not the shared product-review resource; source story does not settle country ownership. Keep gate pending decision.                                                         |
| Store Ratings                              | P      | Ratings are shared by Appendix B, but existing order links have no origin country. Need optional authorized `order.country_code`/redaction before opening gate; do not turn ratings into country-owned records. |
| Home sections                              | N      | Banner positions exist; no section editor/order/publishing contract.                                                                                                                                            |
| SEO, payment names, notification templates | N      | These are real frontend gaps once contracts exist, not completed backend-only features.                                                                                                                         |
| Reports/exports                            | N      | Country totals/export schema and existing UI absent. Consolidated totals belong to Odoo.                                                                                                                        |
| Integrations/sync logs                     | N      | Need per-country versus shared credential/log contracts and existing permission mapping. Never expose secrets in list data.                                                                                     |

## Design and integration evidence boundary

Country table/actions/cards/facts/flags, AppTabs, FormWrapper, existing dialogs/drawers/filters and feedback are retained. Sprint 04 restores full description-editor width and adds only the existing outline Badge styling to lists. RTL/theme/responsive semantics are covered by source/RTL checks, not a claimed browser visual review. Follow MANUAL_QA.md after working hours. Dashboard/public banner naming is explicitly mapped in BACKEND_HANDOFF.md; no cross-project rename or second mock server was made.
