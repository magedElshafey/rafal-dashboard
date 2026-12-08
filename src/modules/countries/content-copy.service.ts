import { z } from 'zod'
import { $http } from '@/utils/http'
import { countryCodeSchema } from './country-contract'
import { countryRequest } from './country-operation'

export const copyTypes = ['banners', 'pages', 'coupons', 'announcements'] as const
export type CopyType = (typeof copyTypes)[number]
export const contentCopyService = {
  async copy(type: CopyType, id: number, source: string, targets: string[]) {
    z.enum(copyTypes).parse(type)
    z.number().int().positive().parse(id)
    countryCodeSchema.parse(source)
    const codes = z.array(countryCodeSchema).min(1).parse(targets)
    if (new Set(codes).size !== codes.length || codes.includes(source)) throw new Error('Invalid copy targets')
    const response = await $http.post({
      url: `/dashboard/${type}/${id}/copy`,
      ...countryRequest(source),
      data: { target_country_codes: codes, conflict_policy: 'reject' },
      suppressSuccessNotification: true,
      suppressErrorNotification: true,
    })
    const result = z
      .object({
        success: z.literal(true),
        data: z.object({
          copies: z.array(
            z.object({
              id: z.number().int().positive(),
              country_code: countryCodeSchema,
              is_published: z.literal(false),
            })
          ),
        }),
      })
      .parse(response.data).data.copies
    if (
      result.length !== codes.length ||
      new Set(result.map((row) => row.id)).size !== codes.length ||
      new Set(result.map((row) => row.country_code)).size !== codes.length ||
      result.some((row) => row.id === id || !codes.includes(row.country_code))
    )
      throw new Error('Invalid independent copies')
    return result
  },
}
