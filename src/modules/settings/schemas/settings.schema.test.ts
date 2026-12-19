import { expect, it } from 'vitest'
import { createSettingsSchema } from './settings.schema'

const schema = createSettingsSchema({
  required: 'required', validNumber: 'number', nonNegative: 'non-negative', integer: 'integer',
  minimumOne: 'minimum-one', vatRange: 'vat-range', discountRange: 'discount-range',
})

it('validates first-orders discount boundaries and whole order counts', async () => {
  expect(await schema.isValid({ ...valid, firstOrdersDiscountEnabled: true, firstOrdersDiscountPercent: 0, firstOrdersDiscountCount: 3 })).toBe(true)
  expect(await schema.isValid({ ...valid, firstOrdersDiscountEnabled: true, firstOrdersDiscountPercent: 100, firstOrdersDiscountCount: 5 })).toBe(true)
  expect(await schema.isValid({ ...valid, firstOrdersDiscountEnabled: true, firstOrdersDiscountPercent: 101, firstOrdersDiscountCount: 3 })).toBe(false)
  expect(await schema.isValid({ ...valid, firstOrdersDiscountEnabled: true, firstOrdersDiscountPercent: null, firstOrdersDiscountCount: 3 })).toBe(false)
  expect(await schema.isValid({ ...valid, firstOrdersDiscountEnabled: false, firstOrdersDiscountPercent: 0, firstOrdersDiscountCount: 1.5 })).toBe(false)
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
