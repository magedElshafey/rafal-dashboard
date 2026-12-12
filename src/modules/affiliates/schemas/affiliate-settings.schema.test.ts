import { expect, it } from 'vitest'
import { createAffiliateSettingsSchema } from './affiliate-settings.schema'
import { buildAffiliateSettingsPayload, toAffiliateSettingsFormValues } from '../utils/affiliate-settings'

const schema = createAffiliateSettingsSchema({
  required: 'required', validNumber: 'number', percentageRange: 'percentage', payoutFormat: 'payout',
  payoutPositive: 'range', termsSlug: 'page',
})
const valid = {
  programEnabled: true, applicationsEnabled: false, customerDiscountPercentage: 1,
  affiliateCommissionPercentage: 0.5, termsPageId: 2,
}

it('validates affiliate settings without a minimum payout write', async () => {
  expect(await schema.isValid(valid)).toBe(true)
  expect(await schema.isValid({ ...valid, customerDiscountPercentage: 0 })).toBe(false)
  expect(toAffiliateSettingsFormValues({ ...valid, minimumPayoutAmount: '100.00' })).toEqual(valid)
  expect(buildAffiliateSettingsPayload(valid, valid)).toEqual(valid)
})
