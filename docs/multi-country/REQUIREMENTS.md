# Multi-country requirements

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
