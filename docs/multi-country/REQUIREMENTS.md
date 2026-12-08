# Sprint 01 requirements

- Preserve the dashboard route tree. Resolve the lowercase `country` search parameter against verified staff assignments. Without a country in the URL, prefer the tab selection, the last selection saved for this staff identity, then the profile default. Remember selections across sign-ins and browser restarts.
- Support assigned draft, live, and paused countries. Show the selector only for staff with multiple assignments. Deny explicit unauthorized links and end the session when a verified profile has no countries.
- Keep dashboard chrome Arabic and retain bilingual content fields. Reuse the shared HTTP client, existing React Query client, and existing controls.
- Keep staff, roles, product and variant core, categories, customer account/profile, and blog shared. Scope offers, operations, content placement, reports and integration settings by country. Loyalty and affiliates are Saudi-only.
- Treat Odoo prices and VAT as backend-owned read-only values in future country workflows. Country launch, pause and resume require backend commands.
- This sprint covers the country context, staff assignments, and Orders. The storefront repository owns the shared development mock.
