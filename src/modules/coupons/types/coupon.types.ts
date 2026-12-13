import type { PaginatedDashboardResponse } from '@/types/dashboard-api.types'
import type { LocalizedName } from '@/types/localized-name.types'

export type CouponType = 'percent' | 'fixed'
export type CouponSortBy = 'created_at' | 'code' | 'type' | 'is_active'
export type CouponSortDir = 'asc' | 'desc'

export type CouponsFilters = {
  type: CouponType | null
  isCurrentlyValid: boolean | null
  dateFrom: string
  dateTo: string
  sortBy: CouponSortBy | null
  sortDir: CouponSortDir | null
}

export type LocalizedNullableText = {
  ar: string | null
  en: string | null
}

export type Coupon = {
  id: number
  countryId?: number | null
  currency?: { code: string; symbol: string; decimals: number }
  code: string
  name: LocalizedName
  description: LocalizedNullableText
  type: CouponType
  value: number | string
  maxDiscountAmount: string | number | null
  minOrderAmount: string | number | null
  startsAt: string | null
  endsAt: string | null
  isPublic: boolean
  isActive: boolean
  usageLimitTotal: number | null
  usageLimitPerCustomer: number | null
  newCustomersOnly: boolean
  usagesCount: number
  createdAt: string
  updatedAt: string
}

export type CouponFormValues = {
  countryId?: number | null
  code: string
  name: LocalizedName
  description: LocalizedName
  type: CouponType
  value: number | string
  maxDiscountAmount: string | number | null
  minOrderAmount: string | number | null
  startsAt: string
  endsAt: string
  isPublic: boolean
  isActive: boolean
  usageLimitTotal: number | null
  usageLimitPerCustomer: number | null
  newCustomersOnly: boolean
}

export type CouponCreatePayload = {
  countryId?: number | null
  code: string
  name: LocalizedName
  description: LocalizedNullableText
  type: CouponType
  value: number | string
  maxDiscountAmount: string | number | null
  minOrderAmount: string | number | null
  startsAt: string | null
  endsAt: string | null
  isPublic: boolean
  isActive: boolean
  usageLimitTotal: number | null
  usageLimitPerCustomer: number | null
  newCustomersOnly: boolean
}

export type CouponUpdatePayload = CouponCreatePayload

export type RawCoupon = {
  id: number
  country_id?: number
  currency?: { code: string; symbol: string; decimals: number }
  code: string
  name: LocalizedName
  description: LocalizedNullableText
  type: CouponType
  value: number | string
  max_discount_amount: number | string | null
  min_order_amount: number | string | null
  starts_at: string | null
  ends_at: string | null
  is_public: boolean | 0 | 1
  is_active: boolean | 0 | 1
  usage_limit_total: number | string | null
  usage_limit_per_customer: number | string | null
  new_customers_only: boolean | 0 | 1
  usages_count: number | string
  created_at: string
  updated_at: string
}

export type CouponsIndexResponse = PaginatedDashboardResponse<RawCoupon>
export type RawCouponResponse = { success: boolean; message: string; data: RawCoupon }
export type CouponResponse = { success: boolean; message: string; data: Coupon }
export type DeleteCouponResponse = Omit<RawCouponResponse, 'data'>
