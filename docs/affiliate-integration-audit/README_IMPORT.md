# Rafal Affiliate — Resume package import (updated 2026-12-01)

Unzip **into the existing Staff Dashboard repository root**. The ZIP includes `docs/affiliate-integration-audit/` and files **08–12**.

| File | Action | Meaning |
|---|---|---|
| `08_LIVE_AFFILIATE_API_SMOKE_RESULTS_2026-11-26.md` | Historical — copied **unchanged** | Original manual Postman evidence; past failures are dated evidence, not current regressions |
| `09_AFFILIATE_IMPLEMENTATION_HANDOFF.md` | **Updated** | Explicit latest-policy override; historical work preserved |
| `10_BACKEND_FIXES_AND_IMPLEMENTATION_STATUS_2026-12-01.md` | **Updated** | Role-aware permissions and reported Backend fixes |
| `11_CODEX_NEW_SESSION_RESUME_PROMPT.md` | **Updated** | New Codex session resumes repository work with correct Super Admin rule |
| `12_ADR_SUPER_ADMIN_AUTHORIZATION_2026-12-01.md` | **New** | Source of truth for Product decision |

**Current rule:** Backend-verified `Super Admin` has unrestricted Staff Dashboard authorization **without needing permissions array entries**. Other Staff roles require explicit `affiliates.*` grants. Unknown/stale roles fail closed; Backend `403` remains authoritative. Full authorization never bypasses financial acceptance/safety gates.

**Continuity:** The new Codex session must read docs 08–12 and recover the worktree before editing; do not rebuild modules or rerun the whole Postman suite. Backend Create/Approve 500 fix is **reported**, not live reverified with a new success response; payout financial flows and browser QA are still open.

**Safety:** Do not commit private Postman auth tokens or customer contact data. Previously disclosed tokens should be revoked/rotated.

**Import guidance:** Review existing tracked changes before overwriting files 09–11. Never discard uncommitted changes, reset or clean the repository as part of importing docs.
