import { z } from 'zod'
import { $http } from '@/utils/http'
import { countryRequest } from '@/modules/countries/country-operation'
const text = z.object({ ar: z.string().trim().min(1), en: z.string() })
export const announcementInput = z.object({
  text,
  link_url: z.string().refine((value) => !value || /^\/(?!\/)[^\\]*$/.test(value) || /^https:\/\//.test(value)),
  is_active: z.boolean(),
})
export type AnnouncementInput = z.infer<typeof announcementInput>
const schema = announcementInput.extend({
  id: z.number().int().positive(),
  text: z.object({ ar: z.string(), en: z.string() }),
})
const envelope = z.object({ success: z.literal(true), data: schema })
export const announcementService = {
  async get(code: string, signal?: AbortSignal) {
    const response = await $http.get({
      url: '/dashboard/announcement',
      ...countryRequest(code),
      signal,
      suppressErrorNotification: true,
    })
    return envelope.extend({ data: schema.nullable() }).parse(response.data).data
  },
  async update(code: string, input: AnnouncementInput) {
    const response = await $http.put({
      url: '/dashboard/announcement',
      ...countryRequest(code),
      data: announcementInput.parse(input),
      suppressErrorNotification: true,
      suppressSuccessNotification: true,
    })
    return envelope.parse(response.data).data
  },
}
