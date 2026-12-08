# Multi-country requirements

## Sprint 04 review (2026-12-08)

This section supersedes historical scope exclusions below. Continue existing `dev` checkpoint `189263f1060f4561ca54f499eb5f43287ac70d50`; remote dev was verified at the same hash. No historical diff is reapplied.

- [TRACEABILITY.md](TRACEABILITY.md) maps all 76 numbered acceptance criteria across ten v0.2 stories, with implemented/tested, manual-pending, partial, backend-dependent, missing and external ownership distinguished.
- Supported lists need missing-English indicators without inventing aggregate translation counts. Preserve native tables/mobile cards, language tabs, form widths, Arabic/English and RTL/theme behavior.
- Guard asynchronous reconciliation after awaited work as well as before it: previous-session fallback page reads must not populate cache, and copy completion must not show feedback after identity/assignment changes during target refresh.
- [BACKEND_HANDOFF.md](BACKEND_HANDOFF.md) is the current standalone API specification. Static-page writes are multipart. Admin `image_en_url` maps explicitly to public `image_url_en`; do not silently rename either representation. Copying unavailable linked products requires unpublished drafts/warnings (AS01), pending warning contract agreement.
- Backend/ownership decisions remain for directory permissions, copy/announcement actions, public projection, schedule clearing, Odoo/inventory authority and incomplete content/report/integration screens. Do not claim all gaps are backend-only.
- [MANUAL_QA.md](MANUAL_QA.md) contains prioritized after-hours acceptance. Browser visual review and persisted AE-to-public propagation remain pending. Missing operational mock endpoints remain approved deferrals; only the storefront-owned mock is used.
- No commit, push, merge, deployment, new branch or destructive Git operation is authorized.

## Sprint 03 (2026-12-08)

This extends the historical Sprint 01/02 scope below. Continue on `dev` checkpoint `01b40bce20c35913243f9ebdd1b8eee0d859e57e`; no historical patch is reapplied.

- US-156: country-owned banners/home banner positions, static/legal pages and a minimal announcement singleton. Existing publication flags are independent. Copy banners/pages/coupons/announcements using one atomic backend command, assigned targets only, explicit confirmation, independent draft records and collision rejection. Country creation owns its legal-page copies.
- US-114: Arabic/English tabs on supported product/category, banner, page, coupon, shipping and announcement fields. Arabic names/titles are required; static-page Arabic content and announcement text are required. Existing optional product/category descriptions stay optional. English is optional. Shared English editors/report require exact `translations.manage`; country content retains item-action authorization and assignments. Report counts/pagination are server-owned.
- Optional English banner artwork can be replaced/removed independently. Missing EN artwork hides the banner in English storefronts. Text fallback, Odoo preservation of manual English and English-feed exclusion of products without translated titles belong to backend/storefront.
- US-155: scope Returns, Coupons, Contact Messages and customer order history. Preserve original order currencies and shared customer identity. Product reviews stay shared. Remount operational drafts/selections on country switches; preserve mutation origin/session guards.
- UI polish implemented: RTL table/header/action alignment, shared View action, native detail cards/facts, reliable flag assets, checklist badge alignment and known-code localization. Visual acceptance remains deferred.
- Pending adequate contracts: About Us/contact information, Store Ratings with order-origin routing, Testimonials, separate home sections, SEO, payment display/configuration, notification templates, reports/exports and integrations. Loyalty/Affiliates remain Saudi-only. Current scoped Settings have no contact-information fields.
- Backend assignments, permissions, atomic cloning, destination eligibility and publication are authoritative. Frontend implementation is not a production-readiness claim. Mock operational gaps remain approved deferrals; no second server.

- Preserve the dashboard route tree. Resolve the lowercase `country` search parameter against verified staff assignments. Without a country in the URL, prefer the tab selection, the last selection saved for this staff identity, then the profile default. Remember selections across sign-ins and browser restarts.
- Support assigned draft, live, and paused countries. Show the selector only for staff with multiple assignments. Deny explicit unauthorized links and end the session when a verified profile has no countries.
- Keep dashboard chrome Arabic and retain bilingual content fields. Reuse the shared HTTP client, existing React Query client, and existing controls.
- Keep staff, roles, product and variant core, categories, customer account/profile, and blog shared. Scope offers, operations, content placement, reports and integration settings by country. Loyalty and affiliates are Saudi-only.
- Treat Odoo prices and VAT as backend-owned read-only values in future country workflows. Country launch, pause and resume require backend commands.
- This sprint covers the country context, staff assignments, and Orders. The storefront repository owns the shared development mock.

## Sprint 02

- US-113: global country list, supported-country creation as draft, read-only Odoo/VAT summary, backend launch checklist and launch/pause/resume commands. Require exact `countries.manage`; Super Admin display role alone is insufficient. Main store cannot be paused; pause reason is 10–250 trimmed characters. Warnings do not block launch.
- US-157: retain shared product/variant identities; availability is dynamic `all` or nonempty `specific`. Project backend decimal-string country offers, read-only regular prices, missing-price filtering and country/variant-specific sale edits. Preserve legacy Saudi serializers without country headers. Clearing a sale sends both sale fields as null.
- US-155: scope Regions, Cities, Warehouses, Inventory, Shipping Methods and Settings reads, lookups, writes and caches. Remount operational forms when country changes. Reject writes and reconciliation after country revocation or session changes. VAT is backend-owned in managed mode.
- Backend owns atomic legal-page cloning, readiness, duplicate rejection, assignments, audit events, Odoo synchronization and order blocking. The dashboard does not implement these backend behaviors. Sprint 03, payment management, Odoo integration and translation management are outside scope.

## Final feature completion pass (2026-12-08)

Continue from clean dev checkpoint 4bf55cd. The final remaining-scope matrix at the top of TRACEABILITY.md supersedes earlier deferred classifications for About Us/contact, shared Store Ratings, copy warnings and product SEO.

- US-113 contact email/phone are specified editable country settings. Use exact countries.manage and assignment, international phone validation, native form/card, and country/session-safe writes. Currency/languages/VAT/Odoo fields retain their existing read-only/selection behavior.
- Adapt the existing About Us static-content singleton under US-156, with country HTTP/cache scope, country remount and AR-required/EN-optional tabs. Preserve its features/media workflow; contact data is a separate explicit country setting.
- Appendix B keeps Store Ratings shared. Enable the existing shared module in non-SA context with safe historical order-country links; unknown/unassigned origins do not navigate. Do not reclassify Testimonials based solely on the word ratings; editorial ownership needs the exact decision in the matrix.
- US-156 AS01 creates independent unpublished copies with warnings. Validate warning ownership, show localized persistent feedback and prevent publication until authoritative eligibility clears. Collisions still reject atomically.
- US-114 product SEO uses shared bilingual metadata in the existing product editor with exact translation/product action checks and a documented provisional API. No category SEO, SEO engine or redesign is introduced.
- Missing prerequisite modules must not be invented from country-scoping references. The matrix identifies US-064, US-062, Phase 1 templates, US-098/099, US-131/137/143/144/151, their absence and exact missing workflow rules. No Laravel-only deferrals or artificial completion claims.
- Existing native cards/forms/tabs/actions, Arabic chrome, server state/query ownership and single storefront mock ownership remain mandatory. Manual QA is deferred; no commits, pushes, merges or deployment.
