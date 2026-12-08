import { beforeEach, expect, it, vi } from 'vitest'
const http = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
import { countryContactService, countryContactInput } from './country-contact.service'
beforeEach(() => vi.clearAllMocks())
it('writes only the explicit country and validates international contact details', async () => {
  http.put.mockResolvedValue({
    data: { success: true, data: { country_code: 'AE', email: 'help@example.test', phone: '+971501234567' } },
  })
  await countryContactService.update('AE', { email: 'help@example.test', phone: '+971501234567' })
  expect(http.put).toHaveBeenCalledWith(
    expect.objectContaining({
      url: '/dashboard/countries/AE/contact-details',
      countryCode: 'AE',
      data: { email: 'help@example.test', phone: '+971501234567' },
    })
  )
  expect(countryContactInput.safeParse({ email: 'bad', phone: '0501234567' }).success).toBe(false)
})
it('rejects wrong-country read responses', async () => {
  http.get.mockResolvedValue({ data: { success: true, data: { country_code: 'SA', email: '', phone: '' } } })
  await expect(countryContactService.get('AE')).rejects.toThrow('identity')
})
