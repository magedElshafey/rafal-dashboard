# Multi-country dashboard implementation

## Sprint 04 engineering review (2026-12-08)

Started from clean `dev` at `189263f1060f4561ca54f499eb5f43287ac70d50`; read-only remote verification found the same dev hash. Changes remain uncommitted.

### Findings and fixes

- Added the existing localized outline Badge to desktop/mobile Products, Categories, Banners, Static Pages, Coupons and Shipping lists when their projected English fields are empty. Empty rich-editor markup counts as missing; backend report counts remain authoritative. No new design system or translation engine.
- Restored full-width product description tabs: Sprint 03 placed the sole tabbed editor inside a two-column grid.
- Static-page message-only Update falls back to Show; its query now rechecks session/assignment after the response before React Query can cache it. A focused delayed-response regression proves old-session detail is not cached.
- Content copy now rechecks identity and destination authority after awaited target invalidation, suppressing stale success feedback/close. Focused test covers session replacement during refresh.
- Rewrote BACKEND_HANDOFF as current/proposed API contracts, corrected multipart pages and explicit admin/public EN artwork mapping, and documented AS01 copy drafts/warnings. Added all-AC TRACEABILITY and deferred MANUAL_QA; updated REQUIREMENTS.
- Existing ResponsiveDataTable, mobile cards, DashboardCardActions, DashboardCard, ResponsiveDataFact, CircleFlag, AppTabs, FormWrapper, drawers/dialogs and feedback conventions are preserved. Source/test review is not browser visual acceptance.

### Validation and failure classification

- Focused current-code run: **130 passed, zero failed** (Countries, ProductCountryMarkets, static-page mutation hooks and Products/Categories/Banners/StaticPages/Coupons/Shipping page suites), one worker, 20-second test timeout, archived baseline explicitly excluded.
- Final added/changed regression run: **11 passed, zero failed**, including the additional copy-refresh test. These overlap the preceding run; do not sum them as unique tests.
- Changed-file ESLint, Prettier check and Git whitespace check passed. `yarn build` passed with exit 0, including TypeScript project compilation and Vite production bundling; the existing large-chunk advisory remains. The first redirected invocation produced a PowerShell warning/exit-status ambiguity despite a successful bundle log; a direct rerun confirmed success.
- All **nine server-message assertion failures are confirmed baseline**: four Product Create, one Product Edit, three Shipping mutation feedback, one Static Page slug validation. Each reproduced with the same missing raw server-message expectation on pristine pre-Sprint 03 commit `01b40bce20c35913243f9ebdd1b8eee0d859e57e` and current code. Targeted runs selected nine tests; 55 other tests were skipped in each run.
- Baseline method: `git archive` snapshot without branch/reset; current locked installed dependencies; harness-only Vitest config sets snapshot root, alias and setup file explicitly. No baseline implementation/assertion changes. Error helpers intentionally use safe localized messages unless explicitly permitted backend validation; no unrelated error-handling changes or weakened assertions.
- Initial baseline attempt could not resolve setup (zero tests). Initial wider baseline replay had three additional timeouts. An initial current run accidentally discovered snapshot tests. These are discarded infrastructure/test-discovery runs, not regression evidence; isolated reruns above supersede them. An older overlapping run was stopped and is not claimed as passing.
- Shared mock public probe: AE English GET `http://127.0.0.1:3111/home` returned HTTP 200. Read-only storefront source inspection confirms synthetic home/legal fixtures and the public `image_url_en` field. No authenticated persisted admin-write/public-read scenario was executed. No second server or storefront edits.

### Remaining acceptance and blockers

All 76 numbered criteria are classified in TRACEABILITY; a tested dashboard slice does not establish backend/storefront completion. Browser visual/responsive/theme acceptance and cross-project persisted content remain deferred in MANUAL_QA. Backend decisions D1–D10 cover permission mapping/directory visibility, sale policy, public content/provisioning, schedule clearing, copy warnings, Odoo authority and missing ownership/modules. About Us/contact, Testimonials, Store Ratings order routing, home sections, SEO, payments, templates, reports and integrations remain partial or unimplemented as individually documented. This is not complete production readiness.

## Sprint 03 continuation (2026-12-08)

Continued on existing `dev` at `01b40bce20c35913243f9ebdd1b8eee0d859e57e`, verified against remote `dev`. This section supersedes the historical route inventory below. No commits, pushes, merges or deployments were made.

### Implemented behavior

- Country Management reuses `ResponsiveDataTable`, `DashboardCardActions` View, `DashboardCard`/`ResponsiveDataFact`, badges and `CircleFlag`. Local logical table alignment fixes RTL. Known checklist codes are localized; arbitrary backend descriptions remain backend text. All five polish items (table, action, details, flags, checklist) are implemented; desktop/mobile and theme visual acceptance remains deferred.
- Banners, static/legal pages and coupons use `countryRequest`, scoped query identities and `useCountryOperationMutation`. Existing home positions/order and publication flags remain. Banner product options use country offer reads; category identities remain shared. Backend publishing/copy must reject unavailable product destinations.
- `ContentCopyDialog` composes Dialog, FormWrapper and FormMultiSelect. It displays source country, limits targets to assignments, rechecks access at submit/response, calls one atomic command and invalidates only destination domains. No multi-request cloning or silent overwrite.
- `ContentLanguageFields` composes AppTabs and existing fields. Both locales stay mounted to preserve drafts; invalid hidden panels become visible after submit. Shared English fields require exact `translations.manage`. English banner artwork is independent. Missing translations come from backend counts/pages, not a client-wide download.
- Minimal Announcement: country singleton text/link/visibility. Missing Translations: existing list/query-state conventions, counts, pagination and editor links. Products/categories/pages use routes; banners/coupons/shipping use `?edit=id`; announcement opens its singleton. Unsupported template editors show unavailable.
- Returns and Contact Messages scope reads/writes/freshness/cache operations; contact mutation keys preserve pending locks. Customer identity stays shared, with a country-keyed Orders panel and original order currency. Product reviews stay shared.
- Newly operational forms remount on country switches. Page-create/contact-delete navigation is suppressed after unmount. Reconciliation retains originating country/session. No reloads or unrelated-country invalidations.

### Current gates and integration limits

Newly open outside SA: Banners, Static Pages, Coupons, Returns, Contact Messages, shared Reviews, Missing Translations, Announcement and customer order history. Existing Sprint 02 routes remain open.

Still gated outside SA: About Us, Store Ratings, Testimonials, Loyalty and Affiliates. Ratings link orders without confirmed origin-country projection. About Us/contact information and Testimonials need ownership contracts. Current Settings contain no contact-info fields. Separate home sections, SEO fields, payment display/configuration, notification templates, financial reporting/exports and Odoo/payment/analytics configuration have no adequate frontend workflow. No invented CMS, feed generator or consolidated totals.

The storefront repository owns the only `scripts/storefront-mock.mjs` on port 3111. Synthetic service/RTL tests do not prove Laravel authorization, atomic copying, publication or storefront propagation. Operational mock omissions remain approved deferrals. See BACKEND_HANDOFF.md for exact contracts and a minimal integrated scenario.

### Sprint 03 automated validation

- Final acceptance run: **188 passed, zero failed across 24 files**. Command: `yarn vitest run src/modules/countries src/modules/translations src/modules/announcements src/modules/banners src/modules/categories/pages/CategoriesPage.test.tsx src/modules/coupons/pages src/modules/coupons/schemas src/modules/shipping-methods/pages src/modules/shipping-methods/schemas --maxWorkers=2 --reporter=dot`.
- Final review added three country-switch cases clearing drawer `edit` selections while preserving filters. The focused `DashboardCountryBoundary.test.tsx` rerun passed **8/8**, including those three additions. Country switcher also uses CircleFlag.
- Copy/operation regression run passed **6/6**, including explicit item permission, confirmation, target revocation and contact pending locks. These tests are included in the acceptance set; counts are not additive.
- The operational-module run had **383 passes / 11 failures**. Eight failures were outdated required-English/tab/Show assertions, corrected and included in the passing acceptance run. The remaining three Shipping Method mutation failures expect raw backend error messages. Returns, Contact Messages and Customers passed their suites in that run.
- Shared product/category regression run had **90 passes / 6 failures**. The category RTL assertion was corrected and the entire category page suite subsequently passed in acceptance. Five Product Create/Edit failures expect server validation text. One Static Page form test similarly expects raw slug validation text. These **nine remaining message-expectation failures** are suspected baseline issues: the shared error/validation helpers and product error-handling paths are unchanged, but a pristine baseline replay was not completed. They are not hidden by weakened assertions, and no full-suite pass is claimed.
- TypeScript and the production build passed; Vite retains its large-chunk advisory. Affected-file ESLint and formatting checks passed. No dependencies were added.
- Browser E2E, visual review and storefront propagation were not executed: no Playwright/Puppeteer runner is installed and no browser automation tool is connected. Existing Vitest/RTL mocks exercise the proposed contracts. Shared mock/Laravel integration remains pending, not a verified production result.

### Deferred manual QA checklist

Developer reports all eight lifecycle integration checks passed. Remaining checks stay deferred until after working hours:

1. Arabic RTL list/detail, Windows flags, keyboard View, checklist alignment, narrow viewport and light/dark themes.
2. Edit one SA/AE banner/page/announcement; refresh matching storefront and prove the other country unchanged. Check independent publish/unpublish and English artwork suppression.
3. Copy to authorized destinations: draft records, distinct IDs, unchanged source, collision rejection, unavailable-product validation. Revoke a target while dialog/write is pending.
4. Preserve Arabic when editing/clearing English; required errors reveal their tab. Check exact permission, report counts/pages/edit links and English feed exclusion.
5. Switch countries with content/return/message drafts and writes pending; revoke assignments or replace session. Confirm source-only cache updates, no stale navigation and pending contact locks.
6. Returns/customer history show correct country and original order currency. Shared reviews/profile remain shared; gated routes issue no feature requests.
7. Retain Sprint 02 deferred checks: sale-price isolation, product availability, create country and permission enforcement. Do not repeat accepted lifecycle checks without evidence of regression.

The private dashboard outlet resolves country context after profile verification. The selector preserves search parameters and writes a history entry. Canonicalization replaces the current history entry. Sidebar and Orders links carry the country. Links without a country use the tab's last authorized setting, then the last setting saved in local storage for that staff ID, then the profile default. A new sign-in clears the tab hint and keeps the long-lived preference. Changing the selection in another tab leaves existing URLs intact. Browser preferences are hints and the profile determines access.

A non-secret per-staff marker records that a verified profile has previously supplied country claims. If a later profile omits all country fields, the dashboard blocks the workspace and offers a retry. A managed staff edit requires a valid assignment in the detail response before it enables the form.

Orders Index, Show, statuses, status transitions, and the Orders warehouse lookup use explicit request scope and country-prefixed cache keys. A transition captures the original country and session. A country switch uses separate cache entries, and country revocation removes cached scoped results for the revoked country. Staff and other shared resource keys remain country-free.

The home page currently renders a heading. A sales reporting read awaits an endpoint and an existing dashboard reporting surface.

## Transitional screen policy

Outside Saudi Arabia the dashboard permits Home, Orders, Admins, Roles, Categories, Blogs, shared Customer account/profile, Products, Regions, Cities, Warehouses, Inventory, Shipping Methods, Settings and global Country Management. The legacy Customer Orders panel and Loyalty tab are Saudi-only. Product core remains shared; country list offers and inventory stock detail have separate scoped keys. Managed product pages hide legacy price and stock editors; stock counting uses the country-scoped Inventory workspace.

Legacy screens gated outside Saudi Arabia include Returns, Coupons, Banners, Static Pages, About Us, Reviews, Store Ratings, Testimonials, Contact Messages, Loyalty and Affiliates. Payment methods, home sections, announcement bar, reporting and Odoo integration management await their own workflows. Saudi compatibility entry points retain their existing behavior.

## Sprint 02 continuation — 2026-12-08

Continued on `dev` from `4045f81753f0de38cd791cad2562c1defd4a5472`, verified against remote `dev`. Preserved the 80-file implementation; no historical patch was reapplied.

Country management uses global keys and exact permission checks. List/detail/checklist/profile refresh follows successful lifecycle commands. Product availability and pricing use the existing market services; sale invalidation targets the originating country list and aggregate pricing. Backend prices and VAT remain read-only. Operational subtrees are keyed by country so drafts and selected IDs cannot carry into the next country's form.

Continuation fixes retain the originating session across rerenders, suppress sale reconciliation after assignment revocation, and suppress country-management refresh after session/permission changes. Regression coverage checks pending writes, revocation, session replacement and form reset. Repaired checkpoint test fixtures, browser API stubs and Settings router setup.

The shared mock at `http://127.0.0.1:3111` was unreachable during this session. No browser smoke or storefront visibility/price propagation is claimed. Exact mock contracts are in BACKEND_HANDOFF.md. Real backend authorization, launch readiness, legal-page copying, Odoo synchronization and order admission remain integration dependencies.

### Validation evidence

- Final focused run: **93 tests passed, zero failed** across Countries, ProductCountryMarkets and Settings (`yarn test src/modules/countries src/modules/products/components/ProductCountryMarkets.test.tsx src/modules/settings --maxWorkers=2`). This includes form reset, session replacement, revoked access, sale isolation, country lifecycle and Saudi Settings compatibility.
- `yarn build` passed (TypeScript and Vite production bundle); Vite reported the existing large-chunk advisory. A subsequent `yarn typecheck` passed after the final test changes.
- ESLint passed for the checkpoint's TypeScript/TSX files and all continuation code. Prettier passed for continuation files.
- The completed affected-module run with two workers reported 755 passing and 27 failing tests. Twelve failures concerned the session regression and checkpoint test harness/assertion issues subsequently fixed and covered by focused reruns. Fifteen remaining failures concern existing server-message expectations: Cities (1), Regions (1), Shipping Methods (3), Warehouses (3), Inventory (1), Product Create (4), Product Edit (1), Product deletion (1).
- Source comparison against `4104c98` shows unchanged safe-message/validation helpers and corresponding error paths; these failures are classified as pre-existing by that evidence. A historical snapshot replay could not load the shared test setup through linked dependencies (zero tests executed), so it is not a passing/failing baseline test reproduction. No assertions were weakened to hide these failures.
- A final larger rerun stalled and was stopped; no full-suite pass is claimed. Initial unrestricted parallel testing also hit timeouts. Do not use that run as feature-completion evidence. Browser/manual QA remains pending.

### Sprint 02 manual QA

1. Use a verified managed profile with exact `countries.manage`. Open Countries while SA is selected; confirm all configured countries appear. Create a supported country and confirm draft status and profile-based assignment refresh.
2. Check missing mapping/VAT placeholders, blocking checklist failures and nonblocking warnings. Launch AE, pause with a valid reason, resume; confirm SA has no pause action. Verify storefront visibility with the shared mock running.
3. Edit a product's all/specific availability, including an empty-specific attempt and a failed availability read. Confirm all mode stays dynamic and no legacy regular-price fields are sent.
4. Change an AE variant sale; verify SA is unchanged, precision/expiry validation and clearing both fields. Inspect `missing_price=1`, the AE request header and scoped list keys. Verify AE storefront prices and eligibility visibility.
5. Switch country with an operational form open, then while a write is pending. Confirm form/lookup reset and originating-country reconciliation only. Revoke access or replace the session during a pending write; confirm no stale reconciliation.
6. Check Arabic RTL, keyboard dialogs and narrow layouts. Repeat Saudi-only legacy create/edit, stock and settings workflows without country headers. These manual checks remain pending.

## Manual QA

1. Sign in against the shared mock with one assignment, then with multiple assignments. Check Arabic RTL at mobile and desktop sizes. Verify selector visibility and access to assigned draft or paused countries.
2. Open Orders with filters, switch to UAE, navigate through the sidebar, refresh, and use Back/Forward. Open the same order ID in both countries and verify that delayed responses never render in the other country.
3. Attempt a UAE URL as Saudi-only staff. Revoke the selected assignment and refresh the verified profile by refocusing the tab. Revoke all assignments and confirm logout with the Arabic message.
4. Create or edit a staff user using specific and all assignments. Verify empty-specific validation and the multipart submission. Verify bilingual content fields remain available in the existing Blog form.
5. In UAE, open a gated operational route directly and confirm it issues no feature requests. Submit a Saudi order transition then switch while it is pending and check cache reconciliation against Saudi only.
6. Sign out and close the browser, then sign in again without a country in the URL. Confirm the saved country is restored only if assigned. Open two tabs with distinct country URLs and verify each follows its own URL.

## Final feature completion pass (2026-12-08)

Baseline: clean existing dev at `4bf55cd` (committed Sprint 04). No branch, commit, push, merge, deploy, dependency change or second mock server. Work stayed within the requested modules and direct country/locale/test consumers.

Implemented:

- Country contact editor in the existing country detail layout: exact countries.manage and verified target assignment, email/E.164 validation, explicit path/header identity, scoped query cache, session-safe mutations and narrow launch-checklist refresh. Currency/languages/VAT/Odoo controls remain as specified; no arbitrary settings engine.
- About Us static content now follows country header/cache/remount semantics, preserving its native sections/media/features. Existing Arabic text remains required; English optional via native language tabs. Form reset/validation feedback rechecks origin session/assignment after awaited saves.
- Store Ratings remains a shared resource. Non-SA access is enabled; historical order links use authorized order.country_code, with missing/unassigned/invalid origins rendered without navigation. No country filter/header was added to ratings. Shared moderation completion is session guarded.
- Atomic copy accepts and verifies unavailable-product warnings against returned draft IDs/countries. Localized warning remains visible; repeated submit is disabled. Existing Banner editor consumes publication_blockers and requires an authoritative corrected draft response before enabling publication. Laravel remains authoritative.
- Product Edit has a native bilingual SEO metadata card with exact products.update and translations.manage, shared identity-checked API/cache and session guard. Existing product core serializer and country markets are unchanged.

Ownership and limits: About Us is adapted as the existing static-content surface under US-156. Testimonials is a separate editorial module, not automatically equivalent to shared Store Ratings; it retains its existing gate pending explicit shared-content versus country-placement ownership. No category SEO requirement was invented. Existing gift-wrap/free-shipping settings stay scoped; global engraving fee ownership is unresolved. Sales, exports, payments, notification templates, separate home sections, integrations, Odoo mapping and sync logs are not claimed as implemented. The final matrix at the top of TRACEABILITY identifies each exact prerequisite, minimum EPIC-12 adaptation, absent rule/workflow and proposed/missing contract.

Validation:

- Final focused Vitest/RTL run: **114 passed, zero failed** across Countries, About Us, BannerForm, historical Store Rating links and product SEO services/forms; one worker, 20-second timeout. Includes contact permission/session isolation, optional EN, tab interaction/preserved payloads, copy warnings and publication blocker controls.
- Initial run exposed About Us tests assuming simultaneous bilingual fields. Adapted the tests to select native tabs before interacting and preserved payload, hydration, dirty-state and failure assertions. No unrelated server-message baseline investigation was repeated.
- `yarn tsc -b --pretty false` passed; requested `yarn build` passed with exit 0 (TypeScript + Vite). Existing large-chunk advisory remains.
- Changed-source ESLint passed with zero errors. JSON files are checked by Prettier, not ESLint (no matching ESLint JSON configuration).
- Final changed-file Prettier and Git whitespace checks are required before handoff; their result is recorded in the delivery message.
- No browser/manual QA or persisted dashboard-to-storefront content propagation was executed. New API shapes are documented provisional contracts, not deployed Laravel claims. Manual scenarios are appended to MANUAL_QA.

Changed-file groups: About Us service/hooks/form/schema/tests; Countries contact service/card/tests, copy contract/dialog/tests and route boundary; Banner publication metadata/control/test; Store Ratings order projection/link/moderation; Product SEO service/card/tests/Edit integration; Arabic/English dashboard locales; all five requested multi-country documentation files.
