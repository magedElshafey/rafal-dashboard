import { expect, it, vi } from 'vitest'
const http = vi.hoisted(() => ({ put: vi.fn(), get: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
import { announcementInput, announcementService } from './announcement.service'
it('represents a country without an announcement as an empty draft instead of inventing a record', async () => {
  http.get.mockResolvedValue({ data: { success: true, data: null } })
  expect(await announcementService.get('AE')).toBeNull()
})
it('requires Arabic, allows absent English, and scopes visibility updates', async () => {
  const value = { text: { ar: 'Announcement', en: '' }, link_url: '/products', is_active: false }
  expect(announcementInput.safeParse(value).success).toBe(true)
  expect(announcementInput.safeParse({ ...value, text: { ar: '', en: 'English' } }).success).toBe(false)
  expect(announcementInput.safeParse({ ...value, link_url: 'javascript:alert(1)' }).success).toBe(false)
  http.put.mockResolvedValue({ data: { success: true, data: { ...value, id: 3 } } })
  await announcementService.update('AE', value)
  expect(http.put).toHaveBeenCalledWith(
    expect.objectContaining({ url: '/dashboard/announcement', countryCode: 'AE', data: value })
  )
})
