# ADR-012 — Staff Dashboard Super Admin Authorization Policy

- **Date:** 2026-12-01
- **Status:** **Accepted — user-provided Product requirement**; code integration and server-enforcement acceptance remain to be verified.
- **Scope:** Rafal **Staff Dashboard** authorization (including Affiliate Management). Not Customer authentication or Affiliate Panel authentication.
- **Supersedes:** Earlier audit/handoff instructions requiring `affiliates.*` permission grants **even for `Super Admin`** or prohibiting any Super Admin role exception. Existing November 26 Postman evidence in doc 08 remains historically valid and should **not** be edited.
- **Related documents:** `08_LIVE_AFFILIATE_API_SMOKE_RESULTS_2026-11-26.md`, `09_AFFILIATE_IMPLEMENTATION_HANDOFF.md`, `10_BACKEND_FIXES_AND_IMPLEMENTATION_STATUS_2026-12-01.md`, `11_CODEX_NEW_SESSION_RESUME_PROMPT.md`.

## Context

Login and `GET /api/v1/dashboard/auth/profile` now include **Backend-sourced** `data.roles: string[]` and `data.permissions: string[]`. A sampled `Super Admin` response had many normal grants but omitted the four Affiliate-specific permissions. The Product owner clarified that this is **expected**: **Super Admin has unrestricted Staff Dashboard access**, independent of the permissions array.

## Decision

1. **Authenticated, verified Super Admin:** When the current authenticated Backend identity includes the exact Staff role `Super Admin` in its **verified** `data.roles`, the frontend authorization layer **allows every Staff Dashboard route and action without testing `data.permissions`**. This includes Affiliate management, settings, and payout processing **at the authorization-policy level**.
2. **Authenticated, verified other Staff roles:** Evaluate the exact required permission(s) in the current Backend-sourced `data.permissions`. For the Affiliate module these are:
   - `affiliates.view`
   - `affiliates.manage`
   - `affiliates.settings.manage`
   - `affiliates.payouts.process`
3. **Unknown, unverified, inconsistent, or expired session/roles:** **Deny access until current-session identity is verified**; never carry over Super Admin authorization from a previous login, role change, or delayed Profile request.
4. **Backend is authoritative:** The Backend must enforce the same policy for its endpoints; a real HTTP `403` wins over frontend UI permissions, even when the UI believes the user is Super Admin. The frontend **must not fabricate or inject permissions** to make gates pass.
5. **Independent safety and release gates remain:** Full Super Admin authorization **does not authorize unapproved financial live tests, bypass payout mutation locks, permit blind retries, or mean production release acceptance is complete**. Keep existing financial and operational controls until signed off.

### Policy matrix

| Current Backend-verified identity | `data.permissions` | Staff Dashboard UI authorization |
|---|---|---|
| `Super Admin` | Omits Affiliate grants / empty array | **Allow** (Product rule) |
| `Super Admin` | Includes grants | **Allow** |
| Other authenticated Staff role | Includes specific required grant | **Allow** only the matching action |
| Other authenticated Staff role | Missing required grant / empty array | **Deny** that action |
| Missing/unverified roles, expired or changed session | Any / stale grants | **Deny** until verified |
| Any role receives Backend `403` | Any | **Deny; reconcile/refetch, never override server** |

### Suggested central authorization logic (illustration, adapt to existing Auth Store)

```ts
function canAccessStaffAction(
  session: {
    authenticated: boolean;
    rolesVerified: boolean;
    roles: readonly string[];
    permissions: readonly string[] | null;
  },
  requiredPermission: string,
): boolean {
  if (!session.authenticated || !session.rolesVerified) return false;
  if (session.roles.includes('Super Admin')) return true;
  return session.permissions?.includes(requiredPermission) === true;
}
```

`rolesVerified` describes server-sourced claims bound to the **current** token/session, not a locally editable field. Follow existing project normalization rules; **do not silently turn absent roles into Super Admin**. Read `data.roles` as the primary top-level grants/roles contract and inspect `data.admin.roles` for any mismatches before implementation. Never use client-provided role names for authorization.

## Trade-offs

- **Benefits:** Matches explicit Product behavior, avoids blocking legitimate Super Admin users when explicit grants are omitted, keeps other Staff least-privilege controls, centralizes policy for consistent navigation and actions.
- **Risks:** Role-based full access increases the impact of identity confusion, stale cache, or Backend/frontend mismatch. Mitigate with session-bound auth hydration, scoped cache eviction, profile refetch, server `403` enforcement, and tests for role downgrade/token switching.
- **Alternative rejected:** Require all four Affiliate grants for Super Admin. Rejected because it contradicts the newly confirmed Product rule.
- **Alternative rejected:** Inject synthetic `affiliates.*` permissions into the array or scatter special-case role checks across components. Rejected because it obscures the source of truth and makes audit/review harder.

## Acceptance criteria

- [ ] On successful Staff Login, consume `data.roles` and `data.permissions` for the **current** authenticated token.
- [ ] On Profile refresh, atomically reconcile current-session roles and permissions; reject stale old-session responses.
- [ ] Verified Super Admin can access Affiliate view/manage/settings/payout UI without Affiliate permission strings.
- [ ] Verified non-Super Admin roles can access **only** actions with explicit corresponding permissions.
- [ ] Missing/unknown roles, logout, token switch, and role downgrade never retain previous Super Admin access or protected cache.
- [ ] HTTP `403` is respected and protected queries are invalidated/reset appropriately.
- [ ] Backend Developer confirms and targeted tests verify server-side Super Admin full access and restricted-role denial.
- [ ] Separate financial payout acceptance and browser QA remain open until verified.

## Implementation status at ADR creation

- **Product decision:** Confirmed by user on 2026-12-01.
- **Login/Profile roles + permissions contract:** Response fields observed in supplied JSON.
- **Current frontend behavior:** Must be audited in repository; older Codex work reportedly assumed explicit grants for every role.
- **Backend Super Admin endpoint enforcement:** Not yet independently confirmed in current API tests.
- **Do not repeat** completed 2026-11-26 Postman smoke flows. Perform targeted role/permitted-access tests and browser QA when ready.
