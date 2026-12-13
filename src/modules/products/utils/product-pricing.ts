export type ProductPriceRow = {
  country_id: number
  base_price: string
  discount_percentage: number | null
  discount_end_at: string | null
  personalization_fee: string | null
}

export type VariantPriceRow = { country_id: number; price_override: string }

export type CountryPriceOption = {
  id: number
  code: string
  name: { ar: string; en: string }
  currency: { code: string; decimals: number }
  is_active: boolean
}

export const validMoney = (value: string, decimals: number) =>
  /^\d+(?:\.\d+)?$/.test(value) && (value.split('.')[1]?.length ?? 0) <= decimals

export function validatePriceRows<T extends ProductPriceRow | VariantPriceRow>(
  rows: T[],
  countries: CountryPriceOption[],
  kind: 'product' | 'variant',
  required = false
): T[] {
  if (kind === 'product' && required && rows.length === 0) throw new Error('At least one country price is required')
  if (new Set(rows.map((row) => row.country_id)).size !== rows.length) throw new Error('Country prices must be unique')
  for (const row of rows) {
    const country = countries.find(({ id }) => id === row.country_id)
    if (!country) throw new Error('Country price is unavailable')
    const amounts =
      'base_price' in row
        ? [row.base_price, row.personalization_fee].filter((value): value is string => value !== null)
        : [row.price_override]
    if (amounts.some((value) => !validMoney(value, country.currency.decimals)))
      throw new Error(`Invalid ${country.currency.code} amount`)
    if (
      'discount_percentage' in row &&
      row.discount_percentage !== null &&
      (!Number.isInteger(row.discount_percentage) || row.discount_percentage < 0 || row.discount_percentage > 100)
    )
      throw new Error('Invalid discount percentage')
  }
  return rows
}

export function priceRowsChanged<T extends ProductPriceRow | VariantPriceRow>(original: T[], next: T[]) {
  const sort = (rows: T[]) => [...rows].sort((a, b) => a.country_id - b.country_id)
  return JSON.stringify(sort(original)) !== JSON.stringify(sort(next))
}

export function productPricesToForm(rows: ProductPriceRow[]): ProductPriceRow[] {
  return rows.map((row) => {
    if (!row.discount_end_at) return { ...row, discount_end_at: null }
    const date = new Date(row.discount_end_at)
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    return { ...row, discount_end_at: local.toISOString().slice(0, 16) }
  })
}

export function productPricesToWrite(rows: ProductPriceRow[], originals: ProductPriceRow[] = []): ProductPriceRow[] {
  return rows.map((row) => {
    const original = originals.find((item) => item.country_id === Number(row.country_id))
    const originalFormDate = original ? productPricesToForm([original])[0].discount_end_at : null
    return {
      country_id: Number(row.country_id),
      base_price: String(row.base_price).trim(),
      discount_percentage:
        row.discount_percentage === null || String(row.discount_percentage) === ''
          ? null
          : Number(row.discount_percentage),
      discount_end_at:
        row.discount_end_at === originalFormDate && original
          ? original.discount_end_at
          : row.discount_end_at
            ? new Date(row.discount_end_at).toISOString()
            : null,
      personalization_fee:
        row.personalization_fee !== null && String(row.personalization_fee).trim()
          ? String(row.personalization_fee).trim()
          : null,
    }
  })
}

export function variantPricesToWrite(rows: VariantPriceRow[]): VariantPriceRow[] {
  return rows.map((row) => ({ country_id: Number(row.country_id), price_override: String(row.price_override).trim() }))
}
