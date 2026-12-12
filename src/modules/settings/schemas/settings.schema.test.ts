import { expect, it } from 'vitest'
import { createSettingsSchema } from './settings.schema'

const schema = createSettingsSchema({
  required: 'required', validNumber: 'number', nonNegative: 'non-negative', integer: 'integer',
  minimumOne: 'minimum-one', vatRange: 'vat-range',
})
const valid = {
  maxAddressesPerUser: 10, otpResendCooldownSeconds: 1, guestOrderVerificationMinutes: 30,
  lowStockThreshold: 5, returnWindowDays: 14,
}

it('validates global settings and ignores moved country fields', async () => {
  expect(await schema.isValid(valid)).toBe(true)
  expect(await schema.isValid({ ...valid, maxAddressesPerUser: 0 })).toBe(false)
  expect(await schema.isValid({ ...valid, vatRate: 101, giftWrapFee: -1 })).toBe(true)
})
