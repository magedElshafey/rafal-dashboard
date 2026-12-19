import type { FieldNamesMarkedBoolean } from 'react-hook-form'

import type { SettingsFormValues, SettingsUpdatePayload } from '@/modules/settings/types/settings.types'

export function buildSettingsUpdatePayload(
  values: SettingsFormValues,
  dirtyFields: Partial<Readonly<FieldNamesMarkedBoolean<SettingsFormValues>>>
): SettingsUpdatePayload {
  const payload: SettingsUpdatePayload = {}
  if (dirtyFields.firstOrdersDiscountEnabled) payload.firstOrdersDiscountEnabled = values.firstOrdersDiscountEnabled
  if (dirtyFields.firstOrdersDiscountPercent) payload.firstOrdersDiscountPercent = values.firstOrdersDiscountPercent
  if (dirtyFields.firstOrdersDiscountCount) payload.firstOrdersDiscountCount = values.firstOrdersDiscountCount
  if (dirtyFields.maxAddressesPerUser) payload.maxAddressesPerUser = values.maxAddressesPerUser
  if (dirtyFields.otpResendCooldownSeconds) {
    payload.otpResendCooldownSeconds = values.otpResendCooldownSeconds
  }
  if (dirtyFields.guestOrderVerificationMinutes) {
    payload.guestOrderVerificationMinutes = values.guestOrderVerificationMinutes
  }
  if (dirtyFields.lowStockThreshold) payload.lowStockThreshold = values.lowStockThreshold
  if (dirtyFields.returnWindowDays) payload.returnWindowDays = values.returnWindowDays

  return payload
}
