import { z } from 'zod'
import { $http } from '@/utils/http'
import { countryCodeSchema } from './country-contract'
import { countryRequest } from './country-operation'

export const countryContactInput = z.object({
  email: z.string().trim().email(),
  phone: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{1,14}$/),
})
export type CountryContact = z.infer<typeof countryContactInput>
const response = z.object({
  success: z.literal(true),
  data: z.object({ country_code: countryCodeSchema, email: z.string(), phone: z.string() }),
})
function parse(value: unknown, code: string) {
  const result = response.parse(value).data
  if (result.country_code !== code) throw new Error('Country identity mismatch')
  return { email: result.email, phone: result.phone }
}
const options = { suppressErrorNotification: true, suppressSuccessNotification: true }
export const countryContactService = {
  async get(code: string, signal?: AbortSignal) {
    const { data } = await $http.get({
      ...options,
      ...countryRequest(code),
      url: `/dashboard/countries/${countryCodeSchema.parse(code)}/contact-details`,
      signal,
    })
    return parse(data, code)
  },
  async update(code: string, value: CountryContact) {
    const { data } = await $http.put({
      ...options,
      ...countryRequest(code),
      url: `/dashboard/countries/${countryCodeSchema.parse(code)}/contact-details`,
      data: countryContactInput.parse(value),
    })
    return parse(data, code)
  },
}
