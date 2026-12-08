# EPIC-12 deferred manual QA

Owner: developer, after working hours. All scenarios below are **pending**, not executed acceptance. Do not wait for manual QA to finish this engineering review. Use the storefront-owned mock at http://127.0.0.1:3111 only; missing operational routes remain approved deferrals. Use test accounts/data, never production writes.

## Setup and evidence

Prepare verified profiles: exact countries.manage only; exact translations.manage only; ordinary staff assigned SA+AE; single AE assignment; no relevant permission; Super Admin display role without exact claims. Include draft, live and paused countries, complete/missing Odoo mappings, product variants with available/missing/unsupported prices, country-distinct orders/content and a delayed-response proxy. Record route, account capability (not credentials), country, language/theme/viewport, expected/actual and screenshot/network request with credentials removed. Mark blocked endpoints separately from failed behavior.

## P0 — access and data isolation

| Scenario                 | Steps and acceptance                                                                                                                                                                                                               |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Exact permissions        | Open Countries and translation report directly with role-only/ordinary profiles. Access fails closed; exact claims enable only their workflow. translations.manage does not grant country-content copy/write authority.            |
| Verified country context | Tamper country URL to an unassigned code; no fallback data leak. Single assignment hides selector. Revoke last country and refresh profile: access ends. All assignment includes a newly added country.                            |
| Slow switching           | Delay SA Orders, Returns, stock, content and customer-history reads; select AE then release SA. AE view never shows SA rows/counts/detail. Shared customer/product core remains shared.                                            |
| Pending writes           | Start SA status/settings/content write then switch AE. Request retains SA header; refresh only SA cache. AE drafts/selections reset. Revoke SA or replace session before response: no new-session reconciliation/toast/navigation. |
| Delayed fallback         | Return message-only static-page update; delay follow-up Show and replace session before releasing. Old detail must not enter new-session cache.                                                                                    |
| Copy refresh race        | Delay target invalidation after successful copy; replace session/revoke target. No success toast or close from old operation.                                                                                                      |
| Ownership                | Request AE detail/write with a known SA ID. Server denies without exposing payload; forged headers cannot grant access. Test nested city/warehouse and variant/product relationships.                                              |

## P1 — remaining Sprint 02 acceptance

| Scenario          | Steps and acceptance                                                                                                                                                                                                             |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lifecycle         | Global country list visible from SA/AE context; create supported country as draft. Verify directory/profile refresh, independent legal pages, duplicate rejection. Mapping/VAT unavailable states are honest placeholders.       |
| Readiness         | Failed blocker prevents launch; warning alone does not. Recheck server state before launch; repeated clicks cause no duplicate write.                                                                                            |
| Pause/resume      | Saudi main pause unavailable and server rejects direct attempt. Other live country requires 10–250 trimmed characters; pause/resume follows state. Existing orders remain operable; new storefront checkout blocks while paused. |
| Availability      | Product identity stays shared. Specific mode rejects empty selection; all mode includes future country. Disabled/missing/unsupported offers visibly distinguished.                                                               |
| Sale              | Confirm country and variant, correct decimals, below-regular value, future expiry, zero behavior per agreed contract. Clear sends both null. Odoo regular/net/VAT remain read-only. Pending SA edit cannot update AE.            |
| Operations        | Regions→Cities→Warehouses→Inventory relationships stay in selected country. Shipping/Settings edits and all lookups retain scope. VAT managed read-only; legacy Saudi remains compatible.                                        |
| Historical orders | Orders/Returns and customer order history show only selected country; amounts retain original currency. Status/return decisions preserve existing validations. Shared customer identity/blocking remains shared.                 |

## P1 — Sprint 03 content and translation

| Scenario           | Steps and acceptance                                                                                                                                                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Language tabs      | Products/categories and supported country forms default Arabic. AR required/EN optional. Keyboard tabs/focus work in RTL/LTR. Shared EN edit needs translations.manage; existing EN survives unauthorized or unrelated edits.                    |
| Missing indicators | Clear EN title/name on supported lists; badge appears in desktop/mobile rows. Empty page editor HTML counts missing. Banner EN image also required for completeness. Report counts remain server-owned, not inferred from visible badges.        |
| Banners            | Edit existing placement/destination/schedule using native drawer. Replace/remove EN artwork independently, preserving Arabic image. Verify multipart payload and agreed schedule clearing.                                                       |
| Legal pages        | Edit/publish AE page; preserve system flag/slug rules. Arabic content required; English optional. Message-only update refreshes detail safely.                                                                                                   |
| Announcement       | Country with no record shows empty state; create/edit active text/link and switch country. Invalid unsafe link rejects. No duplicate singleton.                                                                                                  |
| Translation report | Check shared rows versus scoped rows, pagination/counts, deep links, missing fields and retry. Unknown/unimplemented template editing remains gated.                                                                                             |
| Atomic copy        | Select assigned destinations only, confirm once. Source unchanged; distinct inactive draft IDs in every target. Collision in one target rejects all. No client-side create loop. Missing-linked-product draft/warning awaits agreed D6 contract. |
| Coupons/contact    | Coupon amounts/usage and contact unread totals remain selected-country scoped. Existing native forms/actions preserved. Shared Blog/product reviews remain shared.                                                                               |
| Gates              | About Us/contact, Testimonials, Store Ratings order routing and missing SEO/payment/template/report/integration workflows remain explicitly unavailable until contracts are agreed.                                                              |

## P1 — cross-project propagation

1. Capture public SA/AE /home and supported legal-page responses using the corresponding country header and Arabic/English language.
2. Edit or publish supported AE banner/page using dashboard. Confirm scoped request succeeds and persists.
3. Read AE public response: changed published content appears. Read SA: its corresponding content remains unchanged.
4. Verify admin image_en_url maps to public image_url_en; missing EN image hides banner only in English. Verify text fallback and inactive draft exclusion.
5. Verify announcement projection once D4 is agreed. Synthetic generated fixtures alone do not pass this scenario. If the sole mock lacks persisted admin content routes/public projection, mark blocked, not passed; do not create another server.

## P2 — UI polish, responsive, accessibility and themes

Use desktop/tablet/mobile widths (for example 1440, 768, 390), Arabic RTL and English LTR, light/dark themes. Inspect Countries list header/cell/action alignment, View action, CircleFlag loading, detail cards/facts, checklist badge alignment/long descriptions. Inspect Product markets and sale editor, staff assignment, content tabs/drawers, translation table and copy dialog. Confirm existing ResponsiveDataTable, DashboardCard/Actions, ResponsiveDataFact, AppTabs and FormWrapper conventions remain intact.

Check no horizontal overflow, clipped dialogs, hidden validation errors or unstable loading dimensions; visible keyboard focus, labelled controls, tab order, Escape behavior and readable contrast. Product description editor spans the available width. Preserve established module layouts; screenshots are interaction references, not a redesign brief.

## Exit record

Record pass/fail/blocked per scenario and link evidence. Backend enforcement, public propagation, browser responsiveness/theme acceptance and production integration are not established by unit tests or a successful build. Keep backend decisions D1–D10 in BACKEND_HANDOFF open until agreed.

## Final feature completion acceptance additions

All pending for after-hours manual QA; no browser acceptance is claimed.

1. Country contact card: exact countries.manage + assigned target only. Save valid email/E.164 phone on AE; reject invalid formats. Confirm public AE contacts/checklist update and SA unchanged. Delay save, revoke assignment/replace session: no stale cache/form reconciliation. Unsupported provisional endpoint must show retry/error, not invented contact data.
2. About Us: switch SA/AE and verify independent singleton content, scoped multipart writes, reset drafts on switch, unchanged feature/media design. Arabic required, English optional; select each language tab and verify saved EN is preserved. Delay update and switch/revoke/session-replace: old response must not update new form.
3. Shared Store Ratings: same shared list under SA/AE. Assigned historical AE order opens explicit country=ae; SA order when unassigned, unknown origin and malformed origin have no link. Legacy omitted-origin Saudi behavior stays compatible. Moderation response from a replaced session has no success toast.
4. Copy a banner whose linked product is unavailable in AE: one atomic command creates distinct inactive draft, dialog shows localized country warning, submit cannot duplicate the operation. Opening draft shows publication blocker. Save a corrected destination while inactive; only server clearing blocker enables publication. Collision still yields all-or-none rejection.
5. Product SEO: existing Edit page adds native metadata card for exact products.update + translations.manage. AR/EN tabs, EN LTR, optional empty EN, AR counterpart required for nonempty EN. Shared metadata remains identical across country selection; preserve Odoo/manual values. Deny role-only permissions and stale-session save completion. Backend/public metadata projection remains unverified.
6. Inspect responsive RTL/theme appearance of added contact/SEO cards and About Us tabs alongside existing cards; no clipped labels, focus regression or altered table/action layouts.
7. Do not mark Testimonials, Sales/Reports, Exports, Payments, Templates, separate Home sections or Integration/Mapping/Sync Log screens as passed: consult the exact prerequisite and unresolved-decision matrix in TRACEABILITY.md. Existing banner placements and read-only Odoo summary do not constitute those missing modules.
