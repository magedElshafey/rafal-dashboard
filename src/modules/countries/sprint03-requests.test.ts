import { beforeEach, expect, it, vi } from 'vitest'
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
import { bannersService } from '@/modules/banners/api/banners.service'
import { staticPagesService } from '@/modules/static-pages/api/static-pages.service'
import { couponsService } from '@/modules/coupons/api/coupons.service'
import { returnRequestsService } from '@/modules/return-requests/api/return-requests.service'
import { contactMessagesService } from '@/modules/contact-messages/api/contact-messages.service'
import { customersService } from '@/modules/customers/api/customers.service'
beforeEach(() => {
  vi.clearAllMocks()
  Object.values(http).forEach((method) => method.mockRejectedValue(new Error('Captured')))
})
it('scopes newly opened country reads and customer orders but leaves customer identity shared', async () => {
  await Promise.allSettled([
    bannersService.list(1, undefined, undefined, 'AE'),
    staticPagesService.list(1, undefined, undefined, 'AE'),
    couponsService.list(1, undefined, undefined, 'AE'),
    returnRequestsService.list(undefined, 1, undefined, 'AE'),
    contactMessagesService.list(1, undefined, undefined, 'AE'),
    customersService.orders(7, 1, undefined, 'AE'),
  ])
  expect(http.get.mock.calls).toHaveLength(6)
  expect(http.get.mock.calls.every(([request]) => request.countryCode === 'AE')).toBe(true)
  await expect(customersService.show(7)).rejects.toThrow('Captured')
  expect(http.get.mock.lastCall?.[0]).not.toHaveProperty('countryCode')
  await expect(bannersService.list(1)).rejects.toThrow('Captured')
  expect(http.get.mock.lastCall?.[0]).not.toHaveProperty('countryCode')
})
it('binds operational decisions and deletes to the originating country', async () => {
  await Promise.allSettled([
    returnRequestsService.approve(1, '', 'AE'),
    returnRequestsService.reject(2, 'reason', 'AE'),
    contactMessagesService.updateStatus(3, 'read', 'AE'),
    contactMessagesService.delete(3, 'AE'),
    couponsService.delete(4, 'AE'),
    bannersService.delete(5, 'AE'),
  ])
  expect(http.post.mock.calls).toHaveLength(2)
  expect(http.patch.mock.calls).toHaveLength(1)
  expect(http.delete.mock.calls).toHaveLength(3)
  for (const method of [http.post, http.patch, http.delete])
    expect(method.mock.calls.every(([request]) => request.countryCode === 'AE')).toBe(true)
})
