# Dashboard Consumer Foundation checkpoint

Date: 2026-12-09. Starting branch `dev`, HEAD `1fa6db681f2d161af56633ae779266b4b17b857a`, clean working tree. Implementation is uncommitted. No dependencies, routes, navigation, simulator, calculator or new workflow UI were added.

## Artifact integrity

Both UTF-8 artifacts were hashed after CRLF-to-LF conversion without trimming. Requirements `PR-REQ-0.1.0`: `92F39314E44314EFCEDA8565D78B0D0D4A254C566205A422B1EB39217E8BB664`. Contract `PR-API-0.1.0-rc.2`: `8C3C1F1369F398EE9D69C4E59ED04B27CF1F2F6C0EE257F6B8221E0DEA05291E`. Both match the handoff and remain unchanged. Canonical source provenance remains Storefront commit `b99bba216b2ff6cfb059aac7402f86cb0f368aff`, blob `3c91a469d9eaf28c1606caaa154792f6c73c280e`.

## Implemented coverage

| Boundary    | Implementation                                                                                                                                                                                                                                            |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DTOs        | Required snake_case staff/warehouse summaries and details, exact negotiated legacy DTO, lifecycle, quotations/snapshots, acknowledgements, attempts, condition exclusions, evidence, parcel notes, restricted banking, return access and order aggregates |
| Commands    | Strict writable fields, positive safe IDs/versions, unique line IDs, bounded text, condition evidence, exclusions and transfer records; optional detail-bound quantity/version validators. No monetary calculations                                       |
| S1/S2       | Explicit `partialReturnsService` migration boundary with `contract=partial_returns_v1`, actor-specific parsers, country/identity checks and field-only invalid-row diagnostics. Existing `returnRequestsService` calls remain unnegotiated                |
| S3          | Review/final quote union, normalized selection/version checks, cancellable per-form request freshness helper; no quote tokens in Query caches                                                                                                             |
| S4–S8       | Review, receipt, refund, reconciliation and all-excluded closure. Caller-supplied UUID idempotency keys; no automatic retries. HTTP 202 remains unresolved, never treated as settled                                                                      |
| S9/S10      | Narrow order parcel note append; protected bank read is imperative and uncached, checks session/scope again after awaiting                                                                                                                                |
| E1–E4       | Warehouse receipt upload, metadata, binary content and staged removal through existing authenticated transport. Browser multipart boundaries; JSON Blob failures retain feature error codes                                                               |
| P1/O1       | Additive verified return access in profile and in-memory auth; optional return summary/line aggregates survive existing order parsers/normalizers without altering paid totals                                                                            |
| Errors      | Codes, localized server-safe message/fallback, field paths plus stable order_line_id, authorized conflict summary, attempt references and Retry-After. Legacy decision_note handling unchanged                                                            |
| Permissions | Exact returns.manage / returns.receive / orders.refund, verified warehouse assignment, live server capability and known status. No Super Admin bypass. Legacy workflow_available:false still permits authorized pending approve/reject                    |

Unknown status text remains readable; actions require a recognized status. Unknown/malformed capability sets disable actions. Response objects strip fields outside their declared projection; bank details are never part of general DTOs. Required data is not fabricated. Commands reject unknown fields. The server remains authoritative for authorization, lifecycle, quantities, banking reveal/expiry, quotes, financial caps and payment outcomes.

## Cache and integration decisions

- Negotiated keys include country, contract representation, actor ID, non-secret session generation and authorization generation. Legacy keys remain compatible.
- Login/logout/storage restoration, verified permission changes and warehouse assignment changes synchronously cancel/reset/evict Return and Order caches. Other domains are preserved except existing Affiliate auth handling. No extra auth listeners or profile requests were added.
- Pending mutations retain their originating scope; stale-session/authorization completions cannot reconcile the current scope. Legacy return and order mutation writers also have authorization fences.
- Commands refetch canonical detail and narrowly invalidate return lists, expected lists and affected order aggregates. Parcel-note invalidation can target detail only. No optimistic refund settlement.
- Quotes use `createReturnQuoteRequest` per form. Future UI must cancel on edit/scope change/unmount, clear confirmation on any edit and only confirm a matching fresh quote with cap_passed=true. S4 still requires UI confirmation; no UI is implemented here.
- S10 callers must hold details only in ephemeral component memory, pass cancellation on scope change/unmount and discard on close. No bank Query hook/store exists. Server capability/protected reveal remains mandatory; merely calling the service grants no permission.
- E3 callers own any object URL they create and must revoke it. Services return authenticated Blobs, never public evidence URLs.

## Exact source paths

New files under `src/modules/return-requests/`:

- `api/partial-returns.service.ts`
- `schemas/partial-return.commands.ts`
- `schemas/partial-return.schema.ts`
- `schemas/partial-return.validation.ts`
- `types/partial-return.types.ts`
- `queries/partial-returns.keys.ts`
- `hooks/usePartialReturns.ts`
- `utils/partial-return-access.ts`
- `utils/return-quote-request.ts`
- `utils/return-quote-selection.ts`
- `__tests__/partial-returns-contract.fixture.json` (canonical examples, test-only; no runtime authority)
- `__tests__/partial-returns.schema.test.ts`
- `__tests__/partial-returns.service.test.ts`
- `__tests__/partial-returns.scope.test.ts`
- `__tests__/partial-returns.hooks.test.tsx`

Modified source/tests:

- `src/modules/return-requests/hooks/useReturnRequests.ts`
- `src/modules/return-requests/utils/return-request-errors.ts`
- `src/utils/create-http-client.ts`
- `src/utils/create-http-client.test.ts`
- `src/config/axios.helpers.ts`
- `src/config/axios.helpers.test.ts`
- `src/store/auth.ts`
- `src/modules/auth/components/AuthProfileSync.tsx`
- `src/modules/auth/service/profile.service.ts`
- `src/modules/auth/service/profile.service.test.ts`
- `src/modules/orders/schemas/order.schema.ts`
- `src/modules/orders/types/order.types.ts`
- `src/modules/orders/utils/order-normalizers.ts`
- `src/modules/orders/hooks/useOrders.ts`

Documentation: this checkpoint, `README.md` and `implementation-plan.md` in this directory.

## Verification

The workstation's version-manager `node` shim hung. Tests used the already installed Node 24.19.0 by prepending `C:\Users\geexar\AppData\Local\Author Software\nvm\installs\v24.19.0` to the command-local PATH; no installation or persistent environment change.

- Changed-source Prettier and ESLint, fixture formatting, README and checkpoint formatting: passed. The implementation plan retains its pre-existing table spacing to avoid unrelated formatting changes; its two edited paragraphs and diff whitespace were checked.
- `yarn typecheck`: passed.
- `yarn build` (`tsc -b && vite build`): passed; Vite reports chunks larger than 500 kB. No bundle refactor attempted.
- Initial focused Returns/transport run: 137 tests passed, including existing legacy UI/service regressions.
- Shared Auth/Orders/Country/interceptor run exposed an introduced global-epoch increment regression; fixed by using the dedicated Return authorization generation for scoped eviction. AuthStorageSync regression now passes.
- Combined run alongside the build: 410 passed, one 5-second timeout in unchanged `ContentLanguageFields.test.tsx`. Focused rerun of that test plus auth boundary, updated services and hooks: 15/15 passed (Country test 353 ms). No unrelated source/test timeout changes made.
- Final combined validation: **45 files, 412 tests passed**, using `yarn test src/modules/return-requests src/utils/create-http-client.test.ts src/store/auth.test.ts src/modules/auth src/modules/orders src/config/axios.helpers.test.ts src/config/axios.auth-boundary.test.ts src/modules/countries --maxWorkers=2`.
- `git diff --check`: passed.

These are isolated Vitest/RTL and Axios-adapter tests, not shared-server integration. Browser E2E, manual visual review and cross-application HTTP workflows were not executed.

## Remaining dependency and next task

Consumer Foundation is implemented. Shared Storefront simulator compatibility is the next checkpoint. No full US-051, US-075 or US-159 UI completion is claimed, and no new workflows are activated. After shared HTTP validation and separate UI authorization, implement the review workspace, then receipt/refund UI using these boundaries.

Nonblocking contract clarification: section 3.3 says OrderLineDisplay includes every order line in both projections, while its WarehouseReturn definition says submitted lines only. The consumer validates supplied historical lines without inventing absent ones or enforcing either cardinality, so implementation can proceed. Affected schema/test: `warehouseReturnSchema`, `partial-returns.schema.test.ts`. Smallest owner amendment: clarify that staff order_lines contains all historical lines and warehouse order_lines contains submitted lines, matching the more specific WarehouseReturn paragraph. Canonical contract was not edited.

## Manual QA for the integration checkpoint (not executed)

- Verify legacy list/detail and pending approve/reject still work in English/Arabic, RTL and keyboard flows.
- Read the same seeded record from both apps; check negotiated staff versus assigned warehouse projections and bracketed filters.
- Switch actor/country and revoke permissions/warehouse assignments during pending reads, quotes and commands; confirm no stale private data or stale confirmation survives.
- Verify receipt evidence upload/read/remove authorization, real multipart boundaries and private image downloads.
- Exercise synthetic refund success, definitive failure, unknown/202 reconciliation and same-key replay; confirm no automatic new refund attempt or optimistic settlement.
- Verify COD bank reveal stays ephemeral and fails after session/capability expiry; verify order aggregates refresh from the server.

Suggested commit (not created): `feat(return-requests): add partial returns consumer foundation`.
