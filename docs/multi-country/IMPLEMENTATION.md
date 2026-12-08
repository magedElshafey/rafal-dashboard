# Sprint 01 dashboard foundation

The private dashboard outlet resolves country context after profile verification. The selector preserves search parameters and writes a history entry. Canonicalization replaces the current history entry. Sidebar and Orders links carry the country. Links without a country use the tab's last authorized setting, then the last setting saved in local storage for that staff ID, then the profile default. A new sign-in clears the tab hint and keeps the long-lived preference. Changing the selection in another tab leaves existing URLs intact. Browser preferences are hints and the profile determines access.

A non-secret per-staff marker records that a verified profile has previously supplied country claims. If a later profile omits all country fields, the dashboard blocks the workspace and offers a retry. A managed staff edit requires a valid assignment in the detail response before it enables the form.

Orders Index, Show, statuses, status transitions, and the Orders warehouse lookup use explicit request scope and country-prefixed cache keys. A transition captures the original country and session. A country switch uses separate cache entries, and country revocation removes cached scoped results for the revoked country. Staff and other shared resource keys remain country-free.

The home page currently renders a heading. A sales reporting read awaits an endpoint and an existing dashboard reporting surface.

## Transitional screen policy

Outside Saudi Arabia the dashboard permits Home, Orders, Admins, Roles, Categories, Blogs, and shared Customer account/profile. The legacy Customer Orders panel and Loyalty tab are Saudi-only. The existing Products screen mixes shared core with orderable offers and stock, so it is also gated outside Saudi Arabia pending decomposition.

Other legacy screens gated outside Saudi Arabia include Returns, Regions, Cities, Warehouses, Inventory, Shipping Methods, Settings, Coupons, Banners, Static Pages, About Us, Reviews, Store Ratings, Testimonials, Contact Messages, Loyalty and Affiliates. Payment methods, home sections, announcement bar, country launch, reporting and Odoo integration management await their own workflows. Saudi entry points retain their existing behavior.

## Manual QA

1. Sign in against the shared mock with one assignment, then with multiple assignments. Check Arabic RTL at mobile and desktop sizes. Verify selector visibility and access to assigned draft or paused countries.
2. Open Orders with filters, switch to UAE, navigate through the sidebar, refresh, and use Back/Forward. Open the same order ID in both countries and verify that delayed responses never render in the other country.
3. Attempt a UAE URL as Saudi-only staff. Revoke the selected assignment and refresh the verified profile by refocusing the tab. Revoke all assignments and confirm logout with the Arabic message.
4. Create or edit a staff user using specific and all assignments. Verify empty-specific validation and the multipart submission. Verify bilingual content fields remain available in the existing Blog form.
5. In UAE, open a gated operational route directly and confirm it issues no feature requests. Submit a Saudi order transition then switch while it is pending and check cache reconciliation against Saudi only.
6. Sign out and close the browser, then sign in again without a country in the URL. Confirm the saved country is restored only if assigned. Open two tabs with distinct country URLs and verify each follows its own URL.
