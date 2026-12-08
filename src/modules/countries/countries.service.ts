import { z } from 'zod'
import { $http } from '@/utils/http'
import { countriesSchema } from './country-contract'

export async function listAssignableCountries(signal?: AbortSignal) {
  const { data } = await $http.get({
    url: '/dashboard/countries',
    signal,
    suppressErrorNotification: true,
    suppressForbiddenRedirect: true,
  })
  return z.object({ success: z.literal(true), data: countriesSchema }).parse(data).data
}
