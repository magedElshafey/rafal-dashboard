import type {
  Coupon,
  CouponCreatePayload,
  CouponResponse,
  CouponsFilters,
  CouponsIndexResponse,
  CouponUpdatePayload,
  DeleteCouponResponse,
  RawCoupon,
  RawCouponResponse,
} from '@/modules/coupons/types/coupon.types'
import { emptyCouponsFilters, serializeCouponsFilters } from '@/modules/coupons/utils/coupon-filters'
import { toApiBoolean } from '@/utils/api/serialize-api-boolean'
import { $http } from '@/utils/http'
import { countryRequest } from '@/modules/countries/country-operation'

function normalizeNumber(value: number | string, field: string): number {
  const normalized = Number(value)
  if (!Number.isFinite(normalized)) throw new Error(`Coupon ${field} is unavailable`)
  return normalized
}

function normalizeNullableNumber(value: number | string | null, field: string): number | null {
  return value === null ? null : normalizeNumber(value, field)
}

export function normalizeCoupon(raw: RawCoupon): Coupon {
  if (raw.type !== 'percent' && raw.type !== 'fixed') throw new Error('Coupon type is unavailable')
  return {
    id: raw.id,
    countryId: raw.country_id,
    currency: raw.currency,
    code: raw.code,
    name: { ...raw.name },
    description: { ...raw.description },
    type: raw.type,
    value: raw.type === 'percent' ? normalizeNumber(raw.value, 'value') : String(raw.value),
    maxDiscountAmount:
      raw.type === 'percent' && raw.max_discount_amount !== null ? String(raw.max_discount_amount) : null,
    minOrderAmount: raw.min_order_amount === null ? null : String(raw.min_order_amount),
    startsAt: raw.starts_at,
    endsAt: raw.ends_at,
    isPublic: Boolean(raw.is_public),
    isActive: Boolean(raw.is_active),
    usageLimitTotal: normalizeNullableNumber(raw.usage_limit_total, 'total usage limit'),
    usageLimitPerCustomer: normalizeNullableNumber(raw.usage_limit_per_customer, 'customer usage limit'),
    newCustomersOnly: Boolean(raw.new_customers_only),
    usagesCount: normalizeNumber(raw.usages_count, 'usage count'),
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  }
}

export function serializeCouponCreate(payload: CouponCreatePayload) {
  if (!Number.isSafeInteger(payload.countryId) || Number(payload.countryId) <= 0)
    throw new Error('Coupon country is required')
  return {
    country_id: payload.countryId,
    code: payload.code.trim(),
    name: { ar: payload.name.ar.trim(), en: payload.name.en.trim() },
    description: { ...payload.description },
    type: payload.type,
    value: payload.type === 'percent' ? Number(payload.value) : String(payload.value),
    ...(payload.type === 'percent' ? { max_discount_amount: payload.maxDiscountAmount } : {}),
    min_order_amount: payload.minOrderAmount,
    starts_at: payload.startsAt,
    ends_at: payload.endsAt,
    is_public: toApiBoolean(payload.isPublic),
    is_active: toApiBoolean(payload.isActive),
    usage_limit_total: payload.usageLimitTotal,
    usage_limit_per_customer: payload.usageLimitPerCustomer,
    new_customers_only: toApiBoolean(payload.newCustomersOnly),
  }
}

export function serializeCouponUpdate(payload: CouponUpdatePayload) {
  if (!Number.isSafeInteger(payload.countryId) || Number(payload.countryId) <= 0)
    throw new Error('Coupon country is required')
  return {
    country_id: payload.countryId,
    code: payload.code.trim(),
    name: { ar: payload.name.ar.trim(), en: payload.name.en.trim() },
    description: { ...payload.description },
    type: payload.type,
    value: payload.type === 'percent' ? Number(payload.value) : String(payload.value),
    max_discount_amount: payload.type === 'fixed' ? null : payload.maxDiscountAmount,
    min_order_amount: payload.minOrderAmount,
    starts_at: payload.startsAt,
    ends_at: payload.endsAt,
    is_public: toApiBoolean(payload.isPublic),
    is_active: toApiBoolean(payload.isActive),
    usage_limit_total: payload.usageLimitTotal,
    usage_limit_per_customer: payload.usageLimitPerCustomer,
    new_customers_only: toApiBoolean(payload.newCustomersOnly),
  }
}

function normalizeResponse(response: RawCouponResponse): CouponResponse {
  return { ...response, data: normalizeCoupon(response.data) }
}

export const couponsService = {
  async show(id: number, signal?: AbortSignal, countryCode?: string) {
    const response = await $http.get<RawCouponResponse>({
      url: `/dashboard/coupons/${id}`,
      signal,
      ...countryRequest(countryCode),
      suppressErrorNotification: true,
    })
    const result = normalizeResponse(response.data)
    if (result.data.id !== id) throw new Error('Coupon identity mismatch')
    return result.data
  },
  async list(
    page: number,
    signal?: AbortSignal,
    filters: CouponsFilters = emptyCouponsFilters,
    countryCode?: string,
    countryId?: number
  ): Promise<PaginatedData<Coupon>> {
    const response = (
      await $http.get<CouponsIndexResponse>({
        url: '/dashboard/coupons',
        ...countryRequest(countryCode),
        query: { ...serializeCouponsFilters(filters), ...(countryId ? { country_id: countryId } : {}), page },
        signal,
        suppressErrorNotification: true,
      })
    ).data
    const items = response.data.map(normalizeCoupon)
    return {
      items,
      paginate: {
        current_page: response.meta.current_page,
        total_pages: response.meta.last_page,
        per_page: response.meta.per_page,
        total: response.meta.total,
        count: items.length,
        next_page_url:
          response.meta.current_page < response.meta.last_page ? String(response.meta.current_page + 1) : null,
        prev_page_url: response.meta.current_page > 1 ? String(response.meta.current_page - 1) : null,
      },
      extra: null,
    }
  },
  async create(payload: CouponCreatePayload, countryCode?: string) {
    const response = await $http.post<RawCouponResponse>({
      url: '/dashboard/coupons',
      ...countryRequest(countryCode),
      data: serializeCouponCreate(payload),
      suppressSuccessNotification: true,
      suppressErrorNotification: true,
    })
    return normalizeResponse(response.data)
  },
  async update(id: number, payload: CouponUpdatePayload, countryCode?: string) {
    const response = await $http.put<RawCouponResponse>({
      url: `/dashboard/coupons/${id}`,
      ...countryRequest(countryCode),
      data: serializeCouponUpdate(payload),
      suppressSuccessNotification: true,
      suppressErrorNotification: true,
    })
    return normalizeResponse(response.data)
  },
  async delete(id: number, countryCode?: string) {
    return (
      await $http.delete<DeleteCouponResponse>({
        url: `/dashboard/coupons/${id}`,
        ...countryRequest(countryCode),
        suppressSuccessNotification: true,
        suppressErrorNotification: true,
      })
    ).data
  },
}
