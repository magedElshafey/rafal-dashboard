import { z } from 'zod'
import { $http } from '@/utils/http'
import { countryProfileSchema } from '@/modules/countries/country-contract'
import { returnAccessSchema } from '@/modules/return-requests/schemas/partial-return.schema'

const profileSchema = z.object({
  success: z.literal(true),
  data: z.object({
    admin: z.object({
      id: z.number().int().positive(),
      name: z.string(),
      email: z.string(),
      roles: z.array(z.string()).optional(),
    }),
    roles: z.unknown(),
    permissions: z.unknown(),
    return_access: returnAccessSchema.optional(),
    ...countryProfileSchema.partial().shape,
  }),
})

export async function profileRequest(signal?: AbortSignal) {
  const response = await $http.get({
    url: '/dashboard/auth/profile',
    signal,
    suppressErrorNotification: true,
    suppressSuccessNotification: true,
  })
  const profile = profileSchema.parse(response.data).data
  if (
    profile.country_access !== undefined ||
    profile.assigned_countries !== undefined ||
    profile.default_country_code !== undefined
  )
    countryProfileSchema.parse(profile)
  return profile
}
