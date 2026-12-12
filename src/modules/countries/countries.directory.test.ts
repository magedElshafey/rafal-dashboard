import { expect, it, vi } from 'vitest'
import { listSelectableCountries } from './countries.service'

const get = vi.hoisted(() => vi.fn())
vi.mock('@/utils/http', () => ({ $http: { get } }))

it('maps the Laravel public active-country directory for URL selection', async () => {
  get.mockResolvedValue({ data: { success: true, data: [{
    code: 'SA', name: 'Saudi Arabia', currency: { code: 'SAR', symbol: 'SAR', decimals: 2 },
    dial_code: '966', default_locale: 'ar', locales: ['ar', 'en'], is_default: true,
  }] } })
  expect(await listSelectableCountries()).toEqual([expect.objectContaining({
    code: 'SA', name: { ar: 'Saudi Arabia', en: 'Saudi Arabia' }, currency: 'SAR', is_main: true,
  })])
  expect(get.mock.calls[0][0].url).toBe('/countries')
})
