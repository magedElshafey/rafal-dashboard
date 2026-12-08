# RAFAL Dashboard Multi-Country Architecture Audit

**Status:** Sprint 00 discovery for engineering review

**Repository:** Rafal Administration Dashboard only

**Audit date:** 2026-12-08

**Scope:** React dashboard architecture; no storefront, Next.js, SSR, SEO, or customer-facing routing analysis

## 1. Executive conclusion

The repository is a client-rendered Vite/React administration SPA with a sound feature-module structure, a single shared Axios client, TanStack Query for server state, Zustand for authentication, React Router for layouts and deep links, and a substantial Vitest/React Testing Library suite. It is a viable base for multi-country administration without duplicating modules.

Multi-country support does not exist yet. There is no operational country entity, country route/context, staff-country assignment, country request header, country-aware query key, country lifecycle screen, launch checklist, payment-method module, or Odoo screen. The existing `country-dropdown` is a phone-country-code input and must not be reused as operational store context.

The safest design is:

1. Keep one dashboard route tree and make `?country=<code>` the canonical, shareable country selection while preserving current `/dashboard/...` paths.
2. Derive the selected country from the URL and the authenticated staff profile; persist only the last authorized preference as a fallback.
3. Pass the selected country explicitly into country-scoped query hooks and requests. Centralize its wire representation in the shared HTTP layer after the backend chooses a header or URL contract.
4. Put the country identifier in every country-scoped query key and mutation target. Do not rely on cache clearing alone for isolation.
5. Split shared product identity/content from country-specific catalogue offer data such as availability, price, discount, VAT-derived presentation, and status.
6. Add contract-driven MSW handlers in a future implementation sprint. This SPA needs browser and Vitest interception, not server-side interception.

The main implementation blocker is the missing backend contract: country identity/lifecycle, current-staff country assignments, country selection transport, country-scoped permission semantics, and resource-by-resource scope are not defined.

## 2. Current architecture summary

### Runtime and framework

Evidence: `package.json`, `vite.config.ts`, `src/main.tsx`, `src/App.tsx`.

- React `19.2.3`, TypeScript `5.7.2`, Vite `6.4.3`.
- React Router DOM `6.20.1` with `createBrowserRouter`.
- TanStack React Query `5.66.0` for server state.
- Axios `1.12.0` through one shared client.
- Zustand `5.0.3` for authentication and a legacy query store.
- i18next/react-i18next for interface and content-field localization.
- React Hook Form with Yup or Zod at feature/API boundaries.
- Tailwind CSS 4 plus Radix/shadcn-style local primitives.

`src/App.tsx` owns the root providers: theme, one `QueryClientProvider`, toast notifications, cross-tab authentication synchronization, authenticated-profile synchronization, Suspense, and the router. There is no SSR or server-component boundary.

### Repository organization

Evidence: `docs/FRONTEND_ARCHITECTURE.md` and `src/modules/`.

- `src/modules/<domain>` owns pages, components, hooks, services, query keys, types, schemas, locales, and tests.
- `src/components/core` contains app-level layout/form primitives.
- `src/components/shared` contains reusable dashboard, responsive-data, query-state, empty-state, tabs, file, and drawer patterns.
- `src/components/form` contains React Hook Form-aware controls.
- `src/components/ui` contains lower-level Radix/shadcn-style primitives.
- `src/config`, `src/lib`, `src/services`, `src/store`, `src/types`, and `src/utils` contain shared infrastructure.

This organization should be preserved. Country management belongs in a new domain module; country context/transport/query helpers are the only justified shared additions.

## 3. Routing and application layouts

Evidence: `src/routes/index.ts`, `src/routes/routes.ts`, `src/routes/privateRoutes/index.tsx`, `src/modules/dashboard/layout/DashboardShell.tsx`, `src/modules/dashboard/layout/DashboardTopbar.tsx`, and `src/modules/dashboard/layout/dashboard-navigation.ts`.

- Public authentication is `/login`.
- `/` redirects to `/dashboard`.
- All dashboard routes are children of `RequireAuth -> DashboardShell -> Outlet`.
- Feature pages are lazy-loaded; the shell keeps the responsive sidebar/topbar mounted while route content suspends.
- Current route families include dashboard, products, categories, customers, admins, roles, orders, returns, warehouses, inventory, regions, cities, shipping methods, coupons, settings, loyalty, blogs, static pages, banners, reviews, ratings, testimonials, contact messages, and affiliates.
- Filters are generally intended to be URL search parameters through `src/store/queryContext/queryContext.tsx` and feature serializers. This supports a canonical `country` search parameter without replacing the route tree.
- No route carries a country identifier and no route guard validates country access.

### Recommended dashboard country URL

Use the existing path and add a canonical search parameter:

```text
/dashboard/orders?country=sa&status=processing
/dashboard/products/42?country=ae
```

Why this is the lowest-risk option:

- Existing route constants, lazy routes, bookmarks, and detail paths remain valid.
- Country is shareable and Back/Forward-aware, consistent with the project's URL-filter rule.
- The existing query context preserves unrelated search parameters when updating managed filters.
- A `/dashboard/:country/...` migration would touch every route helper, match rule, link, redirect, and test without a demonstrated dashboard requirement.

Rules required in implementation:

- Missing country: replace the URL with the staff member's authorized default or last still-authorized preference.
- Unknown or unauthorized country: render a country-access denial; never silently expose another country's default.
- Switch country with `replace: false` so Back returns to the previous country.
- Shared-resource screens may retain the parameter for consistent navigation, but must not add it to shared API/cache identities.
- Navigation helpers must preserve the canonical country parameter. Raw links that drop it are a regression risk.

## 4. API services and HTTP client

Evidence: `src/utils/http.ts`, `src/utils/create-http-client.ts`, `src/config/axios.ts`, `src/config/axios.helpers.ts`, and `src/config/env.ts`.

Current flow:

```text
page/component -> feature query or mutation hook -> feature service -> $http
-> shared Axios instance -> auth/locale interceptors -> VITE_API_BASE_URL
```

Current behavior:

- Feature services are the only feature layer allowed to call HTTP.
- `$http` provides typed GET/POST/PUT/PATCH/DELETE, cleaned query parameters, FormData support, upload progress, and `AbortSignal` cancellation.
- The request interceptor sets `Authorization`, `Default-Language`, `Accept-Language`, `X-Locale`, and JSON `Accept`.
- A current-session `401` clears auth and query cache and redirects to Login.
- A `403` normally redirects to `/403`; selected feature requests may handle it locally.
- Errors are translated to shared toast categories; features map detailed validation errors.
- `VITE_API_BASE_URL` is the only API base configuration.

There is no country header, country URL prefix, request option, or country-aware response validation.

### Recommended country request seam

Do not let feature services manually compose country headers. Extend the shared request options with an explicit, typed country context and let one transport adapter map it to the agreed backend contract, for example `X-Country-Code: sa` or a path/query equivalent.

The context must be captured by the query/mutation invocation. An interceptor that reads only the latest global selection can send an old in-flight operation to a newly selected country. Explicit request context plus a country-bearing query key makes race behavior auditable.

Country-scoped services should require country context in their function signature. Shared services should not accept or transmit it. This makes accidental scope mixing visible in TypeScript and tests.

The backend must remain authoritative for permissions, price, VAT, totals, availability, launch transitions, payments, and operational validation.

## 5. Server state, query caching, and mutations

Evidence: `src/lib/react-query/query-client.ts`, `src/lib/react-query/query-times.ts`, feature `queries/*.keys.ts`, and feature mutation hooks.

- One browser-wide `QueryClient` uses a five-minute default stale time and 30-minute garbage collection time.
- Query-key factories include feature prefixes, filters, and entity IDs.
- Mutations cancel affected reads, update or remove exact caches where safe, and invalidate narrowly.
- Authentication identity boundaries can cancel/reset/remove queries and increment an epoch that prevents stale post-await writes.

Current examples are country-blind:

```text
['products', 'list', filters]
['products', 'detail', productId]
['orders', 'list', filters]
['orders', 'detail', orderId]
['settings', 'detail']
['warehouses', 'list', filters]
['cities', 'list', filters]
```

These keys will cross-contaminate country data if the selected country changes.

### Required cache-key policy

Use a consistent country segment for scoped data:

```text
['orders', 'country', countryCode, 'list', filters]
['orders', 'country', countryCode, 'detail', orderId]
['settings', 'country', countryCode, 'detail']
['product-offers', 'country', countryCode, 'detail', productId]
```

Keep shared keys country-free:

```text
['products', 'detail', productId]
['categories', 'list', filters]
['customers', 'detail', customerId]
['roles', 'list', filters]
['permissions', 'grouped']
```

Switching country should cancel active queries/mutations that are unsafe to continue and let the new country keys load naturally. It should not clear shared caches or reload the page. Mutation hooks must capture the originating country and write only to that country's keys, even if the user switches while a request is pending.

## 6. Global state and persistence

Evidence: `src/store/auth.ts`, `src/modules/auth/components/AuthStorageSync.tsx`, `src/components/theme/ThemeProvider.tsx`, `src/config/i18.ts`, `src/modules/dashboard/layout/useSidebarPreferences.ts`, and `src/store/query.ts`.

Persisted browser state today:

- `rafal_auth_session`: token plus normalized admin identity and role display names.
- Locale preference.
- Theme preference.
- Sidebar collapsed state and width.

Auth storage synchronizes across tabs and clears the query cache when the authenticated identity changes. Effective permissions are deliberately not trusted from persisted storage.

Recommended country state:

- URL `country` is authoritative for the active view.
- The authenticated profile supplies authorized countries and the default country.
- A versioned local-storage preference may remember only the last country code per staff identity; it is a convenience hint, not authorization evidence.
- On startup and every profile refresh, intersect the URL/preference with the server-returned assignments.
- Synchronize a country change across tabs only if product requirements demand it; the URL in each tab may intentionally represent a different country.
- Do not duplicate server country records or lists in Zustand. React Query owns them.

`src/store/query.ts` is an older Zustand query store using `any`; it should not become the country source. The URL-aware query context is the safer existing convention.

## 7. Authentication, authorization, RBAC, and staff assignments

Evidence: `src/modules/auth/service/login.service.ts`, `src/modules/auth/service/profile.service.ts`, `src/modules/auth/components/AuthProfileSync.tsx`, `src/modules/auth/guards/RequireAuth.tsx`, `src/modules/auth/utils/staff-authorization.ts`, `src/modules/admins/`, and `src/modules/roles/`.

Current behavior:

- Login uses `POST /dashboard/auth/login` and persists a Laravel-style bearer token.
- The root profile observer calls `GET /dashboard/auth/profile`, verifies staff identity, and stores verified role/effective-permission claims only in memory.
- `RequireAuth` checks authentication only; it does not enforce granular permissions.
- `canAccessStaffAction` recognizes verified `Super Admin` or an exact effective permission.
- Granular authorization is implemented only in selected areas, notably affiliates; the sidebar and most routes are not permission-filtered.
- Admin create/update contracts contain name, email, password, and roles only. There are no country assignments in `src/modules/admins/types/admin.types.ts`, the form, or `admins.service.ts`.
- Roles and the grouped permission catalog are shared resources. Frontend checks are usability controls, never a security boundary.

Required backend/auth contract:

```text
current staff
  -> authorized countries [{ id, code, name, status, currency, isDefault }]
  -> effective global permissions
  -> effective permissions by country, if permissions vary by assignment
```

Required decisions:

- Are roles global with country assignments separate, or can a staff member have different roles per country?
- Is Super Admin global, and may it access draft/paused countries?
- Can staff see country metadata for unauthorized countries?
- What happens when an assignment is revoked while a tab is open?
- Which permissions control country lifecycle, assignment, pricing, and launch checks?

Country switching must be limited to the current profile's assignments. Backend authorization must validate every scoped request independently of the selected UI country.

## 8. Dashboard language and content localization

Evidence: `src/config/i18.ts`, `src/lang/resources.ts`, module `locale/ar.json` and `locale/en.json` files, `src/modules/dashboard/layout/DashboardLanguageToggle.tsx`, and localized domain types/forms in products, categories, blogs, banners, static pages, cities, and regions.

Current dashboard UI supports Arabic and English, persists the selection, and updates `html[lang]` and `dir`. The topbar exposes an AR/EN switch. Many managed content contracts use bilingual `{ ar, en }` fields.

Target decision for this project: the dashboard remains Arabic-only.

Implications:

- Country and dashboard language must remain independent; selecting UAE must not change UI language.
- No country-language route segments are needed in this dashboard.
- A future UI change should remove the language switch and fix the app UI locale to Arabic while preserving RTL behavior.
- Arabic-only dashboard chrome does not automatically mean content models are Arabic-only. Existing bilingual storefront content fields should remain until product/backend explicitly changes the content contract.
- Country-specific content should be modeled as shared content plus country publication/placement overrides where the business rule says the content identity is shared.

## 9. Shared versus country-scoped resources

The following matrix combines the supplied business rules with current module evidence. Rows marked **Decision required** contain conflicting or incomplete requirements.

| Resource | Recommended scope | Current evidence and impact |
| --- | --- | --- |
| Countries and launch checklist | Global control plane with country lifecycle | No module, route, types, service, or UI exists. |
| Staff admins | Shared identity; assigned countries scoped | `admins` has roles only; assignment contract/UI is missing. |
| Roles and permission catalog | Shared definitions | Existing `roles`/`permissions` keys should stay country-free unless backend defines country-specific roles. |
| Customers | Shared identity/profile | Current customer keys are global. Country-specific orders/addresses must not be merged into the profile cache. |
| Product core | Shared | Keep SKU, names, descriptions, media, category, variants, and attributes as shared identity. |
| Product market offer | Country-scoped | Availability, active state, base/variant prices, discount, and catalogue status are currently embedded in product models and must be separated by contract. |
| Categories | Shared | Supplied business rule says shared; country visibility/merchandising may require a scoped assignment layer. |
| Orders and returns | Country-scoped | Current order keys and endpoints have no country dimension; returned currency is authoritative. |
| Warehouses and inventory | Country-scoped | Current warehouses are linked to cities but not countries. Product stocks reference warehouse IDs. |
| Regions and cities | Country-scoped | Current geography has region/city only; country parentage is absent. |
| Shipping and payment methods | Country-scoped | Shipping module exists; no payment-method administration module was found. |
| Settings, VAT, fees, thresholds | Country-scoped | Current singleton `/dashboard/settings` and `['settings','detail']` would collide across countries. |
| Coupons | Country-scoped | Current contract has no country ID and values have no currency field. |
| Loyalty rules | **Decision required** | Current UI contains SAR-specific presentation; decide whether program/rules/ledgers are global or per country. |
| Blog content | Shared identity with scoped publication if needed | Supplied rule says blog content is shared, while the broader brief says content differs by country. Resolve by separating content from country publication unless product decides otherwise. |
| Static pages, banners, About Us, testimonials | **Decision required** | Current bilingual resources are global. Decide shared content plus country placement versus fully country-owned records. |
| Reviews and store ratings | Country-attributed operational data | Product/customer may be shared, but moderation and store rating views need country filtering/identity. |
| Contact messages | Likely country-scoped | Operational ownership requires a country signal in submissions/backend data. |
| Affiliates and payouts | **Decision required** | Financial amounts/currency and attribution make scope material; current module is country-blind. |

## 10. Product management and country-specific pricing

Evidence: `src/modules/products/types/product.types.ts`, `product-variant.types.ts`, `api/products.service.ts`, `api/product-variants.service.ts`, `queries/products.keys.ts`, product forms, and `docs/frontend/ADR_PRODUCT_MANAGEMENT_WORKFLOW_AND_RESOURCE_BOUNDARIES.md`.

Current product data combines shared and market-specific concerns:

- Shared candidates: SKU, slug, localized name/description, category, media, personalization configuration, variants, and attributes.
- Market candidates currently on the product/variant: `basePrice`, `basePriceInclVat`, `discountPercentage`, `discountEndAt`, `isActive`, and variant `priceOverride`.
- Stock is attached to warehouses, which themselves lack a country parent.
- Product Create is one aggregate multipart transaction; Edit uses dedicated product, variant, stock, and media boundaries.
- Product list/detail keys are global and prices have no currency field.

Recommended contract shape:

```text
Product (shared)
  -> variants (shared)
  -> countryOffers[country]
       availability/status
       base price and variant overrides
       discount and effective dates
       tax class or backend-calculated VAT presentation
       optional country merchandising fields
```

Do not clone products per country and do not add `saPrice`/`aePrice` fields. The selected country identifies an offer record. Currency comes from the country and is read-only in pricing forms; there is no currency selector or conversion.

Preserve the accepted aggregate-create boundary. Before modifying Create, the backend must decide whether initial country offers are part of the same transaction or a subsequent explicitly non-transactional workflow. Do not simulate an atomic multi-resource save in the frontend.

## 11. Country management and launch checklist

No country-management or launch-checklist implementation exists.

Recommended country domain fields, subject to backend approval:

- Stable ID and immutable code.
- Arabic display name.
- Currency code and display metadata.
- Lifecycle: `draft | live | paused`.
- Operational configuration completeness returned by the backend.
- Staff assignment summary.

Lifecycle transitions must be backend commands, not arbitrary frontend status writes. The backend should return blocking checklist items and transition errors, for example missing payment method, shipping coverage, price coverage, VAT, or required content. The dashboard renders those facts and confirmations but does not calculate launch eligibility as authority.

Country list/detail and lifecycle queries belong to a global control-plane namespace; resources inside a country use country-scoped namespaces.

## 12. Odoo and integration screens

Targeted searches found no Odoo/ERP module, route, service, query key, navigation entry, or integration settings screen. The affiliate module is an external business integration area but is not evidence of an Odoo architecture.

Therefore no existing Odoo screen can be adapted. Before implementation, obtain:

- Whether Odoo configuration is global or per country.
- Connection/status endpoints and safe health data.
- Per-country warehouse, tax, price-list, product, and order mappings.
- Sync direction, retry/reconciliation semantics, idempotency, and audit history.
- Permission names and secret-handling rules.

Never expose or persist integration credentials in browser state. The dashboard should receive redacted status/configuration models and issue backend commands only.

## 13. Existing reusable components and design system

Evidence: `src/components/ui/`, `src/components/form/`, `src/components/core/`, and `src/components/shared/`.

Reuse these existing surfaces:

- Dialogs: `dialog.tsx`, `alert-dialog.tsx`, `sheet.tsx`, and `EntityFormDrawer` patterns.
- Inputs: `FormInput`, `FormSelect`, `FormCombobox`, `FormMultiSelect`, `FormRadioInput`, `FormSwitch`, `FormCheckbox`, `FormDatePicker`, `FormEditor`, `FormPhoneInput`, and `FormTagsInput`.
- Lists/data: table primitives, `ResponsiveDataLayout`, pagination, badges, cards, tabs, breadcrumbs, and popovers.
- Async states: `QueryStateBoundary`, `QueryLoadingState`, `QueryStateNotice`, skeletons, `RouteLoadingFallback`, and `EmptyState`.
- Forms/layout: `FormWrapper`, `FormBodyLayout`, `FormActionsLayout`, `Container`, and `Section`.
- Feedback/actions: shared buttons, tooltips, toast infrastructure, and delete confirmations.

The phone `country-dropdown.tsx` uses the `country-data-list` package for telephone country codes. It is not a source of enabled Rafal countries, lifecycle, currency, authorization, or API identity. A dashboard country switcher may reuse lower-level select/popover/command primitives, not that data model.

## 14. Mock API strategy

### Current state

- No `msw`, Mirage, json-server, Axios mock adapter, browser mock worker, or local mock API server is installed.
- Production feature services call the real shared HTTP client.
- Tests mainly use Vitest mocks/spies around `$http` or services plus JSON/TypeScript fixtures.
- Previous feature-specific mock modes documented in Settings and Shipping Methods were removed.

### Recommendation

Adopt MSW in Sprint 01 only after dependency approval. It is the least complex fit because this is a browser-only SPA:

- Browser worker intercepts the existing Axios traffic without changing feature services.
- `setupServer` can run the same contract handlers in Vitest/jsdom.
- No Next.js/server-side interception is required.
- Switching to the real backend later is an environment/bootstrap change rather than a service rewrite.

Organize mocks by API contract, not UI component:

```text
mock database -> country/shared domain handlers -> scenario controls -> Axios/services -> queries/UI
```

Required capabilities:

- Seed Saudi Arabia and UAE plus draft/live/paused lifecycle scenarios.
- Validate bearer auth, authorized country, exact permissions, payloads, and backend-style 401/403/409/422 failures.
- Maintain shared identities separately from country-scoped offers, inventory, settings, coupons, content assignments, and orders.
- Persist mutations in a central in-memory database for a session; add a versioned non-secret browser persistence adapter only if reload persistence is required for demos.
- Provide deterministic reset/seed controls for tests.
- Support latency, network error, stale response, empty state, and partial-failure scenarios.
- Never embed mock business data in components or TanStack hooks.

Trade-off: MSW adds one development dependency and a worker asset. A custom Axios adapter avoids a dependency but couples mocks to Axios, bypasses more realistic network behavior, and makes browser/test parity harder. A separate local server adds deployment/process complexity that this SPA does not currently need.

## 15. Testing, CI, and regression risks

Evidence: `vite.config.ts`, `src/test/setup.ts`, `docs/TESTING_AND_VALIDATION.md`, `.github/workflows/lint.yml`, and repository test inventory.

Current quality baseline:

- Vitest 3, jsdom, React Testing Library, jest-dom, and user-event.
- 266 `*.test.*`/`*.spec.*` files were found under `src` during this audit.
- Strong service, query-key, mutation, route, auth, form, accessibility, RTL, and cache behavior coverage exists across modules.
- No Playwright/Cypress/end-to-end project was found.
- CI runs strict lint, TypeScript, and Prettier. The lint workflow does not run Vitest; deployment runs a production build after pulling/installing.

Highest-risk regressions:

1. Cross-country cache contamination from missing country key segments.
2. A pending request or mutation completing after a switch and writing to the wrong country's cache.
3. Navigation/filter updates dropping or overwriting the country parameter.
4. Trusting persisted country selection after staff assignment revocation.
5. Treating frontend route/action hiding as authorization.
6. Conflating shared products/categories/customers with country-specific operational records.
7. Editing a price without displaying immutable country/currency context.
8. Hardcoded SAR labels, especially loyalty history and settings currency copy.
9. Country-blind singletons such as Settings and country-blind detail IDs.
10. Broad invalidation/refetch or page reloads on country switch.
11. Removing bilingual content fields merely because dashboard chrome is Arabic-only.
12. Launch checklist or financial calculations becoming frontend-authoritative.

Minimum focused coverage before feature rollout:

- Country URL resolution, normalization, deep links, Back/Forward, and navigation preservation.
- Authorized/default/revoked staff assignments and cross-tab auth refresh.
- Request context/header mapping and absence on shared requests.
- Query-key isolation for every scoped module and exact shared-key stability.
- Switch-during-query and switch-during-mutation races.
- Country-specific 401/403/409/422, loading, empty, retry, and stale-response states.
- Product shared core versus offer pricing/availability.
- Arabic-only dashboard chrome and RTL behavior.
- Mock handler contract tests and reset determinism.
- A small browser E2E smoke suite is recommended for country switching because jsdom cannot prove full navigation/layout behavior.

## 16. Existing behavior that must be preserved

- Current authenticated `/dashboard` paths and refreshable detail routes.
- Lazy route boundaries and stable dashboard shell loading dimensions.
- Shared Axios auth/error behavior and cancellation.
- Narrow cache updates/invalidation without page reloads.
- URL-backed feature filters.
- Arabic RTL semantics, keyboard operation, visible focus, responsive desktop/mobile layouts, and semantic loading/error/empty states.
- Existing shared form, table, drawer, dialog, and query-state primitives.
- Product aggregate Create and dedicated Edit child-resource boundaries until the backend changes the contract.
- Backend-owned order totals, VAT, currency, payment, permissions, and lifecycle validation.
- Shared customer identity, staff, roles, product core, categories, and blog identity per the supplied business rules.

## 17. Blockers and required decisions

### Backend/API blockers

1. Country Index/Show schema, immutable identifier, currency, lifecycle, and transition endpoints.
2. Current-staff authorized countries, default country, assignment revision, and effective permissions.
3. Country transport contract: header, path, query, or token claim.
4. Resource scope matrix confirmed by backend/product.
5. Product shared-core/country-offer read and write contracts, including Create transaction behavior.
6. Country parentage for regions, cities, warehouses, and inventory.
7. Country-scoped singleton endpoint semantics for settings/VAT/fees/loyalty.
8. Country-specific coupon, content publication, shipping, payment, review, affiliate, and integration contracts.
9. Launch readiness/checklist response and transition error semantics.
10. Odoo ownership, mapping, status, and command contracts.

### Product/UX decisions

1. Which country opens by default for staff assigned to multiple countries?
2. Must separate tabs keep independent countries or synchronize the last choice?
3. Are paused countries administrable, and by whom?
4. Which content is shared identity plus country publication versus fully country-owned?
5. Are loyalty and affiliate programs global or country-scoped?
6. Is a product allowed to be created without any country offer?
7. What does the launch checklist show, and which items link to which screens?
8. Should legacy English dashboard UI resources remain dormant or be removed later? This audit recommends keeping them until a separate cleanup decision.

## 18. Recommended implementation sequence

1. **Approve contracts and scope matrix.** Resolve the blockers above before UI construction.
2. **Add mock transport foundation.** Add approved MSW tooling, typed fixtures, scenario/reset controls, and contract tests; do not change feature UI yet.
3. **Add country control plane.** Implement country types/service/query keys and global Country list/detail/lifecycle screens using existing components.
4. **Extend authenticated profile.** Add authorized assignments/default and country-aware permission semantics; update Admin assignment management.
5. **Add canonical country context.** Resolve `?country=`, validate authorization, persist only a preference hint, and place the switcher in `DashboardTopbar`.
6. **Add transport and cache isolation.** Introduce explicit request context and country-key helpers with race tests before migrating domains.
7. **Migrate foundational geography/operations.** Regions, cities, warehouses, inventory, settings, shipping, and payment administration.
8. **Separate product core from country offers.** Add availability/pricing/discount workflows while preserving accepted product resource boundaries.
9. **Migrate transactions.** Orders, returns, coupons, loyalty, reviews/ratings, contact messages, affiliates, and reports.
10. **Migrate content publication.** Blogs, static pages, banners, About Us, and testimonials according to the approved shared/scoped model.
11. **Add launch checklist and integrations.** Consume backend readiness and Odoo/integration contracts; keep commands backend-authoritative.
12. **Harden and release.** Focused module tests, query isolation/race suite, Arabic/RTL browser checks, country-switch E2E smoke coverage, then broader validation.

Each migration should make scope explicit in types, service input, query key, invalidation, UI heading/context, permissions, tests, and mock handlers before the next module begins.

## 19. Relevant file map

| Concern | Current source of truth |
| --- | --- |
| Root providers | `src/App.tsx` |
| Router composition | `src/routes/index.ts` |
| Route constants | `src/routes/routes.ts` |
| Private route tree | `src/routes/privateRoutes/index.tsx` |
| Dashboard shell/topbar/navigation | `src/modules/dashboard/layout/` |
| HTTP wrapper | `src/utils/create-http-client.ts` and `src/utils/http.ts` |
| Axios/interceptors | `src/config/axios.ts` and `src/config/axios.helpers.ts` |
| Query client/auth boundary | `src/lib/react-query/query-client.ts` |
| URL query context | `src/store/queryContext/` |
| Auth state/persistence | `src/store/auth.ts` |
| Profile claim sync | `src/modules/auth/components/AuthProfileSync.tsx` |
| Staff authorization helper | `src/modules/auth/utils/staff-authorization.ts` |
| Admins and roles | `src/modules/admins/` and `src/modules/roles/` |
| Product boundaries | `src/modules/products/` |
| Operational domains | `src/modules/orders/`, `warehouses/`, `inventory/`, `cities/`, `regions/` |
| Settings/shipping/coupons | `src/modules/settings/`, `shipping-methods/`, `coupons/` |
| Content domains | `src/modules/blogs/`, `static-pages/`, `banners/`, `about-us/`, `testimonials/` |
| Shared components | `src/components/core/`, `form/`, `shared/`, and `ui/` |
| Localization bootstrap | `src/config/i18.ts` and `src/lang/resources.ts` |
| Test bootstrap | `src/test/setup.ts` and `vite.config.ts` |
| Architecture conventions | `docs/FRONTEND_ARCHITECTURE.md` |
| Validation conventions | `docs/TESTING_AND_VALIDATION.md` |

## 20. Audit boundaries

This report is based on the committed dashboard repository and clean working tree observed on 2026-12-08. No feature code, dependencies, tests, builds, browser sessions, live APIs, backend repositories, or storefront repositories were changed or executed. Backend behavior described as missing or proposed is not claimed to exist.
