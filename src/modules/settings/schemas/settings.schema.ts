import * as yup from 'yup'

import type { SettingsFormValues } from '@/modules/settings/types/settings.types'

export type SettingsValidationMessages = {
  required: string
  validNumber: string
  nonNegative: string
  integer: string
  minimumOne: string
  vatRange: string
  discountRange: string
}

function numberField(messages: SettingsValidationMessages) {
  return yup
    .number()
    .transform((value, originalValue) => (originalValue === '' ? Number.NaN : value))
    .typeError(messages.validNumber)
    .required(messages.required)
    .test('finite', messages.validNumber, Number.isFinite)
}

export function createSettingsSchema(messages: SettingsValidationMessages, _managed = false) {
  return yup.object<SettingsFormValues>({
    firstOrdersDiscountEnabled: yup.boolean().optional(),
    firstOrdersDiscountPercent: yup
      .number()
      .transform((value, originalValue) => (originalValue === '' || originalValue === null ? null : value))
      .nullable()
      .optional()
      .typeError(messages.validNumber)
      .min(0, messages.discountRange)
      .max(100, messages.discountRange)
      .when('firstOrdersDiscountEnabled', {
        is: true,
        then: (schema) => schema.required(messages.required),
      }),
    firstOrdersDiscountCount: yup.number().optional().typeError(messages.validNumber).integer(messages.integer),
    maxAddressesPerUser: numberField(messages).integer(messages.integer).min(1, messages.minimumOne),
    otpResendCooldownSeconds: numberField(messages).integer(messages.integer).min(0, messages.nonNegative),
    guestOrderVerificationMinutes: numberField(messages).integer(messages.integer),
    lowStockThreshold: numberField(messages).integer(messages.integer),
    returnWindowDays: numberField(messages).integer(messages.integer),
  })
}
