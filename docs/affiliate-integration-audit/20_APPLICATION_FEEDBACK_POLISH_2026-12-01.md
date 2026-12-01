# Application dialog and mutation feedback — December 1, 2026

## Root cause and implementation

Create, Approve, Reset Password and Settings returned only parsed `data`, losing the top-level `message`. Edit/status/payout methods discarded acknowledgement metadata. Approve then treated `sms_message` as its main success text; a null SMS message produced the generic translated decision message.

Mutation services now retain a validated optional display message alongside operation-specific data, or return the optional message for acknowledgement-only operations. Read schemas remain unchanged. Missing, non-string or unusable presentation metadata does not invalidate an otherwise valid mutation response; existing operation-data validation remains strict.

An Affiliate-scoped helper accepts short plain-text business messages and rejects HTML-shaped text, control characters, common SQL/exception/stack diagnostics and credential assignments. It reuses the existing error extraction/toast and field-error mapping helpers. This is defense in depth, not a replacement for backend redaction: arbitrary unlabelled sensitive text cannot reliably be classified by a frontend filter. Backend business envelopes must not contain secrets. Rejected text uses existing localized fallback messages, without logging raw content.

Each successful mutation produces one success toast. Backend text is not translated, including English text in Arabic UI. SMS dispatch failures retain a separate warning; `sms_sent: true` does not prove device delivery. Settings feedback metadata is excluded from the settings query cache. Payout acknowledgements do not synthesize balances or terminal status; existing read-back, locks and uncertainty handling remain authoritative.

Both application dialogs use `space-y-4` within the existing form and shared responsive footer. Uncertainty text sits outside the button row. Explicit locale direction and focus restoration to an enabled invoking button preserve RTL/LTR and keyboard cancellation. Shared padding, width and button styles remain unchanged.

Authorization, availability, payloads, mutation locks, auth epochs and reconciliation behavior are preserved. No live mutations or historical Postman tests were executed.

## Files changed for this correction

All source paths below are relative to `src/modules/affiliates/`:

- `api/affiliates.service.ts`, `api/affiliate-review.service.ts`
- `schemas/affiliate-api.schema.ts`, `types/affiliate.types.ts`
- `utils/affiliate-feedback.ts`, `utils/affiliate-feedback.test.ts`
- `hooks/useCreateAffiliate.ts`, `hooks/useUpdateAffiliate.ts`, `hooks/useAffiliateAction.ts`, `hooks/useUpdateAffiliateSettings.ts`
- `components/AffiliateForm.tsx`, `components/AffiliateProfileForm.tsx`, `components/AffiliateSettingsForm.tsx`, `components/AffiliatePayoutDecision.tsx`
- `pages/AffiliateApplicationDetailPage.tsx`
- `api/affiliates.service.test.ts`, `api/affiliate-review.service.test.ts`, `hooks/affiliate-auth-boundary.test.tsx`
- `pages/AffiliateReviews.test.tsx`, `pages/AffiliateDetailPage.test.tsx`, `pages/AffiliateSettingsPage.test.tsx`, `components/AffiliatePayoutDecision.test.tsx`
- This documentation file.

Existing uncommitted payout-list UX changes in `AffiliatePayoutsPage.tsx`, `AffiliatePayoutsList.test.tsx` and `locale/{ar,en}.json` were preserved.

## Validation

Passed: all 342 Affiliate Vitest tests; TypeScript build-mode check; changed-source ESLint; changed-file Prettier; Git whitespace check; production Vite build (exit 0). Vite reports a large-chunk warning; no chunking refactor was undertaken. Synthetic tests cover message propagation, Arabic backend-text preservation, missing/unsafe metadata, SMS data and warnings, 422 field mapping, 409 reconciliation, ambiguity, notification counts, decision locks, auth boundaries, and shared dialog structure/keyboard interactions.

## Remaining browser acceptance

This section is pending acceptance, separate from historical November 26 smoke evidence and the user-reported successful approval. No new live approval or SMS-delivery evidence is claimed.

1. With a verified authorized session, open an eligible application in English and Arabic. Open Approve and Reject without submitting; check input-to-footer spacing, validation wrapping, balanced buttons, Tab focus, Escape and Cancel focus return.
2. At 320–375 px mobile width and desktop width, check horizontal overflow and keyboard-visible layout; verify the shared stacked/row footer. DOM tests do not prove visual layout.
3. In an isolated browser test environment with intercepted synthetic responses, submit the supplied approval envelope: expect exactly one “Affiliate application approved successfully” toast even in Arabic, dialog close and the returned Affiliate link. Do not replay the already approved real application.
4. In that same isolated setup, check missing message/localized fallback, safe 422 text, unsafe diagnostics/localized fallback, 409 read-back and network/5xx uncertainty. Verify no duplicate submission or success toast after uncertainty.
5. Exercise each other mutation with synthetic acknowledgements. Verify one backend success toast, a separate SMS failure warning when applicable, preserved form/cache behavior and unchanged payout read-back locks. Do not execute live financial mutations for this check.

No new backend contract change is required. Message language remains backend-controlled. The frontend cannot infer device delivery from dispatch acknowledgement, or financial completion from a generic success envelope.

Suggested commit (not created): `fix(affiliates): preserve safe mutation feedback and polish decision dialogs`.
