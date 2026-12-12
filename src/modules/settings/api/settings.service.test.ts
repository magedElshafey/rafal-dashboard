import { beforeEach, expect, it, vi } from 'vitest'
import { serializeSettingsUpdate, settingsService } from './settings.service'

const http = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))

const raw = {
  max_addresses_per_user: 10, otp_resend_cooldown_seconds: 1, guest_order_verification_minutes: 30,
  low_stock_threshold: 5, return_window_days: 14,
}

beforeEach(() => Object.values(http).forEach((method) => method.mockReset()))

it('reads the reduced Laravel settings response', async () => {
  http.get.mockResolvedValue({ data: { success: true, data: raw } })
  expect(await settingsService.get()).toEqual({
    maxAddressesPerUser: 10, otpResendCooldownSeconds: 1, guestOrderVerificationMinutes: 30,
    lowStockThreshold: 5, returnWindowDays: 14,
  })
})

it('writes only global settings and rejects country-owned edits', async () => {
  http.put.mockResolvedValue({ data: { success: true, data: raw } })
  await settingsService.update({ maxAddressesPerUser: 12 })
  expect(http.put.mock.calls[0][0].data).toEqual({ max_addresses_per_user: 12 })
  expect(serializeSettingsUpdate({ vatRate: 15, giftWrapFee: 10 })).toEqual({})
  await expect(settingsService.update({ vatRate: 15 })).rejects.toThrow('Country settings')
})
