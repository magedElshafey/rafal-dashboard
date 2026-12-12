import { expect, it } from 'vitest'
import { buildSettingsUpdatePayload } from './settings.utils'

const values = {
  maxAddressesPerUser: 10, otpResendCooldownSeconds: 1, guestOrderVerificationMinutes: 30,
  lowStockThreshold: 5, returnWindowDays: 14,
}

it('only emits changed global settings', () => {
  expect(buildSettingsUpdatePayload({ ...values, maxAddressesPerUser: 12 }, { maxAddressesPerUser: true }))
    .toEqual({ maxAddressesPerUser: 12 })
  expect(buildSettingsUpdatePayload({ ...values, vatRate: 20, giftWrapFee: 10 }, { vatRate: true, giftWrapFee: true }))
    .toEqual({})
})
