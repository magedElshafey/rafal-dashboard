// The Laravel EPIC-12 guide v1.0 does not implement these historical dashboard routes.
// Keep the existing feature code for the pending product decisions, but never send its
// requests to the real API (where a silent country fallback would be especially unsafe).
const unsupportedPaths = [
  /^\/dashboard\/countries\/supported$/,
  /^\/dashboard\/countries\/[A-Z]{2}(?:\/(?:launch-checklist|launch|pause|resume|contact-details))?$/,
  /^\/dashboard\/(?:banners|categories|pages|coupons|shipping-methods)\/\d+\/copy$/,
  /^\/dashboard\/(?:announcement|translations\/missing)$/,
  /^\/dashboard\/products\/\d+(?:\/variants\/\d+)?\/(?:country-availability|country-prices|country-sale-price|seo)$/,
]
export function assertSupportedLaravelRequest(url: string, method: string) {
  const path = url.split(/[?#]/, 1)[0]
  if (unsupportedPaths.some((pattern) => pattern.test(path))) {
    throw new Error(`Dashboard operation unavailable in the current Laravel API: ${method.toUpperCase()} ${path}`)
  }
}
