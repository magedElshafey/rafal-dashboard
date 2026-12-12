import * as yup from 'yup'

import type { SettingsFormValues } from '@/modules/settings/types/settings.types'

export type SettingsValidationMessages = {
  required: string
  validNumber: string
  nonNegative: string
  integer: string
  minimumOne: string
  vatRange: string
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
    maxAddressesPerUser: numberField(messages).integer(messages.integer).min(1, messages.minimumOne),
    otpResendCooldownSeconds: numberField(messages).integer(messages.integer).min(0, messages.nonNegative),
    guestOrderVerificationMinutes: numberField(messages).integer(messages.integer),
    lowStockThreshold: numberField(messages).integer(messages.integer),
    returnWindowDays: numberField(messages).integer(messages.integer),
  })
}
