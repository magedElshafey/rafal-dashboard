import { countryRequest } from '@/modules/countries/country-operation'
import type {
  RawSettings,
  RawSettingsResponse,
  RawSettingsUpdatePayload,
  Settings,
  SettingsResponse,
  SettingsUpdatePayload,
} from '@/modules/settings/types/settings.types'
import { $http } from '@/utils/http'

export function normalizeSettings(settings: RawSettings, _managed = false): Settings {
  if (!settings || typeof settings !== 'object') throw new Error('Settings data is unavailable')
  const numericValues = [
    settings.max_addresses_per_user,
    settings.otp_resend_cooldown_seconds,
    settings.guest_order_verification_minutes,
    settings.low_stock_threshold,
    settings.return_window_days,
  ]
  if (numericValues.some((value) => !Number.isFinite(value))) throw new Error('Settings data is unavailable')
  return {
    ...(settings.commercial_registration_number !== undefined
      ? { commercialRegistrationNumber: settings.commercial_registration_number }
      : {}),
    ...(settings.vat_registration_number !== undefined
      ? { vatRegistrationNumber: settings.vat_registration_number }
      : {}),
    ...(settings.business_center_url !== undefined ? { businessCenterUrl: settings.business_center_url } : {}),
    ...(settings.business_center_badge_url !== undefined
      ? { businessCenterBadgeUrl: settings.business_center_badge_url }
      : {}),
    ...(settings.first_orders_discount_enabled !== undefined
      ? {
          firstOrdersDiscountEnabled:
            settings.first_orders_discount_enabled === true || settings.first_orders_discount_enabled === 1,
        }
      : {}),
    ...(settings.first_orders_discount_percent !== undefined
      ? { firstOrdersDiscountPercent: settings.first_orders_discount_percent }
      : {}),
    ...(settings.first_orders_discount_count !== undefined
      ? { firstOrdersDiscountCount: settings.first_orders_discount_count }
      : {}),
    maxAddressesPerUser: settings.max_addresses_per_user,
    otpResendCooldownSeconds: settings.otp_resend_cooldown_seconds,
    guestOrderVerificationMinutes: settings.guest_order_verification_minutes,
    lowStockThreshold: settings.low_stock_threshold,
    returnWindowDays: settings.return_window_days,
  }
}

export function serializeSettingsUpdate(payload: SettingsUpdatePayload): RawSettingsUpdatePayload {
  return {
    ...(payload.firstOrdersDiscountEnabled !== undefined
      ? { first_orders_discount_enabled: payload.firstOrdersDiscountEnabled ? 1 : 0 }
      : {}),
    ...(payload.firstOrdersDiscountPercent !== undefined && payload.firstOrdersDiscountPercent !== null
      ? { first_orders_discount_percent: payload.firstOrdersDiscountPercent }
      : {}),
    ...(payload.firstOrdersDiscountCount !== undefined
      ? { first_orders_discount_count: payload.firstOrdersDiscountCount }
      : {}),
    ...(payload.maxAddressesPerUser !== undefined ? { max_addresses_per_user: payload.maxAddressesPerUser } : {}),
    ...(payload.otpResendCooldownSeconds !== undefined
      ? { otp_resend_cooldown_seconds: payload.otpResendCooldownSeconds }
      : {}),
    ...(payload.guestOrderVerificationMinutes !== undefined
      ? { guest_order_verification_minutes: payload.guestOrderVerificationMinutes }
      : {}),
    ...(payload.lowStockThreshold !== undefined ? { low_stock_threshold: payload.lowStockThreshold } : {}),
    ...(payload.returnWindowDays !== undefined ? { return_window_days: payload.returnWindowDays } : {}),
  }
}

function normalizeResponse(response: RawSettingsResponse): SettingsResponse {
  return { ...response, data: normalizeSettings(response.data) }
}

export const settingsService = {
  async get(signal?: AbortSignal, countryCode?: string): Promise<Settings> {
    const response = await $http.get<RawSettingsResponse>({
      url: '/dashboard/settings',
      ...countryRequest(countryCode),
      signal,
      suppressErrorNotification: true,
    })
    return normalizeResponse(response.data).data
  },
  async update(payload: SettingsUpdatePayload, countryCode?: string): Promise<Settings> {
    if (
      ['commercialRegistrationNumber', 'vatRegistrationNumber', 'businessCenterUrl', 'businessCenterBadgeUrl'].some(
        (field) => field in payload
      )
    )
      throw new Error('Commercial settings editing requires confirmed backend ownership and clearing semantics')
    if (
      ['vatRate', 'freeShippingEnabled', 'freeShippingThreshold', 'giftWrapEnabled', 'giftWrapFee'].some(
        (field) => field in payload
      )
    )
      throw new Error('Country settings must be edited on the country')
    const response = await $http.put<RawSettingsResponse>({
      url: '/dashboard/settings',
      ...countryRequest(countryCode),
      data: serializeSettingsUpdate(payload),
      suppressSuccessNotification: true,
      suppressErrorNotification: true,
    })
    return normalizeResponse(response.data).data
  },
}
