# RAF-722 — Product loyalty eligibility

## Evidence and acceptance status

Frontend implementation is prepared for backend contract/browser acceptance. End-to-end persistence and loyalty enforcement are **not verified**.

- The user supplied the November 21 backend message naming the new Product column `earns_loyalty_points`, and confirmed the current business behavior that all catalog products earn points by default.
- Existing repository implementation and `PRODUCTS_BACKEND_INTEGRATION_NOTES.md` establish `GET /dashboard/products`, `GET /dashboard/products/:id`, multipart aggregate `POST /dashboard/products`, and partial `PUT /dashboard/products/:id` (JSON without new images, multipart with images).
- No updated field-level API specification or backend source was available. The connected task lookup did not provide RAF-722. Column existence alone does not verify request validation, resource exposure, database defaults, migration backfill, persistence or calculation enforcement.
- No live API writes, orders, points changes or historical smoke-test replays were performed. All automated fixtures are synthetic.

The Create switch starts ON to match the user-confirmed business policy; this is an explicit frontend choice, **not evidence of the backend's omitted-field default**. Write encoding follows existing Product Boolean conventions and still requires backend acceptance for this particular field.

## Implementation

- Existing shared `FormSwitch` in the Product settings section, with Arabic/English label and description, keyboard operation and saving-disabled behavior. No alternative form or dependencies.
- Form state and validation require a real Boolean; Create carries it into the existing aggregate payload. Multipart writes use `"1"`/`"0"`; JSON Update uses `true`/`false`.
- Edit hydrates saved values and writes eligibility only when dirty. Unrelated changes omit it, preserving an excluded Product. New images and existing Variant/media workflows retain their existing serialization.
- Read normalization recognizes Booleans and the existing Product `0`/`1` number/string representations. This is defensive compatibility, not a claim that the new field has been observed with each representation. Missing, null or malformed values become an explicit unknown state. Edit shows a localized unavailable message instead of an invented ON/OFF control; other fields remain editable and do not submit eligibility.
- A complete Update response confirming the requested eligibility needs no extra request. An incomplete or contradictory successful response triggers one authoritative GET of that Product. Confirmed read-back uses the existing success/cache/form-reset path. Failed, malformed, wrong-identity or contradictory read-back produces a localized uncertainty warning, preserving the draft and previous cache without replaying the mutation. Genuine transport/422 failures retain existing handling; unrelated-field updates do not gain read-back requests. No client check proves durable database persistence or points enforcement.
- Product Details uses the existing Badge for eligible, excluded or unavailable. The list parser preserves the field if present, but the table gains no column or filter; Index exposure is unverified.
- Existing field-error mapping includes `earns_loyalty_points`. Existing success/error feedback, query invalidation, authorization and resource boundaries remain in place. No points calculation occurs in the Dashboard.

## Changed files

Paths below are relative to `src/modules/products/`:

- `types/product.types.ts`
- `schemas/product-create.schema.ts`, `schemas/product-create.schema.test.ts`
- `api/products.service.ts`, `api/products.service.test.ts`
- `utils/product-create.utils.ts`, `utils/product-edit.utils.ts`
- `utils/product-error.utils.ts`, `hooks/useUpdateProduct.ts`
- `components/ProductCreateForm.tsx`, `components/ProductEditForm.tsx`, `components/ProductFormSections.tsx`, `components/ProductDetailsOverview.tsx`
- `locale/ar.json`, `locale/en.json`
- `locale/product-loyalty.locale.test.ts`
- `pages/ProductCreatePage.test.tsx`, `pages/ProductEditPage.test.tsx`, `pages/ProductDetailsPage.test.tsx`
- This acceptance note. Affiliate files are unchanged.

## Final UI and response corrections

The initial Arabic loyalty strings contained literal ASCII question marks in the JSON source. The earlier PowerShell-to-Node pipeline used `us-ascii` output encoding and lost the Arabic characters before writing the otherwise valid UTF-8 file. i18n imports and rendering faithfully displayed the damaged source; fonts were not responsible. Direct UTF-8-safe patches restore all six strings and add the Arabic uncertainty warning. Only `products.loyalty.*` translations changed.

Create and Edit now use the requested label and description, with an explicit control/label gap, helper spacing, bounded readable line length, wrapping and RTL text alignment. Shared Switch focus and disabled behavior remain unchanged. Literal Arabic and English assertions cover actual Create/Edit UI, Details badges and the translation resources; every Arabic loyalty string must contain Arabic and no replacement question marks. Earlier tests that compared UI text with the same `i18n.t()` value could not detect source corruption.

Files touched specifically for these corrections: both Product locale JSON files; `locale/product-loyalty.locale.test.ts`; `components/ProductFormSections.tsx`; `api/products.service.ts` and its test; `utils/product-error.utils.ts`; `hooks/useUpdateProduct.ts`; the three Product Create/Edit/Details page tests; and this note. Accepted feature/default/serialization files remain preserved.

## Validation

Initial implementation run: 309 passed, 6 failed (315 total). An isolated export of committed HEAD reproduced the exact same six failures: 271 passed, 6 failed (277 total). Both used Vitest with two workers and a 20-second per-test timeout. Final-correction Product run: 323 passed, 6 failed (329 total), with exactly the same six baseline failures and no new failures. TypeScript, changed-source ESLint, changed-file Prettier, Git whitespace checks and the production build pass. The build retains its large-chunk warning. No real-browser visual pass or live mutation is claimed. Tests exercise actual form-to-service serialization, true/false Create, saved-value hydration, toggling and response reset, unknown values, omission during unrelated edits, JSON/multipart false preservation, unchanged images/Variants, strict form Booleans, keyboard operation and literal Arabic/English labels/statuses.

The six existing failures are unchanged feedback expectations: Product deletion Variant conflict; Create personalization-language errors; Create bracket/dot/image errors; Create nested Warehouse errors; Create Variant pricing/active/attribute errors; and Edit language errors. Current shared helpers use localized fallback text, while those tests expect backend strings. They were not modified.

## Minimal browser acceptance and backend blockers

1. In an approved test environment, sign in as an administrator with existing Product access. Open Create in Arabic and English; check the ON default, clear label/description, keyboard Space, focus, RTL and narrow mobile layout.
2. Create one synthetic eligible Product and one excluded Product using the existing required image/Variant flow. Inspect multipart `earns_loyalty_points=1` and `=0`. Confirm both survive a fresh Product GET and browser reload. The Create response's ID alone is not proof of saved eligibility.
3. Open both Products in Edit. Verify the actual saved switch values, toggle each direction and save. Confirm JSON Boolean encoding without images and multipart `1`/`0` when adding an image; reload and verify durable persistence and the Details badge.
4. Change only SKU or another unrelated field on the excluded Product. Confirm eligibility is omitted from the request and remains false after reload. Verify existing images, prices, personalization and Variants are unchanged.
5. Using isolated synthetic responses, check missing/invalid eligibility (unavailable message, no eligibility write), 422 field mapping, and incomplete/contradictory successful Update responses. A confirmed response should make one PUT and no follow-up GET; an uncertain acknowledgement should make one PUT and one Product GET. Matching read-back succeeds; unconfirmed read-back warns, keeps the complete draft and does not replay. Do not simulate errors by mutating live financial data.
6. Backend owner must confirm Store/Update validation accepts the chosen encodings, Show/Update resource exposure, optional Index exposure, omitted-field Create default, migration initialization for existing Products, and that partial updates preserve omitted eligibility.
7. Backend/order QA must verify eligible-only, excluded-only and mixed carts, including quantities, discounts, cancellations/refunds and repeated processing under the existing loyalty rules. Confirm excluded lines do not contribute earned points, calculation happens server-side, and changing eligibility does not retroactively alter already-earned points. No checkout or Storefront implementation is included here.

Suggested commit, not created: `feat(products): add product loyalty points eligibility controls`.

Suggested correction commit, not created: `fix(products): restore Arabic loyalty text and reconcile uncertain saves`.
