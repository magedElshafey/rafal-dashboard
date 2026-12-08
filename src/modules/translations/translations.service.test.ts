import { beforeEach, expect, it, vi } from 'vitest'
const http = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
import { translationsService } from './translations.service'
const report = {
  success: true,
  data: {
    counts: [{ type: 'products', count: 34 }],
    records: [{ id: 4, type: 'products', title: 'Product', country_code: null, missing_fields: ['name.en'] }],
  },
  meta: { current_page: 2, last_page: 4, total: 34 },
}
beforeEach(() => vi.clearAllMocks())
it('uses backend counts and pagination without fetching all records', async () => {
  http.get.mockResolvedValue({ data: report })
  expect(await translationsService.missing(2, 'AE')).toEqual(report)
  expect(http.get).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ url: '/dashboard/translations/missing', query: { page: 2 }, countryCode: 'AE' })
  )
})
it('rejects another country and mismatched pagination', async () => {
  http.get.mockResolvedValue({
    data: {
      ...report,
      data: { ...report.data, records: [{ ...report.data.records[0], type: 'pages', country_code: 'SA' }] },
    },
  })
  await expect(translationsService.missing(2, 'AE')).rejects.toThrow('Translation scope mismatch')
  http.get.mockResolvedValue({ data: report })
  await expect(translationsService.missing(1, 'AE')).rejects.toThrow('Translation scope mismatch')
})
