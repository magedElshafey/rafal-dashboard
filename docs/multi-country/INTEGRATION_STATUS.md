# EPIC-12 integration status — D01 checkpoint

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
