# Dashboard Consumer Foundation checkpoint

Latest implementation: Phase 06 / US-159 refund management below extends the completed Phase 04 staff review and Phase 05 warehouse receipt. Phase 02-E passed **12/12** again during Phase 06; historical P1 blockers are resolved. Each phase distinguishes component, real HTTP and browser evidence.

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

## Phase 05 / US-075 — warehouse receipt

Date: 2026-12-09. Started clean at Dashboard `66827f607dbf8132cecc5abab00bfc8c0439be94`. Phase 05 implementation is complete for local simulation; production integrations and the unrelated regression failures below remain separate acceptance work. No dependencies, Storefront source, canonical artifacts, refund UI or bank-reveal UI were changed. No commit, push or merge was performed.

### Routes and source

- New `/dashboard/warehouses/:id/expected-returns`: `routes/routes.ts`, `routes/privateRoutes/index.tsx`, `modules/return-requests/pages/ExpectedReturnsPage.tsx`. Contextual entry in `modules/warehouses/components/WarehouseActions.tsx`; assigned warehouse links also appear on the existing Returns page.
- `pages/NegotiatedReturnsPage.tsx` and `components/NegotiatedReturnsList.tsx`: reuse the existing list, FiltersWrapper/QueryProvider and responsive table/cards. Expected mode uses S1 `view=expected`, route warehouse ID verified against P1 assignments, server `q`, supported filters and page metadata. The search draft applies to the URL and resets page. Warehouse columns are reference, order, approved units, warehouse, status, approval date and waiting days; customer identity/contact/finance columns are absent. Invalid URL filters do not execute requests.
- Existing `/dashboard/return-requests/:id` stays canonical. `components/PartialReturnWorkspace.tsx` extends the restricted warehouse projection with submitted historical lines, approved counts, authorized customer evidence, instructions, recorded receipt/condition evidence and parcel notes. No broad order request or customer identity enrichment is added.
- New `components/ReturnReceiptForm.tsx` and `utils/return-receipt-form.ts`: React Hook Form through FormWrapper; stable line IDs; approved-line bounds; sellable/damaged/nonmatching and derived missing quantities. Zero total physical receipt is blocked. Final confirmation includes counts, notes and evidence, freezes current versions and one command UUID, and uses the existing S5 mutation with a synchronous lock and no automatic retry. Server conflicts reconcile the canonical detail/order/lists; stale drafts require explicit restart. Unknown outcome locks the form until authoritative reload. No optimistic stock or financial changes.
- New `hooks/useReceiptUploads.ts`: existing E1/E4 service transport, one binary per request, JPEG/PNG/HEIC, 1–5,000,000 bytes, four photos per line across conditions. Each attachment is bound to return, line and condition. Notes/photos are required for positive damaged/nonmatching counts. Pending/failed uploads and failed removals block confirmation. Explicit upload retry reuses the same file/metadata/key; deletion retry reuses its key. `ReturnEvidenceGallery` supplies protected E2/E3 preview/download, HEIC fallback and object URL cleanup. Unknown upload IDs can only be discarded locally; unacknowledged staged bytes remain server-owned and quota/retention-bound.
- New `components/ReturnParcelNotes.tsx`, additions to `hooks/usePartialReturns.ts` and `utils/partial-return-access.ts`: existing S9 append-only command and S2 notes, maximum 500 nonblank characters, unapproved/late-parcel kinds (late only on Cancelled). Same-command explicit replay handles ambiguous note outcomes. Notes do not receive/reopen returns, change reservations, move stock or refund. Note reconciliation invalidates only canonical detail/order.
- `locale/{en,ar}.json`: localized receipt, condition, evidence, errors, parcel notes and Expected Returns copy. Existing design primitives, language resources and RTL are retained.
- `__tests__/return-receipt.test.tsx` and existing `__tests__/test-utils.tsx`: 24 focused tests and one route registration in the test renderer.

All feature paths above are relative to `src/modules/return-requests/` unless explicitly prefixed otherwise.

### Authorization and scope

Expected reads require exact `returns.receive` and explicit P1 warehouse assignment. Receipt additionally requires the current `can_receive`, original warehouse, positive approval and Approved/Partially approved state. URL warehouse, country, selected role and Super Admin names grant nothing. Manager/finance readers cannot receive without the exact grant and assignment. S9 follows its distinct accepted manager-or-assigned-receiver rule; finance alone cannot append notes. Existing scope-keyed detail remounts clear form/file/confirmation state; upload controllers and gallery object URLs are cleaned at unmount. Late upload completions are discarded across actor/session/authorization/country changes. Server rechecks every command and evidence operation.

### US-075 acceptance matrix

| Criterion                         | Implementation and executed evidence                                                                                                                                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01: X3/Y1 receipt and Received | Approved-line payload validation, explicit S5 confirmation and canonical reconciliation; existing actual HTTP R2 lifecycle passes. Fresh Chromium mixed receipt becomes Received and refresh retains counts.                          |
| AC-02: shortage                   | Missing = approval minus physical count, never submitted as authority. Component test receives 2/3; Chromium X receives 1 sellable + 1 damaged from 3 approved and reads missing=1 from S2. No client refund calculation.             |
| AC-03: damaged stock separation   | Damaged quantity, required condition photo/note and exact S5 payload tested through components and real browser. Synthetic Odoo destination separation remains owned by the unchanged simulator; Dashboard issues no Odoo calls.      |
| AC-04: nonmatching                | Independent nonmatching quantity/evidence; real Chromium receives Y1 as nonmatching. Server persists the classification; the accepted simulator excludes it from Odoo and final refundable units. No Dashboard override or refund UI. |
| AC-05: over approval              | Whole nonnegative integer and combined sum checks in RHF plus existing receiptInputFor. 2 sellable + 2 damaged against 3 approved is blocked; rejected/unapproved lines never enter S5.                                               |
| AS-01: unapproved parcel          | S9 note and staff read projection, tested in components and Chromium; no quantity inflation or stock/refund action.                                                                                                                   |
| AS-02: late cancelled parcel      | Cancelled state blocks receipt; S9 late-parcel form/payload tested. No reopen.                                                                                                                                                        |

### Phase 04 follow-up

The previous mobile screenshot showed a closed, inert/aria-hidden sidebar still visually overlapping content. `src/modules/dashboard/layout/DashboardSidebar.tsx` now explicitly removes the closed mobile sidebar from layout; desktop remains unchanged. `DashboardShell.tsx` clears mobile-open state when entering desktop, makes the background inert while open, contains keyboard focus, and restores focus/scroll on dismissal. Existing navigation is reused without shell redesign. `DashboardShell.test.tsx` has 13 passing tests including the new viewport-transition/focus test.

Real Chromium verified desktop-to-mobile resize, cold reload at 390×844 in Arabic, hidden closed drawer, open/close, Tab/Shift+Tab containment, Escape focus restoration, backdrop dismissal and no document horizontal overflow. The final mobile screenshot was visually inspected and shows unobscured content. Evidence preview/download now has actual browser coverage; an open protected preview disappears when the application's real logout action runs. Live country change with an open HEIC preview is covered by a component test asserting object URL revocation, not claimed as a browser country-selector test. Manager full approval, authoritative refresh and legacy approval were rerun in Chromium and passed; the existing 19 review regressions also pass.

### Simulator identity and actual verification

Tested sibling: `D:/personal-projects/Rafal`, HEAD `b6f4ad42671208e0a7c9f8a95bc03a2fdb7f7f24`, with concurrent owner frontend changes. Six-runtime-file LF-normalized fingerprint: `2CF2A216741E618A254D269ED7B458385C8334F02984F505E07381BCE878C347`. Dedicated HTTP cases verify source stability; no sibling files were edited. Both repositories still match requirements SHA-256 `92F39314E44314EFCEDA8565D78B0D0D4A254C566205A422B1EB39217E8BB664` and contract LF-normalized SHA-256 `8C3C1F1369F398EE9D69C4E59ED04B27CF1F2F6C0EE257F6B8221E0DEA05291E`. Raw contract bytes also match each other (CRLF produces raw hash `AFDA7757FCE7E736EC16BB1C0D56B199372E0722252F6F69181A2D6AF7174853`).

- Isolated Returns/shell/warehouses/routes run: **248 passed, 3 failed, 12 opt-in skipped**. The three failures are the existing warehouse Create city-validation, Edit city-conflict toast and Delete stock-conflict toast tests. Standalone rerun and a baseline check using the committed `WarehouseActions.tsx` both reproduce **8 passed / 3 failed**. The working implementation was restored byte-for-byte after that baseline check. No warehouse form, mutation or expectation was changed to hide these failures; logs are local-only `phase04.local/warehouse-{regression,baseline}.log`.
- Final receipt-focused suite: **24/24 passed**, including applied search, warehouse-only columns, quantity/evidence bounds, pending/failed upload, same-key retry/removal, failed-deletion lock, shortages, duplicate submission, cache reconciliation, cancellation/received/stale/unknown outcomes, assignment/role/capability guards, session/country cleanup and S9 replay. Shell-focused verification: **13/13 passed**. These are component/client-state tests, distinct from HTTP and browser evidence.
- Existing opt-in actual HTTP suite: **12/12 passed, zero failed/skipped**, using fresh dedicated simulator processes and unchanged harness. Includes role/profile/assignment boundaries, R1/R2/R3, receipt/version/idempotency, protected evidence, legacy flows and COD protections. No new integration harness or skipped failure was introduced.
- Real Chromium: fresh customer C1/C4/E1/C5 and manager S2/S4 HTTP fixture setup; warehouse logs in through the real UI/P1. Expected list, sellable/damaged/nonmatching/shortage, required evidence, failed-upload retry, staged deletion, image preview/download, confirmation, Received refresh, S9, wrong/unassigned warehouse denial, Arabic/mobile and logout-during-preview all passed. An initial fixture attempt correctly rejected a personalized item's ineligible reason; fixture setup was corrected to engraving_error with real customer E1 evidence, without changing product expectations.
- Changed-source formatting and ESLint passed. Final `yarn build` passed (TypeScript `tsc -b` and Vite, exit 0), with the existing >500 kB chunk warning. An earlier standalone typecheck found only new test-table/optional-argument typings; these were corrected before the successful final build. `git diff --check` passed. No dependencies were installed. Tests/browser/build were run serially to avoid the previous contention failures.

Browser uses the previously installed sibling Playwright and Chromium. Device-specific temporary orchestration is `phase04.local/warehouse-browser.mjs`; screenshots are `phase04.local/phase05/{expected,evidence,confirmation,received,mobile-rtl}.png`. Manager screenshots remain `phase04.local/full-*.png`. These ignored artifacts contain synthetic data only and are excluded from the product diff. Each launcher closes its browser and owned simulator/Vite children. No production APIs were used.

### Remaining QA, production dependencies and next phase

Manual: start the documented simulator, point the Dashboard at its loopback API, create/approve a fresh return with customer/manager HTTP, then sign in as the documented assigned warehouse actor. Open warehouse 1 Expected Returns; test normalized-mobile search, status/date filters and pagination. Record mixed conditions, shortages, condition notes/photos; inspect the final summary and authoritative Received detail. Exercise unapproved notes and a separately cancelled fixture's late-parcel note. Repeat with unassigned and finance actors. Check physical touch/tablets, real HEIC files, screen readers, slow/expired sessions, country switching through UI controls and broader multi-tab reviewer/receiver races. These remaining checks are not represented as completed browser QA.

Production Laravel authorization/warehouse-assignment authority, durable version/idempotency transactions, evidence storage/scanning/retention, Odoo sellable/damaged destinations and nonmatching exclusion, manager/customer notification delivery remain backend/owner responsibilities. The Dashboard sends only accepted quantities/condition attachments and consumes canonical results. Simulation does not certify production side effects, and the full Partial Returns feature is not complete.

Phase 06 / US-159 can start from the canonical Received projection **only when separately authorized**. The local Phase 05 workflow has no known feature blocker; the three reproducible unrelated warehouse-management regression failures remain reported. Stop after Phase 05; no refund execution or S10 UI was begun.

Suggested commit (not created): `feat(return-requests): add warehouse receipt workflow`.

Final diff: 23 files (17 modified, six new), limited to Returns, warehouse contextual navigation, route registration, the targeted shell correction/tests and these three feature documents. Device-specific scripts/screenshots are ignored. The canonical requirements/contract and Storefront files are absent from the Dashboard diff.

## Phase 06 — US-159 refund management

Date: 2026-12-09 (Africa/Cairo). Starting Dashboard `dev` revision: `9b1a65e1e56f66032451fa766684bb6bdab3a312`, clean working tree. Local implementation is complete; this does not certify production readiness. No Storefront, canonical, dependency, payment-provider or banking changes were made. No commit, push or merge was performed; Phase 08/09 were not started.

### Runtime and canonical identity

Tested sibling: `D:/personal-projects/Rafal`, revision `780f94c855af9df5ea082f3453d79740a001bf56`. Six-file LF-normalized runtime fingerprint: `2CF2A216741E618A254D269ED7B458385C8334F02984F505E07381BCE878C347` (existing shared-http helper algorithm: `storefront-mock.mjs`, `partial-returns/http.mjs`, `domain.mjs`, `projections.mjs`, `evidence.mjs`, `calculator.mjs`). Dedicated fresh processes used startup-only outcome settings, synthetic actors and actual HTTP state; no second simulator or calculator was created.

Both repositories retain requirements SHA-256 `92F39314E44314EFCEDA8565D78B0D0D4A254C566205A422B1EB39217E8BB664` and RC.2 contract SHA-256 `8C3C1F1369F398EE9D69C4E59ED04B27CF1F2F6C0EE257F6B8221E0DEA05291E` (LF-normalized). No source/contract drift was required.

### Source and command lifecycle

New Returns files: `components/ReturnRefundWorkspace.tsx`, `RefundFields.tsx`, `RefundQuoteSummary.tsx` (also exports `RefundHistory`), `ProtectedBankReveal.tsx`, `utils/return-refund-form.ts`, and `__tests__/return-refund.test.tsx`. Updated `components/PartialReturnWorkspace.tsx`, `hooks/usePartialReturns.ts`, `schemas/partial-return.validation.ts`, `locale/en.json`, and `locale/ar.json`. New `src/modules/orders/components/OrderReturnsSection.tsx` is mounted by `OrderDetailsLayout.tsx`; it reads existing normalized O1 aggregates without extra requests or changing original order money. These three feature documents complete the handoff.

The existing return-detail route retains immutable historical product, review, receipt and evidence facts. RHF/FormWrapper manages condition-bound exclusions and COD transfer confirmation. Existing validators enforce whole quantities, per-condition bounds, mandatory nonmatching exclusions, required reasons and duplicate-bucket rejection. Only simple quantity summaries are derived; every monetary value comes from S3 or canonical settlement/O1 projections.

S3 final quotes are debounced, cancelled on edits/scope changes, protected against late responses and checked against current versions. Prepare requests a fresh quote, checks cap/zero/all-excluded conditions and exact finance capability, then freezes the selection, versions, token and UUID. S6 online payloads have `transfer_record: null`. COD requires current S10 authorization, a reference, a nonfuture date and explicit synthetic-transfer confirmation. Confirmation shows only safe/masked details. A synchronous guard prevents double dispatch and hooks disable automatic retries.

Definitive failures refresh canonical state; a new draft uses current versions, a fresh quote and a new key. An ambiguous response freezes editing and retains the original command/key for explicit replay, with current authorization checked again. HTTP 202 is unresolved, never successful settlement. Processing/unknown attempts expose S7 using only the trusted attempt ID and current versions; there is no outcome selector. S8 is available only when every physically received unit is excluded and the authoritative amount is zero. Zero-value eligible units and cap failures remain blocked without a financial attempt. Scoped invalidation reconciles return detail/list/expected queues and order detail/list; no page reload is used by production mutations.

S10 remains an uncached imperative service. Raw holder/IBAN values live only inside the protected dialog, bound to actor/session/authorization/country/return/version/method identity. They clear on dismissal, expiry, authorization loss, scope change, unmount and settlement, with late responses discarded. Identity mismatch suppresses rendering immediately. Only an expiry timestamp reaches the parent; the server still checks its reveal authorization. Protected data never enters normal confirmation, form state, Query/Mutation caches, global stores, storage, URLs, logs or screenshots. Dialog dismissal restores keyboard focus. Settled history shows masked method, safe attempt states and permitted transfer reference/date.

### US-159 acceptance matrix

| Criterion | Dashboard implementation and actual evidence |
| --- | --- |
| AC-01: R1 162.00 to original payment | Actual finance Chromium + S6 HTTP settlement: X2, 162.00 SAR, one successful attempt, canonical Refunded and refreshed O1. Component test verifies null transfer and duplicate-submit guard. |
| AC-02: R2 378.00, no shipping | Existing real HTTP R1/R2/R3 scenario remains green. UI renders final server line amounts, VAT and fees without calculating them. Provisional R2 VAT remains 49.31; P-16 is unresolved. |
| AC-03: eligible full-fault shipping | Final quote and history render server-approved shipping/gift wrapping. Focused renderer test consumes 175.00 total including 25.00 shipping. The exact one-necklace full-fault browser fixture was not separately exercised; eligibility calculation remains server-owned. |
| AC-04: exclude COD fee | RC.2 fee projection accepts shipping/gift wrapping only; Dashboard adds no COD fee. Actual synthetic COD reveal/record/settlement passed. The full-fault COD fee worked example remains broader cross-application QA. |
| AC-05: used-unit exclusion | Actual Chromium excludes one received sellable unit; S3/S6 and canonical history preserve it. Condition limits, mandatory nonmatching and reason requirements have focused coverage. Customer-facing presentation remains Storefront-owned. |
| AC-06: definitive failure/retry | Actual startup `failed` flow stays Received then succeeds on a fresh authorized attempt; focused coverage verifies new versions/key. Unknown/processing use trusted S7 and never duplicate S6. Production alert delivery remains backend-owned. |
| AC-07: financial cap | Authoritative `cap_passed=false` and FINANCIAL_CAP_EXCEEDED block without clamping or attempting payment; focused tests and existing contract boundary tests pass. Production notification delivery is not simulated as real delivery. |
| AC-08 / AC-09 | Explicitly deferred Product Phase 2 loyalty/affiliate integrations; no implementation or acceptance claim. |
| AS-01: no refund permission | Real manager login/P1 sees the allowed final breakdown without a finance action. Focused tests deny manager, warehouse and implicit Super Admin execution; exact capability and verified scope remain mandatory. |
| AS-02: all received units excluded | Actual Chromium and existing HTTP S8 produce Rejected with zero successful attempts and canonical exclusion history. Zero-value nonexcluded units cannot use this path. |

### Executed verification

All Node/yarn commands used the existing installed Node workaround: prepend `C:/Users/geexar/AppData/Local/Author Software/nvm/installs/v24.19.0` to PATH. No dependency install/upgrade was performed. Tests, browser runs and build were executed serially.

- `yarn test src/modules/return-requests src/modules/orders --exclude '**/partial-returns.shared-http.test.ts' --maxWorkers=1`: **23 files, 366 passed**, zero failed. Includes existing staff review, receipt, legacy, hooks/services and Orders regressions. This run included 32 refund tests; the final focused rerun below contains two additional cases.
- `yarn test src/modules/return-requests/__tests__/return-refund.test.tsx --maxWorkers=1`: **34 passed**, zero failed, after final protected-state/version checks. Covers bounds/reasons, stale quotes, confirmation edits, S6/S8, cap/zero blocking, failure/new-key retry, frozen replay, 202/S7, roles/capabilities, S10 expiry/revocation/late logout, cache exclusion, country cleanup, O1 and safe fee rendering. Totals overlap with the broader run and must not be added together.
- `$env:RAFAL_SHARED_HTTP='1'; yarn test src/modules/return-requests/__tests__/partial-returns.shared-http.test.ts --maxWorkers=1`: **12 passed, zero failed/skipped**, unchanged suite/harness and fresh Storefront processes. Real P1 validation, country/permissions/assignment synchronization, verified scope, S10 protection, COD S6 and post-settlement return/order reconciliation remain green.
- `yarn typecheck`: passed. Changed TS/TSX ESLint with `--max-warnings=0`: passed. Changed-source Prettier: formatted. Initial new test fixture typing and an unused lint directive were corrected; no unrelated production files were changed to obtain a pass.
- `yarn build`: passed (`tsc -b` and Vite, exit 0); the existing >500 kB bundle warning remains. `git diff --check`: passed. Final canonical hashes were reverified in both repositories. The final COD Chromium rerun also passed after protected-state refinements and safe transfer-history rendering.

### Actual Chromium evidence

Seven fresh local flows passed: `online`, `failed`, `unknown`, `processing`, `close`, `cod`, `exclusions`. Each prepares a Received fixture through actual customer C1/C4/C5, manager S4 and warehouse S5 commands; finance signs in through the real UI/P1. Each verifies read-only manager denial, final quote, explicit/double confirmation, canonical terminal state, O1 order summary, authoritative reload and Arabic mobile layout at 390×844. Unknown and processing reconcile the existing attempt via S7; failed uses a fresh permitted attempt. Close has zero successful attempts; every settlement has exactly one. S10 uses only the documented synthetic destination, and the dialog is dismissed before any screenshot. No real transfer/provider operation occurred.

Existing manager `REVIEW_CASE=full` Chromium passed approval and legacy approval. Existing warehouse Chromium passed expected queue, mixed conditions/shortage, evidence upload/retry/remove/preview/download, Received refresh, parcel note, wrong/unassigned denial and Arabic/mobile. One initial unknown-flow browser timeout happened during language/navigation settling; a fresh run passed with no product assertion weakened. Browser language is changed through the application's existing i18n instance; no claims are made about a UI language-toggle interaction.

Ignored device-local orchestration/logs: `phase04.local/refund-browser.mjs`, `refund-browser-*.log`, `phase06-manager.log`, `phase06-warehouse.log`, `refund-tests.log`, `refund-regressions.log`, `refund-http.log`, `refund-types.log`, `refund-lint.log`. Safe screenshots: `phase04.local/phase06/{mode}-{confirmation,result,order,mobile}.png` and unresolved screenshots for S7 flows. Online confirmation and COD Arabic mobile screenshots were visually inspected; protected dialog content was not captured. Browser/component/HTTP evidence are separate, and all launchers close their owned processes.

### Remaining QA and production dependencies

No known local Phase 06 feature blocker remains. The previously reproduced three unrelated warehouse-management failures in `WarehousesPage.test.tsx` (Create city validation, Edit city-conflict toast, Delete stock-conflict toast) remain outstanding and were not modified or rerun; **full-repository regression acceptance is not claimed**.

Remaining manual/Phase 08 QA: physical mobile/tablet and screen-reader interaction; keyboard-only walkthrough of all dynamic exclusion controls; slow networks and expired sessions through real UI controls; cross-tab finance races; exact full-fault shipping/COD fee worked examples; broader customer UI notifications/history and cross-application reconciliation. Deterministic component coverage of logout, country changes, late responses and expiry is not a claim that all those browser permutations ran.

Production requires Laravel authorization/assignment authority, durable transactions/idempotency/quote/reveal expiry, verified payment-provider execution and trusted reconciliation, encrypted/audited banking access, secure evidence storage/retention, production notification delivery and the already-required receipt Odoo integration. P-16 VAT and other accepted local-policy decisions still need their owners' approval. Odoo refund credit notes, loyalty and affiliate adjustments remain Product Phase 2. Dashboard consumes server results and does not perform these integrations.

Ready to hand off the local Phase 06 checkpoint for separately authorized Phase 08 planning/QA; Phase 08 final QA and Phase 09 backend handoff have not begun. Suggested commit (not created): `feat(return-requests): add refund management workflow`.

Final Phase 06 diff: 16 files (nine modified, seven new), limited to Returns, the O1 order section/layout, and three feature documents. Device-local browser scripts/logs/screenshots remain ignored. Canonical documents and Storefront are not part of the diff.

## Phase 08 — cross-application verification and targeted stabilization (2026-12-09)

Use the [authoritative Storefront Phase 08 QA matrix](../../../../Rafal/docs/features/partial-returns/phase-08-qa.md)
for the final verdict, mandatory scenarios, six-story acceptance coverage,
executed commands, manual boundaries and production decisions. This checkpoint
does not duplicate that matrix.

Dashboard started clean on `dev` at `526db6772b536a2349358b03ebbbfc056685ec30`;
Storefront started clean on `dev` at `780f94c855af9df5ea082f3453d79740a001bf56`.
Final tested revisions are those HEADs plus the uncommitted Phase 08 diffs.
Shared native simulator fingerprint (seven files, LF-normalized SHA-256):
`35558ac9518e1081f9447e3ffc9635a3e32c5b044b0d7c27387847866fab0028`.
The helper now fingerprints the startup-only QA fixture module as well as the
original six runtime files. Canonical requirements and RC.2 remain unchanged.

The real four-actor journey, R1/R2/R3 totals 162/378/135 (675 refunded against
700 paid), full-fault necklace/COD fees, payment outcomes/reconciliation,
lost-response/frozen replay, competing tabs and protected COD passed at the
matrix's stated browser/HTTP/component layers. Real warehouse browser checks
passed receipt conditions, shortages, bound evidence/retry/removal/download,
wrong/unassigned warehouse denial and mobile drawer focus. Finance browser
exclusion and all-excluded closure passed, with one and zero successful attempts.

Dashboard fixes are P08-02 (low): localize refunded/completed order statuses, and
P08-03 (medium): display the O1 fractional VAT rate as 15%, preserving legacy
percentage units and all server monetary facts. Tests cover bilingual labels,
both VAT contracts, lost-response authoritative refresh and finance revocation
of a frozen command. No schema/transport/financial policy or dependency changes.

Final `vitest` Returns/Orders/Warehouses run: 412 passed / 3 historical failures;
Returns and Orders alone account for 374 passes. Failures remain
`maps city_ids validation and preserves Create selections on assignment conflict`,
`sends the complete selected City replacement and preserves it on conflict`, and
`keeps the Warehouse and confirmation open on stock conflict` in
`WarehousesPage.test.tsx`, matching the recorded Phase 05 baseline identities.
Opt-in actual shared HTTP suite: 12 passed. No assertions were weakened/skipped.
See the matrix for final formatting, lint, typecheck/build and artifact locations.

### Manual QA Needed

Physical touch devices, screen readers, real HEIC, Product Owner layout approval
and broader network/scope permutations remain. Production provider execution,
durable idempotency/transactions, secure evidence/banking, guest verification,
notification delivery and Phase 1 Odoo receipt integration are backend/owner
dependencies. P-16 Finance approval remains unresolved; Product Phase 2 is
excluded. No commit/push/merge or Phase 09 work occurred.

Final changed-file Prettier/ESLint, `tsc -b --pretty false --force`, Vite build and
`git diff --check` passed; the pre-existing chunk-size warning remains. Storefront
full lint/typecheck/Webpack build also passed. **Phase 08 accepted for the matrix's
local simulator scope; ready for separately authorized Phase 09 Backend Handoff.**
Production and manual acceptance remain separate and outstanding.

## Phase 09 — final backend integration handoff

Completed 9 December 2026 for the authorized documentation/integration-artifact scope. Phase 08 remains accepted for local simulation; production readiness is not complete. Storefront owns the [backend handoff](../../../../Rafal/docs/features/partial-returns/backend-handoff/README.md). It includes the implementation guide, 25-operation inventory, lifecycle/permissions, financial/security specifications, 50-request Postman collection and empty environment, frontend migration guide, 43 AC/15 alternative checklist, 18-owner-decision register and validation report.

Entry revisions (both clean, containing Phase 08): Storefront dev `5beb4bbc86649c34448353eaeba00b328ab29943`; Dashboard dev `59f4f500be68c199ba7c2aef22547b19dbf6ca09`. No Phase 09 runtime changes or new broad QA revision. The targeted handoff checks use those runtime revisions and the working-tree documentation: Postman CLI 1.73.0, 50 requests linted with zero errors/warnings; one fresh shared simulator lifecycle, 13 requests/30 assertions passed; calculator 10/10 passed. Artifact validation checks exact paths, JSON/scripts, links, credentials and coverage. Portable export additionally repeats the dependency-free calculator checks and validates its manifest.

Unchanged canonical LF-normalized SHA-256 in both repositories:
- PR-REQ-0.1.0: `92F39314E44314EFCEDA8565D78B0D0D4A254C566205A422B1EB39217E8BB664`.
- PR-API-0.1.0-rc.2: `8C3C1F1369F398EE9D69C4E59ED04B27CF1F2F6C0EE257F6B8221E0DEA05291E`.

The external ZIP is `rafal-partial-returns-backend-handoff-2026-12-09.zip` in the task's temporary export directory, not a repository artifact. It contains explicitly labelled portable sharing views, exact canonical text snapshots, the Phase 08 matrix, runnable financial evidence and a SHA-256 manifest. Original artwork/DOCX is omitted because profile/contact/media metadata is not certified fictional; requirements text is complete. See the handoff validation report for scope and privacy handling.

H-01 (conflicting warehouse line completeness) and H-02 (invalid canonical S10 positive IBAN example) require Backend/Security clarification; canonical artifacts are unchanged. P-01–P-17 and UX-01 remain open, including P-16 source VAT 49.30 versus local 49.31. Backend production schema/locking/auth/evidence/banking, provider reconciliation, notifications and Phase 1 Odoo receipt remain dependencies; Frontend guest proof integration and production confirmation copy need approved contracts. Product Phase 2 is excluded.

Historical broad failures remain Storefront 70 (928 pass), Dashboard three (412 pass); focused evidence remains Storefront 144, Dashboard Returns/Orders 374, shared HTTP 12 and ten browser modes. No broad suite was repeated.

### Manual QA Needed

Physical touch devices, screen readers, real-device HEIC, broader slow-network permutations and Product Owner layout approval remain. Backend/QA must execute staging, provider-sandbox, concurrency/recovery and security acceptance; Finance/Security/Product/Operations must provide the approvals listed in the register. No commit, push, merge, deployment or phase after Phase 09 was performed.

## Phase 09 â€” final backend integration handoff

Completed 9 December 2026 for the authorized documentation/integration-artifact scope. Phase 08 remains accepted for local simulation; production readiness is not complete. Storefront owns the [backend handoff](../../../../Rafal/docs/features/partial-returns/backend-handoff/README.md). It includes the implementation guide, 25-operation inventory, lifecycle/permissions, financial/security specifications, 50-request Postman collection and empty environment, frontend migration guide, 43 AC/15 alternative checklist, 18-owner-decision register and validation report.

Entry revisions (both clean, containing Phase 08): Storefront dev `5beb4bbc86649c34448353eaeba00b328ab29943`; Dashboard dev `59f4f500be68c199ba7c2aef22547b19dbf6ca09`. No Phase 09 runtime changes or new broad QA revision. The targeted handoff checks use those runtime revisions and the working-tree documentation: Postman CLI 1.73.0, 50 requests linted with zero errors/warnings; one fresh shared simulator lifecycle, 13 requests/30 assertions passed; calculator 10/10 passed. Artifact validation checks exact paths, JSON/scripts, links, credentials and coverage. Portable export additionally repeats the dependency-free calculator checks and validates its manifest.

Unchanged canonical LF-normalized SHA-256 in both repositories:
- PR-REQ-0.1.0: `92F39314E44314EFCEDA8565D78B0D0D4A254C566205A422B1EB39217E8BB664`.
- PR-API-0.1.0-rc.2: `8C3C1F1369F398EE9D69C4E59ED04B27CF1F2F6C0EE257F6B8221E0DEA05291E`.

The external ZIP is `rafal-partial-returns-backend-handoff-2026-12-09.zip` in the task's temporary export directory, not a repository artifact. It contains explicitly labelled portable sharing views, exact canonical text snapshots, the Phase 08 matrix, runnable financial evidence and a SHA-256 manifest. Original artwork/DOCX is omitted because profile/contact/media metadata is not certified fictional; requirements text is complete. See the handoff validation report for scope and privacy handling.

H-01 (conflicting warehouse line completeness) and H-02 (invalid canonical S10 positive IBAN example) require Backend/Security clarification; canonical artifacts are unchanged. P-01â€“P-17 and UX-01 remain open, including P-16 source VAT 49.30 versus local 49.31. Backend production schema/locking/auth/evidence/banking, provider reconciliation, notifications and Phase 1 Odoo receipt remain dependencies; Frontend guest proof integration and production confirmation copy need approved contracts. Product Phase 2 is excluded.

Historical broad failures remain Storefront 70 (928 pass), Dashboard three (412 pass); focused evidence remains Storefront 144, Dashboard Returns/Orders 374, shared HTTP 12 and ten browser modes. No broad suite was repeated.

### Manual QA Needed

Physical touch devices, screen readers, real-device HEIC, broader slow-network permutations and Product Owner layout approval remain. Backend/QA must execute staging, provider-sandbox, concurrency/recovery and security acceptance; Finance/Security/Product/Operations must provide the approvals listed in the register. No commit, push, merge, deployment or phase after Phase 09 was performed.
