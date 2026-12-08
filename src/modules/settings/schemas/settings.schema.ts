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

function optionalNumberField(messages: SettingsValidationMessages) {
  return yup
    .number()
    .transform((value, originalValue) => (originalValue === '' || originalValue === null ? null : value))
    .nullable()
    .typeError(messages.validNumber)
    .test('finite', messages.validNumber, (value) => value === null || value === undefined || Number.isFinite(value))
}

export function createSettingsSchema(messages: SettingsValidationMessages, managed = false) {
  return yup.object<SettingsFormValues>({
    vatRate: managed ? optionalNumberField(messages).min(0, messages.vatRange).max(100, messages.vatRange) : numberField(messages).min(0, messages.vatRange).max(100, messages.vatRange),
    freeShippingEnabled: yup.boolean().required(messages.required).defined(),
    freeShippingThreshold: optionalNumberField(messages).min(0, messages.nonNegative),
    giftWrapEnabled: yup.boolean().required(messages.required).defined(),
    giftWrapFee: optionalNumberField(messages).min(0, messages.nonNegative),
    maxAddressesPerUser: numberField(messages).integer(messages.integer).min(1, messages.minimumOne),
    otpResendCooldownSeconds: numberField(messages).integer(messages.integer).min(0, messages.nonNegative),
    guestOrderVerificationMinutes: numberField(messages).integer(messages.integer),
    lowStockThreshold: numberField(messages).integer(messages.integer),
    returnWindowDays: numberField(messages).integer(messages.integer),
  })
}
