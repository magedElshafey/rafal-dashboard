# Affiliate and Applications list UX refinements — 2026-12-01

## Cause and contract boundary

The Applications page previously derived `undefined` status from a missing/invalid URL parameter, sent an unfiltered request and labeled that selection All. The user now reports that unfiltered and explicit pending requests return zero records, while approved returns two and rejected one. The earlier label therefore implied a backend capability not established by the observed contract.

The page now defaults to explicit `pending`, normalizes missing/invalid status in the URL with replace navigation, and offers only pending/approved/rejected. Each request includes the selected status. Changing status removes the old page parameter, retains unrelated URL parameters, and starts that status at page 1. Only the destination status's cached infinite list is removed when selecting it, so returning to a previously expanded status cannot reuse later pages. Other query families are untouched. Filters stay mounted and usable during reads; data from a different status is not used as placeholder rows.

Empty-state copy now names the selected status in Arabic and English. The selected-status total comes from pagination `total`; the separately labeled pending count comes from `pending_count`. Neither is computed by aggregating rows or other status requests.

These backend observations are user-supplied browser QA evidence, not new requests executed by this agent. No genuine All contract has been verified. No all-status aggregation or backend change was introduced, and November 26 evidence remains unchanged.

## Shared UI choices

- Applications uses `Select`, `SelectTrigger`, `SelectContent`, `SelectItem` and `SelectValue` from the existing `components/ui/select`, with shared `Label` and RTL direction. These are the same Radix-based primitives used by `FilterSelect`. The higher-level `FilterSelect` unconditionally offers a clear action and expects QueryProvider state; the required-status filter instead uses the controlled shared Select with its existing router state. No new Select or shared-component API was introduced.
- The Affiliate status filter already uses the existing `FilterSelect`; it was retained.
- Both lists reuse `DashboardCardActions` in its single-action mode, matching established table/mobile action patterns. View Details has a translated label, item-specific accessible name, Eye icon and existing route helper. Keyboard activation uses a real shared Button. No mutation actions were added.
- `DashboardCard` was inspected: it is a surface container, not a table action. Existing `ResponsiveDataLayout` and mobile cards already provide surfaces; no extra card was placed in cells.
- Affiliate desktop contacts now use a bounded, whitespace-normal cell and a flex column with logical start alignment, middle vertical alignment and consistent gap. Email and phone each retain `dir="ltr"`. Long email text wraps using the existing `max-w-64`/`break-all` pattern, and the email title exposes the complete value. The underlying API values and links are unchanged.
- Existing unnamed Affiliate labels remain. Empty application names now also get a localized ID-based label. View actions work independently of these name links on desktop and mobile. The Affiliate loading skeleton includes its new action column.

## Exact files changed

1. `src/modules/affiliates/pages/AffiliateApplicationsPage.tsx` — explicit status/URL/request behavior, custom Select, honest counts/empty states, name fallback and View actions.
2. `src/modules/affiliates/components/AffiliatesList.tsx` — contact layout and centralized-view-gated desktop/mobile View actions.
3. `src/modules/affiliates/components/AffiliatesListSkeleton.tsx` — eight-column loading layout including the action placeholder.
4. `src/modules/affiliates/locale/en.json` — View labels, unnamed application label, selected total and contextual empty states.
5. `src/modules/affiliates/locale/ar.json` — matching Arabic resources.
6. `src/modules/affiliates/pages/AffiliateApplicationsList.test.tsx` — new real-service HTTP-fixture integration tests for default/invalid status, query serialization, pagination resets, cached-status switching, history, count separation, shared keyboard Select, EN/AR empties, explicit View navigation and verified view access.
7. `src/modules/affiliates/pages/AffiliateReviews.test.tsx` — existing tests updated for the custom Select and pending empty state.
8. `src/modules/affiliates/pages/AffiliatesList.contract.test.tsx` — unnamed-record View navigation, keyboard activation, contact direction/layout/full-value assertions and unverified-session denial.
9. This dated report.

Read schemas, strict Create/Edit validation, API services, centralized authorization and production/QA/financial gates are unchanged. No live mutations, dependency changes, commits, pushes, merges or deployments occurred.

## Validation

- `vitest run src/modules/affiliates --maxWorkers=2 --minWorkers=1`: **274 passed across 18 files**, 37.88 seconds. Includes existing read-only QA service denial, permission, parsing, Create/Edit validation and mutation-safety regressions.
- After strengthening the Applications test harness and adding a regular-staff positive case, `vitest run src/modules/affiliates/pages/AffiliateApplicationsList.test.tsx --maxWorkers=1 --minWorkers=1`: **9 passed**, 10.38 seconds. No production changes followed the full module run.
- `tsc -b --pretty false`, changed-file ESLint with `--max-warnings 0`, changed-file Prettier and `git diff --check` passed. The initial TypeScript check caught an unused test import; the final test uses it and the check passed.
- `vite build --outDir <temporary validation directory>` passed in 21.26 seconds, with the existing >500 kB chunk advisory. No unrelated repository-wide failures or formatting were addressed.

## Short real-browser acceptance checklist — not executed by this agent

1. In the existing approved `dev:affiliate-qa` session, open Applications without status. Confirm Pending is visibly selected, URL/request contain `status=pending`, and the pending-specific empty message appears.
2. Select Approved, then Rejected. Confirm the observed two/one records, selected-status totals, distinct pending count and matching request parameters. Expand pagination where available; switch away/back and confirm page 1, then test browser back/forward. Check loading never shows another status's rows.
3. Open the shared Select by keyboard; test arrows/Enter/Escape, visible focus, label and selected value. There must be no All option.
4. Use View Details for named and unnamed records in both lists, on desktop and mobile. Confirm the correct ID route. Repeat in Arabic and English; verify RTL alignment, LTR email/phone reading, long-email wrapping and full-value discovery.
5. Verify no Create/Edit/decision/financial controls become available in read-only QA. Verify direct details and actions remain unavailable after the session loses verified view access.

Pixel-level layout, real-browser focus behavior and the live filtered responses still require this acceptance pass. Synthetic tests establish behavior, not visual or live-backend acceptance.
