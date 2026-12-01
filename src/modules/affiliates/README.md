# Affiliate Laravel integration

## December 1 continuation

Current product decision and browser checklist: [normal Dashboard integration](../../../docs/affiliate-integration-audit/19_NORMAL_DASHBOARD_INTEGRATION_2026-12-01.md).
Affiliate management, applications, settings, export and payout screens/decisions are available in `yarn dev` and standard builds without QA modes or URL approval variables. The owner has authorized the current development environment. Login/Profile verify claims centrally: Super Admin passes authorization without grants, other staff require exact permissions, and unverified sessions deny. Backend 401/403, service assertions, validation and mutation uncertainty/duplicate locks remain authoritative. No runtime mock transport remains. Automated implementation does not perform live mutations or external transfers.

## Historical November 26 checkpoint

The earlier notes below are retained as history. The dated addenda supersede their hydration, feature availability and browser-acceptance status.

The module uses shared staff HTTP, TanStack Query, existing components and EN/AR resources. All release/settings/financial gates remain closed. Role names and the assignable permissions catalog are never treated as effective grants.

The current completion status, assumptions and exact manual smoke checklist are in docs/affiliate-integration-audit/12_IMPLEMENTATION_STATUS.md, 11_CONSOLIDATED_BACKEND_MISSINGS.md and 07_BACKEND_HANDOFF.md. These active sections supersede older blocker recommendations.

Nullable settings GET/form initialization and full PUT requiring a positive published-page ID, name-based code generation, financial detail/history preparation, application workflows, payout forms with read-back enforcement, optional order attribution and exact permission checks are implemented locally. Unknown financial data renders unavailable; no balances are invented. The authoritative permissions source and the live create-response serialization failure are Backend dependencies. The in-memory session setter deliberately has no production hydration caller until that source is verified. No browser-persisted grants are trusted.

User-supplied live settings evidence verifies null GET, rejects null PUT and confirms unchanged settings after rejection. Full six-field PUT with published page ID 9 succeeded and subsequent GET confirmed persistence with all other fields unchanged and both enabled flags false. Settings titles are plain strings while Static Pages titles are localized objects; both shapes are supported. Other untested response assumptions still require authorized smoke tests; no initial-only null rule is inferred. No live API requests or financial mutations were made in this task. No mock fallback exists in production paths. Shared Button.permissionName is unchanged.

Latest Dashboard Integration & QA evidence and browser prerequisites are recorded in audit documents 07/10/11/12. Reactivation already sends a required reason; detail status_reason now renders even when active. Ambiguous Create failures must be reconciled before another creation attempt. List/generator/detail/date-range/edit/status/export endpoint successes are user-reported live evidence; Applications/Payouts verification covers empty lists only. No real-browser acceptance or new live requests are claimed.
