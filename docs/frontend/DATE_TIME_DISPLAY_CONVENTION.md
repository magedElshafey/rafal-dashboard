# Dashboard date and time display

The Dashboard uses `src/utils/date/date.helpers.ts` and native `Intl.DateTimeFormat`. This extends the existing helper instead of adding a library or a second formatting system. `src/utils/formatDate.ts` re-exports the canonical date formatter for compatibility; its API-specific function remains unchanged.

## Display API

```tsx
import { useTranslation } from 'react-i18next'
import { formatDate, formatDateTime, formatTime } from '@/utils/date/date.helpers'

function SavedAt({ value }: { value: string | null }) {
  const { t } = useTranslation() // Subscribe to language changes.
  return <bdi>{formatDateTime(value) || t('orders.unavailable')}</bdi>
}

formatDate('2026-11-26') // Nov 26, 2026 / ٢٦ نوفمبر ٢٠٢٦
formatDateTime('2026-11-26T17:46:46+03:00') // Nov 26, 2026, 5:46 PM / ٢٦ نوفمبر ٢٠٢٦، ٥:٤٦ م
formatTime('2026-11-26T17:46:46+03:00') // 5:46 PM / ٥:٤٦ م
```

The input type remains `string | number | Date | null | undefined`. Existing explicit `{ locale: resolveAppLocale(i18n.language) }` calls remain supported. Without an override, formatting reads the active i18next singleton on each call. Components must subscribe with `useTranslation()` so they rerender on language changes. Do not memoize formatted strings without the language dependency. Use `bdi` or the existing date direction attributes where isolation is needed; do not force English direction onto Arabic output.

Both languages use the Gregorian calendar. English uses US ordering and uppercase AM/PM; Arabic uses Arabic month names and digits. The default medium date uses explicit Intl year/month/day options because Arabic `dateStyle: 'medium'` can produce a numeric month. Existing specialized variants remain available; new screens should normally use the three functions above.

## Timezone and date semantics

- `DASHBOARD_TIME_ZONE = 'Asia/Riyadh'` is the centralized display timezone. No prior business timezone configuration was found. **Riyadh is the requested default assumption, pending product confirmation.** It is not the browser timezone.
- ISO timestamps with `Z` or numeric offsets represent instants and convert to the business timezone. Explicit `timeZone` overrides are supported for deliberately labeled alternate-zone displays.
- `YYYY-MM-DD` represents a calendar date. It is validated and displayed without conversion, even when a timezone override is supplied. `formatDateTime` displays only the date for such inputs; `formatTime` returns an empty string rather than inventing a time.
- Unzoned `YYYY-MM-DDTHH:mm[:ss]` and space-separated equivalents retain their wall-clock fields without assuming a browser timezone. They are not treated as verified instants. Backends should supply offsets for instants; this display rule does not convert API payloads.
- `Date` objects represent instants. A calendar picker instead formats `formatDateInputValue(selectedDate)` so the user's local calendar selection cannot shift days. Picker state, callbacks and URL values remain untouched.
- Existing numeric-input seconds/milliseconds interpretation remains unchanged. Prefer explicit ISO strings or `Date` objects for new callers.

## Missing and invalid values

Display formatters return `''` for null, undefined, empty strings and invalid values. Consumers retain their existing translated unavailable label or neutral em-dash placeholder. Invalid calendar dates (including rollover dates such as February 30), invalid clock fields and unsupported strings are not coerced to another date or to today.

Missing and malformed inputs have separate regression cases. Formatting does not sanitize response objects or suppress service validation errors: the original value remains in the model, and schema/parser failures still reach the query error boundary. Do not use a display formatter to validate an API response or persist a repaired date. No input values are logged.

## Coverage and exclusions

The existing shared-helper consumers now inherit the convention: Orders (lists, detail metadata, payment, status history and loyalty), Customers (profile, access metadata and order history), Products, Categories, Blogs, Reviews, Store Ratings, Static Pages, Contact Messages, Return Requests, Inventory, Loyalty and Affiliates (lists, profile and financial history).

Explicit migrations cover Affiliate application decision/customer dates, Affiliate payout transfer dates, Banner schedule labels, Testimonial updated timestamps, the shared Today label and DatePicker trigger labels. Application/affiliate navigation, authorization and operational gates are unchanged.

DashboardCard and responsive table/fact components remain semantic containers; callers choose date versus datetime. Staff/auth and other CRUD screens were searched for date rendering; no new metadata fields were added merely to introduce a formatter.

Intentionally excluded: API/input serializers, native date/datetime input values, query parameters, date comparisons, sorting, coupon/banner schedule-state calculations, CSV exports, durations/countdowns and numeric charts. Calendar month/weekday/day-grid labels remain calendar-specific Intl/React Day Picker presentation; they do not render backend instants. Raw ISO values may remain in semantic `time[datetime]` attributes, never as visible timestamp text.

## Verification and handoff

The added tests cover literal EN/AR output, live language switching, shared table/detail/card displays, Today and picker labels, UTC/offset conversion, calendar-day boundaries, date-only fields, invalid versus missing input, and unchanged serialization/sort values. Existing date-filter and service tests check raw request boundaries.

Executed December 1, 2026:

- Date helper, shared display and DatePickerFilter suites: **25/25 passed separately under both `TZ=Pacific/Honolulu` and `TZ=Asia/Tokyo`**. Remaining-time helper suite: 12/12 passed in the initial scoped run.
- Direct-consumer module run (Affiliates, Orders, Customers, Products, Return Requests, Loyalty, Categories, Blogs, Contact Messages, Reviews, Store Ratings, Static Pages, Inventory, Testimonials and Banners): **1,641 passed; 21 failed out of 1,662**. Includes request/filter, API payload, export, permissions and mutation regressions; no live requests were made.
- All nine failing suites were rerun with the changed implementation files loaded from the pre-change Git index via a temporary Vite loader (without overwriting the working tree). Baseline: **123 passed; the same 21 test names failed**. The temporary config was removed. These are existing failures, not a green full-suite claim.
- Existing failures: Blogs forms (6 validation feedback); Inventory Quick Stocktake (1 validation feedback); Products create/edit/deletion (6 validation/conflict feedback); Static Page forms (1 slug feedback); Store Ratings service/moderation (4 request/message expectations); Testimonials (3 mutation feedback).
- `tsc -b --pretty false`: passed. Changed-file ESLint with `--max-warnings=0`: passed. Changed-file Prettier: passed.
- Production `vite build` (after TypeScript): passed, 3,638 modules transformed. Vite reported chunks above 500 kB; bundle splitting is outside this presentation change.

Real-browser visual acceptance remains required: switch EN/AR while viewing an order, Affiliate application, banner and testimonial list; check mobile/RTL layout, midnight-crossing timestamps and unchanged date filters. This work does not include live API mutations, commits, pushes or deployment.
