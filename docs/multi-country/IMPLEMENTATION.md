# Multi-country dashboard implementation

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
