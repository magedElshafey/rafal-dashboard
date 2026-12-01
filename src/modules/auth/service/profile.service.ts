import { z } from 'zod'
import { $http } from '@/utils/http'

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
  }),
})

export async function profileRequest(signal?: AbortSignal) {
  const response = await $http.get({
    url: '/dashboard/auth/profile',
    signal,
    suppressErrorNotification: true,
    suppressSuccessNotification: true,
  })
  return profileSchema.parse(response.data).data
}
