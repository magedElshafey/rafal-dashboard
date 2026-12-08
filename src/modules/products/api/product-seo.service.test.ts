import { expect, it, vi } from 'vitest'
const http = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
import { productSeoService } from './product-seo.service'
it('preserves bilingual shared SEO without a country header', async () => {
  const seo = { meta_title: { ar: 'عنوان', en: 'Title' }, meta_description: { ar: 'وصف', en: '' } }
  http.put.mockResolvedValue({ data: { success: true, data: { product_id: 9, ...seo } } })
  expect(await productSeoService.update(9, seo)).toEqual(seo)
  expect(http.put.mock.calls[0][0]).not.toHaveProperty('countryCode')
  expect(http.put.mock.calls[0][0].data).toEqual(seo)
  http.get.mockResolvedValue({ data: { success: true, data: { product_id: 10, ...seo } } })
  await expect(productSeoService.get(9)).rejects.toThrow('identity')
})
