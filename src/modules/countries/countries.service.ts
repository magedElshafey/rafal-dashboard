import { z } from 'zod'
import { $http } from '@/utils/http'
import { countriesSchema } from './country-contract'
import type { Country } from './country-contract'

export async function listAssignableCountries(signal?: AbortSignal) {
  const { data } = await $http.get({
    url: '/dashboard/countries',
    signal,
    suppressErrorNotification: true,
    suppressForbiddenRedirect: true,
  })
  return z.object({ success: z.literal(true), data: countriesSchema }).parse(data).data
}

type PublicCountry = {
  code: string
  name: string
  currency: { code: string; decimals: number }
  dial_code: string
  default_locale: 'ar' | 'en'
  locales: Array<'ar' | 'en'>
  is_default: boolean
}

export async function listSelectableCountries(signal?: AbortSignal): Promise<Country[]> {
  const response = await $http.get<{ success: boolean; data: PublicCountry[] }>({
    url: '/countries',
    signal,
    suppressErrorNotification: true,
  })
  if (response.data.success !== true || !Array.isArray(response.data.data))
    throw new Error('Country directory unavailable')
  return response.data.data.map((row) => ({
    code: row.code,
    name: { ar: row.name, en: row.name },
    currency: row.currency.code,
    currency_decimals: row.currency.decimals,
    dial_code: row.dial_code,
    status: 'live' as const,
    is_main: row.is_default,
    vat_rate: null,
    languages: row.locales,
  }))
}
