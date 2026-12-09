# Dashboard Consumer Foundation checkpoint

Latest implementation: Phase 04 / US-051 staff review below is implemented on the existing Returns routes. Phase 02-E passed **12/12**; historical P1 blockers are resolved. The Phase 04 section distinguishes component, real HTTP and browser evidence.

Date: 2026-12-09. Foundation starting branch `dev`, HEAD `1fa6db681f2d161af56633ae779266b4b17b857a`, clean working tree. Foundation was subsequently committed at `6788383ceeadea68f835a5e17aaf51d9a8de96de`. No dependencies, routes, navigation, simulator, calculator or new workflow UI were added. The Phase 02-E checkpoint below supersedes the historical integration TODOs.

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

## Phase 02-E: actual shared HTTP checkpoint

Date: 2026-12-09. Dashboard started clean on `dev` at `6788383ceeadea68f835a5e17aaf51d9a8de96de`. Only two focused test files and this checkpoint changed; no Dashboard production defect was confirmed, no production fix or schema relaxation was made, and no commit was created.

**Verdict: service-layer integration largely passes; authenticated application integration and Phase 04 readiness remain blocked by Storefront P1.** The explicit integration suite has **10 passed, 2 failed (12 total)**. Failures remain ordinary failing assertions, not expected failures or skips. Independent service tests use actual login and transport but do not claim that the failing application profile bootstrap succeeded.

### Simulator and artifact provenance

- Sibling source: `D:\personal-projects\Rafal`, HEAD `a5afd347c9d55d8ec1a1c208cd03f6aa32e1b730`. Existing concurrent changes in `scripts/partial-returns/{domain,http,projections}.mjs` were included. At final inspection the sibling also had owner changes in its checkpoint and calculator/HTTP tests. No sibling files were edited by this task.
- Each case spawns its own `node scripts/storefront-mock.mjs` from that root with `NODE_ENV=development`, `RAFAL_MOCK_PORT=0`, and `RAFAL_MOCK_ORIGINS` matching the test browser origin. The startup-reported loopback port is the Axios base, without `/api`. Only owned child processes are stopped, including after failures.
- Runtime-source fingerprint: `ACE1432BB64E0F835742D94BEC5F300A6E02C34C23403A8A4FF8CD2BAA8EE2E3`. SHA-256 covers LF-normalized text of `scripts/storefront-mock.mjs`, then `scripts/partial-returns/{http,domain,projections,evidence,calculator}.mjs`, joined with LF in that order. Each case asserts unchanged source after shutdown; restart/rerun after owner changes.
- Requirements and contract hashes were rechecked in **both repositories**, matching the canonical hashes above. Neither artifact changed.
- All data and provider outcomes are synthetic. No real payment, banking operation or live backend was used. Reports omit credentials, bank details and attachment content.

### Executed real HTTP evidence

| Area               | Result                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RF-10517 lifecycle | Customer C1/C4/C5 creation, manager S1/S2/S3/S4, assigned warehouse Expected Returns S1/S2/S5, finance S3/S6, canonical detail and customer refetch passed using returned IDs, versions and quote tokens. R1/R2/R3 settled 162.00 / 378.00 / 135.00; VAT 21.13 / 49.31 / 17.61. O1 shows 675.00 refunded, original paid total 700.00 preserved, full item return and no shipping refund. No frontend calculator. |
| Authorization      | Exact manage/receive/refund permissions, assigned versus unassigned warehouse, wrong country, missing permission and no Super Admin bypass passed. Raw warehouse JSON absence checks cover restricted customer, bank and financial fields before parsing.                                                                                                                                                        |
| Transport          | Real Axios browser XHR, authenticated local login, country and locale headers, negotiated contract, bracketed status arrays, pagination, JSON commands and idempotency headers passed. Real FormData boundaries, binary evidence MIME/content length and JSON failures on binary requests passed. Expected errors do not emit global notifications. No adapter mocks.                                            |
| Concurrency        | Stale versions, invalid and stale quotes, same-key replay, changed-payload conflicts, duplicate receipt/refund prevention and authoritative refetch passed. No automatic financial retry or optimistic settlement.                                                                                                                                                                                               |
| Startup outcomes   | Separate `RAFAL_RETURN_PAYMENT_OUTCOME=failed`, `unknown`, and `processing` processes passed. Failure stays Received and requires an explicit new quote/retry. HTTP 202 stays unresolved, blocks another refund, and S7 reconciliation settles authoritative state.                                                                                                                                              |
| Other commands     | S8 all-excluded zero-quote closure passed with no refund/attempt. S9 parcel note passed.                                                                                                                                                                                                                                                                                                                         |
| Evidence           | E1/E2/E3/E4 upload/metadata/download/removal, staged ownership denial, attached authorized read, attached deletion rejection, four-file limit, invalid image rejection and client size limit passed.                                                                                                                                                                                                             |
| Legacy             | Existing unnegotiated list/detail, negotiated legacy union, separate authorized pending approve and reject, new commands rejected on legacy, and legacy commands rejected on new partial records passed.                                                                                                                                                                                                         |
| COD                | Startup-only synthetic COD fixture reached Received. Raw general detail excludes full banking fields, finance capability is present, and S6 before protected reveal is denied. P1 then blocks verified client scope: successful S10, post-reveal S6 and real-response cache assertions were **not reached**.                                                                                                     |

Warehouse interpretation follows the user's RC.2 clarification: staff `order_lines` contains all historical lines; warehouse contains submitted lines only. Both were asserted against the wire-backed parsers. No display facts were fabricated and no canonical text changed.

### Storefront-owned blocker and observations

`GET /dashboard/auth/profile` returns `data.assigned_countries[0]` containing only `code`, `name`, and `currency` for returns actors. Source: `D:\personal-projects\Rafal\scripts\partial-returns\http.mjs`, `profile()` around lines 46–50. Actual `profileRequest()` rejects six missing existing country fields:

`currency_decimals`, `dial_code`, `status`, `is_main`, `vat_rate`, `languages`.

Both failing cases report Zod `invalid_type` at `data.assigned_countries.0.<field>`. P1 is additive and must preserve the existing country profile contract. Ownership is Storefront; the Dashboard correctly fails closed. The smallest owner fix is to return the existing complete synthetic country row for these profiles. Do not fabricate verified country access in the integration harness. Rerun the full opt-in suite after that fix, particularly COD and canonical cache invalidation.

Nonblocking observed responses: removed evidence retains a tombstone and returns 410; a fresh duplicate refund on a settled return returns 409 `REFUND_RECONCILIATION_REQUIRED` and creates no new attempt. Tests preserve the financial invariant without requiring an undocumented exact duplicate-transition code.

### Validation and remaining work

- Opt-in command: `$env:RAFAL_SHARED_HTTP='1'; yarn test src/modules/return-requests/__tests__/partial-returns.shared-http.test.ts --maxWorkers=1`. Result: **10 passed, 2 failed**, both due to the P1 blocker. Optional `RAFAL_STOREFRONT_ROOT` overrides the sibling path. Without opt-in, the 12 integration tests skip and launch no processes.
- Changed-file Prettier and ESLint passed. `yarn typecheck` passed after correcting test-only typing; no production code changed. Production build was not rerun in Phase 02-E because this change contains only tests/documentation; the foundation build result above is historical.
- Client-state regressions: **45 files / 412 tests passed**, with the 12 opt-in HTTP tests skipped, using the combined foundation command in the historical Verification section above. Existing scope/hook/auth tests cover actor/country changes, stale responses, permission changes, cache eviction and scoped invalidation using isolated infrastructure. The real verified-profile/cache path remains blocked by P1.
- Browser E2E, visual/RTL/keyboard QA and real browser cross-application navigation were not executed. Protected bank/session expiry was not executed: startup has no clock override, and the verified profile dependency fails before reveal. Successful S10 and post-reveal COD settlement remain unverified.
- **Phase 04 is not ready.** Resolve P1, rerun the blocked real HTTP scenarios, then separately authorize UI implementation. No UI, routes, dependencies, contract amendments or Storefront modifications were made. Stop at Phase 02-E; no full feature completion is claimed.

Suggested commit (not created): `test(return-requests): validate shared simulator HTTP integration`.

## Phase 02-E: final shared HTTP acceptance

Date: 2026-12-09. Dashboard started clean at `cee26fa3062fc478cba9dc1ce0fd53607f84ce6b`. **12 passed, 0 failed, 0 skipped** against the actual sibling simulator, including both previously blocked scenarios and all ten previously passing cases. No Dashboard production defect or new simulator defect was found.

### Tested identity and integrity

- Storefront: `D:\personal-projects\Rafal`, final clean HEAD `638e0f9c829622fae8a420e575bac36f7adf591e`. During initial inspection the P1 owner fix was staged on `4fac71056f1a0753f266a522fbdc6bcb8de33ff0`; the owner committed it during verification. Runtime content remained stable. No Storefront files were modified by this task.
- Runtime fingerprint using the same six-file LF-normalized algorithm above: `3ED4CC519ECAF8F9117235EBE5CA6D60B34B325BC8AA8E07D83DFD2F5882E1D7`, checked before and after execution; per-case source stability assertions passed.
- Both repositories still match requirements SHA-256 `92F39314E44314EFCEDA8565D78B0D0D4A254C566205A422B1EB39217E8BB664` and RC.2 contract SHA-256 `8C3C1F1369F398EE9D69C4E59ED04B27CF1F2F6C0EE257F6B8221E0DEA05291E`. No canonical artifact changed.
- Reused the existing orchestration and installed Node 24.19.0 PATH workaround. Each case launched a fresh dedicated ephemeral-port process; all owned processes were stopped. No live backend, real provider or banking operation was used.

### P1 and COD acceptance evidence

The Storefront profile now uses the complete existing country representation and adds return access through `returnAccess()`. Actual `profileRequest()` and the unchanged strict country schema pass. Verified state matches returned permissions, assigned countries and return access; the assigned warehouse is preserved. SA scope is current and unauthorized AE scope is not. No country fields were made optional and no verified claims were fabricated.

The synthetic COD scenario verifies finance capability, denial of S6 before protected reveal, authorized S10, ephemeral reveal validity, and absence of full banking fields in general raw responses. After reveal, S6 succeeds; the existing invalidation function marks both Return and Order detail caches stale. Canonical service-backed Query refetches show a Refunded return and matching order aggregate of **162.00 SAR**. Raw IBAN is absent from Query caches both before and after settlement. A further reveal after settlement is rejected. Logs and this checkpoint contain no banking values, credentials or attachment content.

Only narrow assertions were added to the existing P1/COD cases to explicitly prove verified state, cache scope/invalidation and COD order reconciliation required by final acceptance. Test count remains 12; no harness or expected-result relaxation was introduced. Exact permissions, assignment checks, no Super Admin bypass, shared online lifecycle, evidence, concurrency, payment outcomes and legacy scenarios remain green.

### Final checks and readiness

- Original existing opt-in suite: **12/12 passed**. Full suite with the additional acceptance assertions: **12/12 passed**, using `$env:RAFAL_SHARED_HTTP='1'; yarn test src/modules/return-requests/__tests__/partial-returns.shared-http.test.ts --maxWorkers=1`.
- Changed-file formatting, test ESLint, `yarn typecheck` and `git diff --check` passed.
- The earlier **412 isolated client-state regressions** remain prior evidence, distinct from these actual HTTP runs. No production Dashboard source changed, so the isolated suite and production build were not rerun for this acceptance task.
- **No known shared HTTP blocker remains. Phase 04's local integration prerequisite is satisfied**, with UI implementation requiring a separate task. No Phase 04 UI or route activation was started; no commit, push or merge was performed.
- Browser/manual QA remains pending: manager-to-warehouse-to-finance navigation, actor/country switching during pending work, English/Arabic/RTL, keyboard/mobile behavior, and bank reveal cleanup in real UI memory. Session/reveal expiry over elapsed time was not exercised. This is service-level HTTP acceptance, not browser or production acceptance.
- Production limitations remain: the simulator has process-lifetime idempotency and synthetic payment/auth/banking behavior, not durable transactions/storage, production provider reconciliation, real guest verification, bank encryption/retention or malware-safe image decoding. Finance/Security/PO/backend production acceptance remains outstanding; no full feature completion is claimed.

Changed files: the existing `partial-returns.shared-http.test.ts` and this checkpoint only. Suggested commit (not created): `test(return-requests): accept final shared HTTP integration`.

## Phase 04 / US-051: staff review implementation

Date: 2026-12-09. Started with a clean Dashboard working tree at `2b07f125d127192c7d34dcdbb0a33d2fac7fb872`. This phase activates staff item review only. Warehouse Expected Returns, receipt, refund execution and S10 bank reveal UI were not implemented. No dependencies were installed and no commits, pushes or merges were made.

### Routes, source and component architecture

Existing `/dashboard/return-requests` and `/dashboard/return-requests/:id` routes now load `pages/NegotiatedReturnsPage.tsx` and `pages/NegotiatedReturnDetailPage.tsx` under the existing Dashboard shell/navigation. No new navigation destination was added.

Feature files below are relative to `src/modules/return-requests/`:

- `components/NegotiatedReturnsList.tsx`: discriminated legacy/staff/warehouse table and mobile cards; no invented line data for legacy or restricted projections.
- `pages/NegotiatedReturnsPage.tsx`: S1, existing FiltersWrapper/QueryProvider draft/apply/reset sheet, URL filters and server page metadata. Defaults to created_at ascending. Invalid URLs disable requests; invalid rows produce an incomplete-list warning. No client pagination or unsupported warehouse search.
- `pages/NegotiatedReturnDetailPage.tsx`: scoped S2, permission boundary and legacy/new dispatch. Scope keys remount private workspace state on country, session or authorization changes.
- `components/PartialReturnWorkspace.tsx`: original order-line facts, customer reason/notes, evidence, recorded decisions, instructions, submission/review estimates, lifecycle/audit and paginated related returns. Full-order link reuses the existing route.
- `components/ReturnReviewForm.tsx`, `utils/return-review-form.ts`: React Hook Form through FormWrapper, stable order-line keys, quantity validation, canonical nulls, reason selection/custom text, editable fault, instruction templates and limits. Mixed-fault instructions require staff text. Debounced quotes use the existing per-form request freshness helper; confirmation requires a new authoritative quote and immutable command identity. Every edit/scope/version change clears confirmation. No financial arithmetic is performed by the UI.
- `components/ReturnQuoteSummary.tsx`: server line estimates, amount, VAT, currency, fee eligibility and provisional wording; submission estimate is explicitly distinguished from the review estimate.
- `components/ReturnEvidenceGallery.tsx`: E2/E3 through authenticated services, on-demand dialog preview, HEIC/download fallback, safe missing/denied state, aborts and object URL revocation. No guessed evidence URL or persistent Blob cache.
- Existing `ReturnRequestWorkspace`, `ReturnRequestDecisionPanel`, `ReturnRequestDecisionActions` and `hooks/useReturnRequests.ts`: negotiated legacy adapter preserves the original reason-only UI/commands with exact permissions, capabilities and negotiated cache reconciliation. Existing unnegotiated components/services remain regression-covered.
- `hooks/usePartialReturns.ts`: adds an enable guard for invalid filter drafts/URLs. Existing services, runtime DTOs, query keys, command validation and permission helpers are reused unchanged.
- `locale/{en,ar}.json`, `utils/return-request-presentation.ts`: localized form/filter/evidence/audit copy and partial-return statuses; RTL supported. No shared design primitive was replaced.
- `__tests__/return-review.test.tsx`: focused component/form/state regressions. The existing shared HTTP harness remains the simulator orchestration authority.

### API and authorization coverage

S1 negotiated list/related returns; S2 canonical detail; S3 stage=review; S4 final review; E2 metadata/E3 protected content; P1 verified claims and country access from the existing auth foundation. Legacy approve/reject retain their original endpoints. Review requires exact `returns.manage`, Requested status and `can_review`; no Super Admin bypass. Finance viewers are read-only. Warehouse projections never render customer/financial staff fields or review controls.

S4 sends the frozen order/return versions and one UUID per confirmed decision; duplicate submission is synchronously locked and retries are disabled. Mutation success/error reconciles through existing narrow Return/Order invalidation. A changed resource freezes the retained draft until an explicit reload/start-over. Cancellation and another review show distinct messages. Unknown outcomes require authoritative reload before another draft. Server field errors are attached by stable line identity. Late quote/session responses cannot populate current confirmation. No optimistic status or monetary settlement occurs.

### US-051 acceptance matrix

| Criterion                       | Implementation and evidence                                                                                                                                                                                              |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AC-01 partial X3/Y2 approval    | Stable line IDs, X3/Y1 decision and customer-visible rejection reason; focused UI payload test plus actual HTTP R2 lifecycle and Chromium partial approval.                                                              |
| AC-02 complete rejection        | Zero quantities send null fault/instructions; focused test and fresh Chromium fixture reaches Rejected. Reservation release remains server-owned and covered by the accepted simulator contract.                         |
| AC-03 required rejection reason | Quantity-reduced lines require a preset or nonblank custom reason, maximum 250 characters. Rendered validation/payload tests; hidden stale reason rules do not block a return to full approval.                          |
| AC-04 required instructions     | Positive approval requires nonblank instructions, maximum 500 characters; full rejection sends null. Rendered validation and real decisions verify both branches.                                                        |
| AC-05 default fault/template    | no_longer_needed defaults false with customer-shipping instructions; canonical fault reasons default true. Staff can change fault without rewriting customer reason. Mixed-fault requests require explicit instructions. |
| AC-06 authoritative estimate    | Debounced S3 and confirmation quote display server values only; X3/Y1 test displays Y1=135.00 SAR. Out-of-order responses are discarded. Actual Chromium partial X1 displays 81.00 SAR.                                  |
| AC-07 cancellation race         | Stale/invalid transition reconciles S2; cancelled detail blocks draft and displays cancellation feedback. Focused conflict and stale-version tests plus existing actual HTTP concurrency scenarios.                      |
| AS-01 concurrent reviewers      | Version-bound draft/confirmation, no duplicate submission, canonical refetch and explicit fresh-review restart.                                                                                                          |
| AS-02 fault override            | Editable fault separate from immutable customer reason; focused payload/default test.                                                                                                                                    |

### Simulator and browser evidence

Sibling confirmed at `D:\personal-projects\Rafal`, HEAD `638e0f9c829622fae8a420e575bac36f7adf591e` with concurrent owner Phase 03 changes. Tested runtime fingerprint (same six-file LF algorithm above): `2CF2A216741E618A254D269ED7B458385C8334F02984F505E07381BCE878C347`. Both repositories' canonical requirements and RC.2 hashes were reverified and still match the accepted hashes. Storefront files were not modified.

The first HTTP rerun had 11 passed / 1 failed at customer COD fixture creation (`422 INVALID_IBAN`). The owner had changed the documented synthetic fixture in its checkpoint/tests to a checksum-valid value. Dashboard's two test-only fixture references were synchronized; no schema or expectation was weakened. Full rerun: **12 passed, zero failed/skipped**, with per-case source stability checks. No banking values are included here.

Real Chromium used the already installed sibling Playwright package and existing Chromium binary; no dependency install. Temporary local orchestration is `phase04.local/browser.mjs` (ignored), using fresh owned simulator/Vite processes, synthetic manager login through the login screen, verified P1, customer setup through HTTP and UI staff commands. External network requests were blocked. All three terminal decisions used separate fresh fixtures/processes: full Approved, Partially approved and all Rejected. Each run also executed negotiated legacy approval, refreshed the authoritative detail, verified the customer-visible terminal state, dismissed/reopened the confirmation with Escape and rendered Arabic RTL. English rendering was selected through the app's existing i18n instance because the current shell does not expose its language toggle. This does not claim a language-selector UI test.

Local screenshots: `phase04.local/{full,partial,reject}-{list,confirmation,result,arabic}.png`. They contain synthetic data only. Component evidence tests cover protected reads, missing access and HEIC fallback; browser terminal fixtures intentionally contained no evidence, so real browser evidence-image interaction remains manual QA.

Final fresh partial-review browser rerun also passed keyboard focus restoration after Escape and the 390×844 RTL viewport overflow assertion; screenshot: `phase04.local/partial-mobile.png`. The final run and its owned child processes exited successfully. An intermediate screenshot-only rerun timed out waiting for a navigation-close button when the drawer was already closed; conditional dismissal fixed the local verification script without product changes.

Visual inspection of that mobile capture still shows the existing shell navigation over the upper workspace after resizing. The document overflow assertion is not a complete mobile visual acceptance: cold-load mobile navigation/drawer behavior remains manual QA. No shared shell changes were made in this phase.

### Validation, limitations and manual handoff

Automated verification:

- New focused review suite: **19 tests passed**, covering mixed pages and applied URL filters, quantity/reason/instruction validation, canonical zero-approval nulls, X3/Y1=135.00 SAR, duplicate submission, confirmation edits, out-of-order estimates, cancellation reconciliation, read-only access, exact permissions, country/session boundaries, legacy dispatch and evidence URL cleanup/denial.
- Combined Returns/Auth/Orders/Countries/transport/store/routes run: **439 passed / 6 failed / 12 opt-in skipped**. The six failures were loading/time limits across five existing files while the build was also running. Serial reruns with unchanged timeout settings passed: **102/102** (new review, legacy index/detail, Orders detail/details-page), then **25/25** (Orders index and nullable detail). All failing cases cleared; no unrelated source changes were made. The new hidden-reason regression adds one case beyond the initial combined total. These results are isolated component/client-state tests, not browser evidence.
- Actual shared HTTP suite: **12/12 passed**, as documented above. Browser results are reported separately above.
- Changed-source Prettier/ESLint and `yarn typecheck` passed. Final post-review `yarn build` (TypeScript build plus Vite) passed with the existing >500 kB chunk warning. `git diff --check` passed. The implementation-plan/README edits preserve historical table spacing rather than reformat unrelated documentation.

Manual QA: start the documented local simulator, point `VITE_API_BASE_URL` to its loopback base, sign in with the documented synthetic manager, and open the existing Returns route for SA. Create fresh customer fixtures through C4/C5 for each terminal decision. Check all-approved, reduced approval with a reason, all-rejected, fault override, explicit instructions, current quote/confirmation, reload and recorded history. Open a legacy record and exercise the original reason-only dialog. Repeat with finance read-only and unassigned/unauthorized actors; switch country/session while a draft/quote is pending. Check real evidence previews/downloads and assistive-technology behavior in both languages.

No known production backend readiness is implied: durable idempotency/transactions, production authorization, provider/banking handling, evidence storage/scanning/retention, notifications and Odoo integration remain backend/owner acceptance work. This is not full Partial Returns completion. Next task is Phase 05 / US-075 **only when authorized**; stop here after Phase 04 validation.

Suggested commit (not created): `feat(return-requests): add staff item review workspace`.
