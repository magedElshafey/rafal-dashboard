import { beforeEach, expect, it, vi } from 'vitest'
import {
  laravelCountriesService as service,
  validateCountryWrite,
  type CountryWrite,
  type LaravelCountry,
} from './laravel-countries.service'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))

const country: LaravelCountry = {
  id: 3,
  code: 'KW',
  name: { ar: 'الكويت', en: 'Kuwait' },
  currency_code: 'KWD',
  currency: { code: 'KWD', symbol: 'KWD', decimals: 3 },
  dial_code: '965',
  timezone: 'Asia/Kuwait',
  default_locale: 'ar',
  vat_rate: 0,
  free_shipping_enabled: false,
  cod_enabled: false,
  cod_fee: '0.000',
  cod_max_order_amount: null,
  free_shipping_threshold: null,
  gift_wrap_enabled: true,
  gift_wrap_fee: '1.250',
  affiliate_min_payout: '10.000',
  is_active: false,
  is_default: false,
  sort_order: 3,
}
const input: CountryWrite = (({ id: _id, currency: _currency, ...fields }) => fields)(country)
const { currency_code: _currencyCode, vat_rate: _vatRate, ...countryResponseFields } = country
const countryResponse = { ...countryResponseFields, vat_rate: '0.00' }

beforeEach(() => Object.values(http).forEach((method) => method.mockReset()))

it('uses numeric detail and CRUD paths with the documented fields', async () => {
  http.get.mockResolvedValue({ data: { success: true, data: countryResponse } })
  http.post.mockResolvedValue({ data: { success: true, data: countryResponse } })
  http.put.mockResolvedValue({ data: { success: true, data: countryResponse } })
  http.delete.mockResolvedValue({ data: { success: true } })
  expect(await service.detail(3)).toEqual(country)
  expect(await service.create(input)).toEqual(country)
  expect(await service.update(3, input, country)).toEqual(country)
  await service.delete(3)
  expect(http.get.mock.calls[0][0].url).toBe('/dashboard/countries/3')
  const { cod_enabled: _enabled, cod_fee: _fee, cod_max_order_amount: _maximum, ...createInput } = input
  expect(http.post.mock.calls[0][0].data).toEqual(createInput)
  expect(http.put.mock.calls[0][0].data).toMatchObject({
    cod_enabled: false,
    cod_fee: '0.000',
    cod_max_order_amount: null,
  })
  expect(http.put.mock.calls[0][0].url).toBe('/dashboard/countries/3')
  expect(http.delete.mock.calls[0][0].url).toBe('/dashboard/countries/3')
})

it('keeps COD values while disabled, accepts a cleared maximum, and enforces market precision', () => {
  expect(
    validateCountryWrite({ ...input, cod_enabled: false, cod_fee: '0', cod_max_order_amount: null })
  ).toMatchObject({ cod_enabled: false, cod_fee: '0', cod_max_order_amount: null })
  expect(validateCountryWrite({ ...input, cod_fee: '1.250' }).cod_fee).toBe('1.250')
  expect(() => validateCountryWrite({ ...input, cod_fee: '1.2500' })).toThrow()
  expect(() => validateCountryWrite({ ...input, currency_code: 'SAR', cod_fee: '1.250' })).toThrow()
  expect(() => validateCountryWrite({ ...input, currency_code: 'AED', cod_fee: '1.250' })).toThrow()
})

it('keeps country data usable when COD fields are unavailable without inventing writes', async () => {
  const { cod_enabled: _enabled, cod_fee: _fee, cod_max_order_amount: _maximum, ...withoutCod } = countryResponse
  http.get
    .mockResolvedValueOnce({ data: { success: true, data: [withoutCod] } })
    .mockResolvedValueOnce({ data: { success: true, data: withoutCod } })
  http.post.mockResolvedValue({ data: { success: true, data: withoutCod } })
  http.put.mockResolvedValue({ data: { success: true, data: withoutCod } })
  expect((await service.list())[0]).not.toHaveProperty('cod_enabled')
  expect(await service.detail(3)).not.toHaveProperty('cod_enabled')
  expect(await service.create(input)).not.toHaveProperty('cod_fee')
  const {
    cod_enabled: _writeEnabled,
    cod_fee: _writeFee,
    cod_max_order_amount: _writeMaximum,
    ...unrelatedWrite
  } = input
  await service.update(3, unrelatedWrite, country)
  expect(http.put.mock.calls[0][0].data).not.toHaveProperty('cod_enabled')
  expect(http.put.mock.calls[0][0].data).not.toHaveProperty('cod_fee')
  expect(http.put.mock.calls[0][0].data).not.toHaveProperty('cod_max_order_amount')
})

it('maps actual SA, AE and KW read responses without currency_code or numeric VAT', async () => {
  const responses = [
    {
      ...countryResponse,
      id: 1,
      code: 'SA',
      currency: { code: 'SAR', symbol: 'ر.س', decimals: 2 },
      vat_rate: '15.00',
      free_shipping_threshold: null,
      gift_wrap_fee: '12.50',
    },
    {
      ...countryResponse,
      id: 2,
      code: 'AE',
      currency: { code: 'AED', symbol: 'د.إ', decimals: 2 },
      vat_rate: '5.00',
      free_shipping_threshold: '150.00',
      gift_wrap_fee: null,
    },
    {
      ...countryResponse,
      id: 3,
      code: 'KW',
      currency: { code: 'KWD', symbol: 'د.ك', decimals: 3 },
      vat_rate: '0.00',
      free_shipping_threshold: null,
      gift_wrap_fee: '1.250',
      affiliate_min_payout: '10.000',
    },
  ]
  http.get.mockResolvedValue({ data: { success: true, data: responses } })
  const result = await service.list()
  expect(result.map(({ currency_code, vat_rate }) => ({ currency_code, vat_rate }))).toEqual([
    { currency_code: 'SAR', vat_rate: 15 },
    { currency_code: 'AED', vat_rate: 5 },
    { currency_code: 'KWD', vat_rate: 0 },
  ])
  expect(result[0].free_shipping_threshold).toBeNull()
  expect(result[1].gift_wrap_fee).toBeNull()
  expect(result[2].gift_wrap_fee).toBe('1.250')
  expect(result[2].affiliate_min_payout).toBe('10.000')
})

it('validates currency precision, immutability and default protection', () => {
  expect(validateCountryWrite(input).gift_wrap_fee).toBe('1.250')
  expect(() => validateCountryWrite({ ...input, gift_wrap_fee: '1.2500' })).toThrow()
  expect(() => validateCountryWrite({ ...input, currency_code: 'SAR' }, country)).toThrow()
  expect(() => validateCountryWrite({ ...input, is_active: false }, { ...country, is_default: true })).toThrow()
})
