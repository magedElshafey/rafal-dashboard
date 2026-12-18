import type { PaginatedDashboardResponse } from '@/types/dashboard-api.types'
import type { LocalizedName } from '@/types/localized-name.types'

export type ShippingMethodSortBy = 'sort_order' | 'code' | 'created_at'
export type ShippingMethodSortDir = 'asc' | 'desc'

export type ShippingMethodsFilters = {
  sortBy: ShippingMethodSortBy | null
  sortDir: ShippingMethodSortDir | null
}

export type ShippingMethod = {
  id: number
  countryId?: number
  currency?: { code: string; symbol: string; decimals: number }
  code: string
  name: LocalizedName
  etaLabel: LocalizedName
  price: string | number
  isPickup: boolean
  freeWithFreeShippingProducts: boolean
  isActive: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export type ShippingMethodFormValues = {
  countryId?: number | null
  code: string
  name: LocalizedName
  etaLabel: LocalizedName
  price: string | number
  isPickup: boolean
  freeWithFreeShippingProducts: boolean
  isActive: boolean
  sortOrder: number | null
}

export type ShippingMethodCreatePayload = ShippingMethodFormValues

export type ShippingMethodUpdatePayload = {
  countryId?: number | null
  code?: string
  nameAr?: string
  nameEn?: string
  etaLabelAr?: string
  etaLabelEn?: string
  price?: string | number
  isPickup?: boolean
  freeWithFreeShippingProducts?: boolean
  isActive?: boolean
  sortOrder?: number
}

export type RawShippingMethod = {
  id: number
  country_id?: number
  currency?: ShippingMethod['currency']
  code: string
  name: LocalizedName
  eta_label: LocalizedName
  price: string
  is_pickup: boolean
  free_with_free_shipping_products?: boolean
  is_active: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export type ShippingMethodsIndexResponse = PaginatedDashboardResponse<RawShippingMethod>
export type RawShippingMethodResponse = { success: boolean; message: string; data: RawShippingMethod }
export type ShippingMethodResponse = { success: boolean; message: string; data: ShippingMethod }
export type DeleteShippingMethodResponse = Omit<RawShippingMethodResponse, 'data'>
