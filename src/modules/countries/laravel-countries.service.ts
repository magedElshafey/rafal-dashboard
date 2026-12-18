import { z } from 'zod'
import { $http } from '@/utils/http'

const currencyDecimals: Record<string, number> = {
  SAR: 2,
  AED: 2,
  KWD: 3,
  BHD: 3,
  OMR: 3,
  QAR: 2,
  JOD: 3,
  EGP: 2,
}

const money = z.string().regex(/^\d+(?:\.\d+)?$/)
const fields = z.object({
  code: z.string().regex(/^[A-Z]{2}$/),
  name: z.object({ ar: z.string().trim().min(1), en: z.string().trim().min(1) }),
  currency_code: z.enum(['SAR', 'AED', 'KWD', 'BHD', 'OMR', 'QAR', 'JOD', 'EGP']),
  dial_code: z.string().regex(/^\d{1,4}$/),
  timezone: z.string().min(1),
  default_locale: z.enum(['ar', 'en']),
  vat_rate: z.number().min(0).max(100),
  free_shipping_enabled: z.boolean(),
  cod_enabled: z.boolean().optional(),
  cod_fee: money.optional(),
  cod_max_order_amount: money.nullable().optional(),
  free_shipping_threshold: money.nullable(),
  gift_wrap_enabled: z.boolean(),
  gift_wrap_fee: money.nullable(),
  affiliate_min_payout: money,
  is_active: z.boolean(),
  is_default: z.boolean(),
  sort_order: z.number().int().min(0),
})

export type CountryWrite = z.infer<typeof fields>
type CountryRead = Omit<CountryWrite, 'currency_code' | 'vat_rate'> & {
  id: number
  currency: { code: CountryWrite['currency_code']; symbol: string; decimals: number }
  vat_rate: string
  created_at?: string
  updated_at?: string
}
export type LaravelCountry = CountryWrite & Pick<CountryRead, 'id' | 'currency' | 'created_at' | 'updated_at'>

const mapCountry = (country: CountryRead): LaravelCountry => ({
  ...country,
  currency_code: country.currency.code,
  vat_rate: Number(country.vat_rate),
})

export function validateCountryWrite(input: CountryWrite, original?: LaravelCountry) {
  const value = fields.parse(input)
  if (original && (value.code !== original.code || value.currency_code !== original.currency_code)) {
    throw new Error('Country code and currency cannot be changed')
  }
  if (original?.is_default && !value.is_active) throw new Error('Default country cannot be deactivated')
  if (value.is_default && !value.is_active) throw new Error('Default country must be active')
  const decimals = currencyDecimals[value.currency_code]
  for (const amount of [
    value.free_shipping_threshold,
    value.gift_wrap_fee,
    value.affiliate_min_payout,
    value.cod_fee,
    value.cod_max_order_amount,
  ]) {
    if (amount != null && (amount.split('.')[1]?.length ?? 0) > decimals) {
      throw new Error('Amount has too many currency decimals')
    }
  }
  return value
}

const options = { suppressErrorNotification: true, suppressSuccessNotification: true, suppressForbiddenRedirect: true }
const root = '/dashboard/countries'
const path = (id: number) => `${root}/${z.number().int().positive().parse(id)}`
export const laravelCountriesService = {
  async list(signal?: AbortSignal) {
    const response = await $http.get<{ success: boolean; data: CountryRead[] }>({ ...options, url: root, signal })
    if (response.data.success !== true || !Array.isArray(response.data.data))
      throw new Error('Country list unavailable')
    return response.data.data.map(mapCountry)
  },
  async detail(id: number, signal?: AbortSignal) {
    const response = await $http.get<{ success: boolean; data: CountryRead }>({ ...options, url: path(id), signal })
    if (response.data.success !== true || !response.data.data) throw new Error('Country unavailable')
    const country = mapCountry(response.data.data)
    if (country.id !== id) throw new Error('Country identity mismatch')
    return country
  },
  async create(input: CountryWrite) {
    const {
      cod_enabled: _codEnabled,
      cod_fee: _codFee,
      cod_max_order_amount: _codMaximum,
      ...createFields
    } = validateCountryWrite(input)
    const response = await $http.post<{ success: boolean; data: CountryRead }>({
      ...options,
      url: root,
      data: createFields,
    })
    if (response.data.success !== true || !response.data.data) throw new Error('Country unavailable')
    return mapCountry(response.data.data)
  },
  async update(id: number, input: CountryWrite, original: LaravelCountry) {
    const response = await $http.put<{ success: boolean; data: CountryRead }>({
      ...options,
      url: path(id),
      data: validateCountryWrite(input, original),
    })
    if (response.data.success !== true || !response.data.data) throw new Error('Country unavailable')
    const country = mapCountry(response.data.data)
    if (country.id !== id) throw new Error('Country identity mismatch')
    return country
  },
  async delete(id: number) {
    const response = await $http.delete({ ...options, url: path(id) })
    z.object({ success: z.literal(true) }).parse(response.data)
  },
}
