import * as yup from 'yup'

import type { ShippingMethodFormValues } from '@/modules/shipping-methods/types/shipping-method.types'

export type ShippingMethodValidationMessages = {
  required: string
  validNumber: string
  nonNegative: string
  integer: string
  pickupPriceZero: string
}

export function createShippingMethodSchema(mode: 'create' | 'edit', messages: ShippingMethodValidationMessages) {
  const english = mode === 'create' ? yup.string().trim().required(messages.required) : yup.string().trim().defined()
  return yup.object<ShippingMethodFormValues>({
    countryId: yup.number().positive().required(messages.required),
    code: yup.string().trim().required(messages.required),
    name: yup.object({
      ar: yup.string().trim().required(messages.required),
      en: english,
    }),
    etaLabel: yup.object({
      ar: yup.string().trim().required(messages.required),
      en: english,
    }),
    price: yup
      .mixed<string | number>()
      .required(messages.required)
      .test('money', messages.validNumber, (value) => value !== '' && /^\d+(?:\.\d+)?$/.test(String(value)))
      .test('pickup-price', messages.pickupPriceZero, function (value) {
        return !this.parent.isPickup || Number(value) === 0
      }),
    isPickup: yup.boolean().defined(),
    freeWithFreeShippingProducts: yup.boolean().defined(),
    isActive: yup.boolean().defined(),
    sortOrder: yup
      .number()
      .transform((value, originalValue) => (originalValue === '' || originalValue === null ? null : value))
      .required(messages.required)
      .integer(messages.integer),
  })
}
