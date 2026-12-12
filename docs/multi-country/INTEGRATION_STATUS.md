# EPIC-12 integration status — D01 checkpoint

Updated 2026-12-12. `references/MULTI_COUNTRY_INTEGRATION_GUIDE.pdf` is the approved backend contract and business behavior source, including Section 8 differences. D01 covers country management and country-owned settings; the wider integration remains in progress.

- Implemented numeric-ID dashboard country list, detail, create, update, activation, deactivation and delete using `countries.view/create/update/delete`. Country code and currency are immutable on update; default countries cannot be deactivated or deleted. Laravel handles in-use delete conflicts.
- Country navigation and settings entry use `countries.view`. The selector reads the public `/countries` directory, independent of historical staff assignments. Successful writes invalidate dashboard country list/detail and public directory queries.
- VAT, free-shipping, gift-wrap and affiliate minimum payout are edited on the country form. Legacy Settings and Affiliate Settings forms no longer send these country-owned values; affiliate `min_payouts` is read-only.
- The configured public `/countries` endpoint returned a successful active-country directory with the documented seven fields. Focused D01 tests passed locally. Authenticated dashboard CRUD could not be exercised without authorized test credentials/data; no manual smoke test was run.
- Product pricing, content, orders, loyalty and affiliate workflows remain outside D01 and are not claimed complete. Existing Partial Returns route work was preserved.
