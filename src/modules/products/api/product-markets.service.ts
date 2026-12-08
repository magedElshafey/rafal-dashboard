import { z } from 'zod'
import { $http } from '@/utils/http'
import { countryCodeSchema, countrySchema } from '@/modules/countries/country-contract'

export const availabilitySchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('all') }),
  z.object({ mode: z.literal('specific'), country_codes: z.array(countryCodeSchema).min(1) }),
])
export type ProductAvailability = z.infer<typeof availabilitySchema>
const decimal = z.string().regex(/^\d{1,14}(?:\.\d{1,6})?$/)
export const offerSchema = z.object({
  country: countrySchema,
  variant_id: z.number().int().positive().nullable(),
  variant_sku: z.string().nullable(),
  state: z.enum(['available', 'disabled', 'missing_price', 'unsupported_rule']),
  odoo_net_price: decimal.nullable(),
  regular_price: decimal.nullable(),
  sale_price: decimal.nullable(),
  sale_expires_at: z.string().nullable(),
  synced_at: z.string().nullable(),
  warning: z.string().nullable().optional(),
})
export type MarketOffer = z.infer<typeof offerSchema>
export type SalePrice = { sale_price: string | null; sale_expires_at: string | null }
const root = (id: number) => `/dashboard/products/${id}`
const quiet = { suppressErrorNotification: true, suppressSuccessNotification: true, suppressForbiddenRedirect: true }
const envelope = <T extends z.ZodTypeAny>(data: T) => z.object({ success: z.literal(true), data })

export function validateSalePrice(price: string, regular: string | null, decimals: number) {
  const parsed = decimal.safeParse(price)
  return parsed.success && regular !== null && (price.split('.')[1]?.length ?? 0) <= decimals &&
    Number(price) < Number(regular)
}

export const productMarketsService = {
  async availability(id: number, signal?: AbortSignal) {
    const { data } = await $http.get({ ...quiet, url: `${root(id)}/country-availability`, signal })
    return envelope(availabilitySchema).parse(data).data
  },
  async updateAvailability(id: number, value: ProductAvailability) {
    const { data } = await $http.put({ ...quiet, url: `${root(id)}/country-availability`, data: availabilitySchema.parse(value) })
    return envelope(availabilitySchema).parse(data).data
  },
  async pricing(id: number, signal?: AbortSignal) {
    const { data } = await $http.get({ ...quiet, url: `${root(id)}/country-prices`, signal })
    const rows = envelope(z.array(offerSchema)).parse(data).data
    if (new Set(rows.map(({ country, variant_id }) => `${country.code}:${variant_id}`)).size !== rows.length)
      throw new Error('Duplicate country offer')
    return rows
  },
  async sale(id: number, variantId: number | null, countryCode: string, sale: SalePrice) {
    const path = variantId === null ? root(id) : `${root(id)}/variants/${variantId}`
    const { data } = await $http.put({ ...quiet, url: `${path}/country-sale-price`, countryCode, data: sale })
    z.object({ success: z.literal(true) }).parse(data)
  },
}
