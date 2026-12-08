import { beforeEach, expect, it, vi } from 'vitest'
const http = vi.hoisted(() => ({ post: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
import { contentCopyService } from './content-copy.service'
beforeEach(() => vi.clearAllMocks())
it('keeps unavailable-product copies as independent drafts and validates warning ownership', async () => {
  const copies = [{ id: 20, country_code: 'AE', is_published: false }]
  const warning = { record_id: 20, country_code: 'AE', code: 'linked_product_unavailable' }
  http.post.mockResolvedValue({ data: { success: true, data: { copies, warnings: [warning] } } })
  expect(await contentCopyService.copy('banners', 1, 'SA', ['AE'])).toEqual([{ ...copies[0], warnings: [warning] }])
  http.post.mockResolvedValue({
    data: { success: true, data: { copies, warnings: [{ ...warning, country_code: 'SA' }] } },
  })
  await expect(contentCopyService.copy('banners', 1, 'SA', ['AE'])).rejects.toThrow()
})
it('requests atomic draft copies in the source country without client-side creates', async () => {
  const copies = [
    { id: 20, country_code: 'AE', is_published: false },
    { id: 21, country_code: 'KW', is_published: false },
  ]
  http.post.mockResolvedValue({ data: { success: true, data: { copies } } })
  expect(await contentCopyService.copy('banners', 1, 'SA', ['AE', 'KW'])).toEqual(copies)
  expect(http.post).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      url: '/dashboard/banners/1/copy',
      countryCode: 'SA',
      data: { target_country_codes: ['AE', 'KW'], conflict_policy: 'reject' },
    })
  )
})
it.each([{ targets: ['SA'] }, { targets: ['AE', 'AE'] }, { targets: [] }])(
  'rejects invalid targets %j before HTTP',
  async ({ targets }) => {
    await expect(contentCopyService.copy('pages', 1, 'SA', targets)).rejects.toThrow()
    expect(http.post).not.toHaveBeenCalled()
  }
)
it.each([
  { copies: [{ id: 1, country_code: 'AE', is_published: false }] },
  { copies: [{ id: 2, country_code: 'AE', is_published: true }] },
  { copies: [{ id: 2, country_code: 'SA', is_published: false }] },
  { copies: [] },
])('rejects a non-independent, published, wrong-country or missing copy %j', async ({ copies }) => {
  http.post.mockResolvedValue({ data: { success: true, data: { copies } } })
  await expect(contentCopyService.copy('pages', 1, 'SA', ['AE'])).rejects.toThrow()
})
