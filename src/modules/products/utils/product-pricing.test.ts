import { expect, it } from 'vitest'
import {
  priceRowsChanged,
  productPricesToForm,
  productPricesToWrite,
  validatePriceRows,
  variantPricesToWrite,
} from './product-pricing'

const countries = [
  {
    id: 1,
    code: 'SA',
    name: { ar: 'السعودية', en: 'Saudi Arabia' },
    currency: { code: 'SAR', decimals: 2 },
    is_active: true,
  },
  { id: 2, code: 'AE', name: { ar: 'الإمارات', en: 'UAE' }, currency: { code: 'AED', decimals: 2 }, is_active: true },
  { id: 3, code: 'KW', name: { ar: 'الكويت', en: 'Kuwait' }, currency: { code: 'KWD', decimals: 3 }, is_active: false },
]
const rows = [
  { country_id: 1, base_price: '140.00', discount_percentage: 10, discount_end_at: null, personalization_fee: '20.00' },
  { country_id: 2, base_price: '150.00', discount_percentage: null, discount_end_at: null, personalization_fee: null },
  {
    country_id: 3,
    base_price: '12.500',
    discount_percentage: null,
    discount_end_at: null,
    personalization_fee: '1.250',
  },
]

it('preserves all country rows and decimal strings, including inactive KW and three decimals', () => {
  const changed = rows.map((row) => (row.country_id === 1 ? { ...row, base_price: '145.00' } : row))
  expect(validatePriceRows(changed, countries, 'product')).toEqual(changed)
  expect(productPricesToWrite(productPricesToForm(changed))).toEqual(changed)
  expect(changed[1]).toEqual(rows[1])
  expect(changed[2]).toEqual(rows[2])
  expect(() => validatePriceRows([{ ...rows[2], base_price: '12.5000' }], countries, 'product')).toThrow()
  expect(() => validatePriceRows([], countries, 'product', true)).toThrow()
  expect(validatePriceRows([], countries, 'product')).toEqual([])
})

it('omits unchanged pricing and submits the full intended set when a row changes', () => {
  expect(priceRowsChanged(rows, productPricesToWrite(productPricesToForm(rows)))).toBe(false)
  expect(priceRowsChanged(rows, [{ ...rows[0], base_price: '145.00' }, ...rows.slice(1)])).toBe(true)
  const variants = [
    { country_id: 1, price_override: '160.00' },
    { country_id: 3, price_override: '14.125' },
  ]
  expect(priceRowsChanged(variants, variantPricesToWrite(variants))).toBe(false)
  expect(validatePriceRows(variantPricesToWrite(variants), countries, 'variant')).toEqual(variants)
  expect(() => validatePriceRows([{ country_id: 3, price_override: '14.1250' }], countries, 'variant')).toThrow()
})

it('preserves an untouched discount timestamp when pricing is unchanged or another amount changes', () => {
  const original = [{ ...rows[0], discount_end_at: '2026-12-31T20:00:37+03:00' }, rows[1]]
  const form = productPricesToForm(original)
  const unchanged = productPricesToWrite(form, original)
  expect(priceRowsChanged(original, unchanged)).toBe(false)
  expect(unchanged[0].discount_end_at).toBe(original[0].discount_end_at)

  const edited = productPricesToWrite([{ ...form[0], base_price: '145.00' }, form[1]], original)
  expect(priceRowsChanged(original, edited)).toBe(true)
  expect(edited[0].discount_end_at).toBe(original[0].discount_end_at)
  expect(edited[1]).toEqual(original[1])
})
