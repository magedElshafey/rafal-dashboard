export type Settings = {
  commercialRegistrationNumber?: string | null
  vatRegistrationNumber?: string | null
  businessCenterUrl?: string | null
  businessCenterBadgeUrl?: string | null
  firstOrdersDiscountEnabled?: boolean
  firstOrdersDiscountPercent?: number | null
  firstOrdersDiscountCount?: number
  vatRate?: number | null
  freeShippingEnabled?: boolean
  freeShippingThreshold?: number | null
  giftWrapEnabled?: boolean
  giftWrapFee?: number
  maxAddressesPerUser: number
  otpResendCooldownSeconds: number
  guestOrderVerificationMinutes: number
  lowStockThreshold: number
  returnWindowDays: number
}

export type SettingsFormValues = Settings

export type SettingsUpdatePayload = Partial<Omit<Settings, 'giftWrapFee' | 'vatRate'>> & {
  giftWrapFee?: number
  vatRate?: number
}

export type ApiBoolean = boolean | 0 | 1

export type RawSettings = {
  commercial_registration_number?: string | null
  vat_registration_number?: string | null
  business_center_url?: string | null
  business_center_badge_url?: string | null
  first_orders_discount_enabled?: ApiBoolean
  first_orders_discount_percent?: number | null
  first_orders_discount_count?: number
  vat_rate?: number | null
  free_shipping_enabled?: ApiBoolean
  free_shipping_threshold?: number | null
  gift_wrap_enabled?: ApiBoolean
  gift_wrap_fee?: number
  max_addresses_per_user: number
  max_cart_item_quantity?: number
  otp_resend_cooldown_seconds: number
  guest_order_verification_minutes: number
  low_stock_threshold: number
  return_window_days: number
}

export type RawSettingsUpdatePayload = Partial<{
  first_orders_discount_enabled: 0 | 1
  first_orders_discount_percent: number
  first_orders_discount_count: number
  vat_rate: number
  free_shipping_enabled: 0 | 1
  free_shipping_threshold: number | null
  gift_wrap_enabled: 0 | 1
  gift_wrap_fee: number
  max_addresses_per_user: number
  otp_resend_cooldown_seconds: number
  guest_order_verification_minutes: number
  low_stock_threshold: number
  return_window_days: number
}>

export type RawSettingsResponse = {
  success: boolean
  message: string
  data: RawSettings
}

export type SettingsResponse = {
  success: boolean
  message: string
  data: Settings
}
