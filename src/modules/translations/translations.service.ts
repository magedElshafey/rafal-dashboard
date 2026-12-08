import { z } from 'zod'
import { $http } from '@/utils/http'
import { countryRequest } from '@/modules/countries/country-operation'
import { countryCodeSchema } from '@/modules/countries/country-contract'

export const translationType = z.enum([
  'products',
  'categories',
  'banners',
  'pages',
  'coupons',
  'shipping-methods',
  'announcements',
  'templates',
])
const recordSchema = z.object({
  id: z.number().int().positive(),
  type: translationType,
  title: z.string(),
  country_code: countryCodeSchema.nullable(),
  missing_fields: z.array(z.string()),
})
export type TranslationRecord = z.infer<typeof recordSchema>
const reportSchema = z.object({
  success: z.literal(true),
  data: z.object({
    counts: z.array(z.object({ type: translationType, count: z.number().int().nonnegative() })),
    records: z.array(recordSchema),
  }),
  meta: z.object({
    current_page: z.number().int().positive(),
    last_page: z.number().int().positive(),
    total: z.number().int().nonnegative(),
  }),
})
export const translationsService = {
  async missing(page: number, countryCode?: string, signal?: AbortSignal) {
    const response = await $http.get({
      url: '/dashboard/translations/missing',
      query: { page },
      signal,
      ...countryRequest(countryCode),
      suppressErrorNotification: true,
      suppressForbiddenRedirect: true,
    })
    const report = reportSchema.parse(response.data)
    if (
      report.meta.current_page !== page ||
      report.data.records.some((row) => row.country_code !== null && row.country_code !== (countryCode ?? 'SA'))
    )
      throw new Error('Translation scope mismatch')
    return report
  },
}
