import type { PaginatedDashboardResponse } from '@/types/dashboard-api.types'
import type { LocalizedName } from '@/types/localized-name.types'
import type { ImageUploadValue } from '@/components/form/image-upload'
import type {
  JsonValue,
  ProductVariant,
  RawDashboardProductVariant,
  VariantAttributeRow,
} from '@/modules/products/types/product-variant.types'
import type { ProductMedia, RawProductMedia } from '@/modules/products/types/product-media.types'
import type { ProductPriceRow, VariantPriceRow } from '../utils/product-pricing'

export type ProductListItem = {
  selectedPrice?: {
    base_price: string
    discount_percentage: number | null
    currency: { code: string; decimals: number }
  } | null
  earnsLoyaltyPoints?: boolean | null
  id: number
  categoryId: number | null
  sku: string
  name: LocalizedName
  slug: string
  basePrice: number | null
  discountPercentage: number | null
  discountEndAt: string | null
  isPersonalizable: boolean
  isNewArrival: boolean
  isActive: boolean
  sortOrder: number
  simulatedViewersCount: number | null
  simulatedOrdersCount: number | null
  variantCount: number
  images: ProductMedia[]
  createdAt: string
  updatedAt: string
}

export type RawProductListItem = {
  country_offer?: unknown
  earns_loyalty_points?: unknown
  id: number | string
  category_id: number | string | null
  sku: string
  name: LocalizedName
  slug: string
  base_price?: string | null
  prices?: Array<{
    country_id: number
    currency: { code: string; decimals: number }
    base_price: string
    discount_percentage?: number | null
  }>
  discount_percentage?: string | number | null
  discount_end_at?: string | null
  is_personalizable: boolean | 0 | 1 | '0' | '1'
  is_new_arrival: boolean | 0 | 1 | '0' | '1'
  is_active: boolean | 0 | 1 | '0' | '1'
  sort_order: number | string
  simulated_viewers_count?: number | string | null
  simulated_orders_count?: number | string | null
  variants?: unknown[]
  images?: Array<RawProductMedia | string>
  created_at?: string
  updated_at?: string
}

export type ProductsIndexResponse = PaginatedDashboardResponse<RawProductListItem>

export type ProductSortBy = 'sort_order' | 'name' | 'base_price' | 'created_at' | 'rating_average'
export type ProductSortDir = 'asc' | 'desc'

export type ProductsFilters = {
  missingPrice?: true
  isPersonalizable: boolean | null
  isNewArrival: boolean | null
  hasDiscount: boolean | null
  priceMin: number | null
  priceMax: number | null
  createdFrom: string
  createdTo: string
  sortBy: ProductSortBy | null
  sortDir: ProductSortDir | null
}

export type PersonalizationLanguage = 'ar' | 'en'

export type ProductFormValues = {
  isBestSeller: boolean
  isLimitedOffer: boolean
  isFreeShipping: boolean
  prices?: ProductPriceRow[]
  earnsLoyaltyPoints: boolean
  categoryId: number | null
  sku: string
  name: LocalizedName
  description: LocalizedName
  basePrice: number | null
  discountPercentage: number | null
  discountEndAt: string
  isPersonalizable: boolean
  personalizationMaxLength: number | null
  personalizationFee: number | null
  personalizationLanguages: PersonalizationLanguage[]
  maxCartItemQuantity: number | null
  isNewArrival: boolean
  isActive: boolean
  sortOrder: number | null
  images: ImageUploadValue
}

export type ProductCreateStockFormValues = {
  warehouseId: number | null
  quantity: number | null
}

export type ProductCreateVariantFormValues = {
  prices?: VariantPriceRow[]
  sku: string
  attributes: VariantAttributeRow[]
  priceOverride: number | null
  isActive: boolean
  stocks: ProductCreateStockFormValues[]
}

export type ProductCreateFormValues = ProductFormValues & {
  variants: ProductCreateVariantFormValues[]
}

export type RawProductDetail = {
  is_best_seller?: boolean | 0 | 1 | '0' | '1'
  is_limited_offer?: boolean | 0 | 1 | '0' | '1'
  is_free_shipping?: boolean | 0 | 1 | '0' | '1'
  prices?: Array<
    ProductPriceRow & {
      country_code?: string
      currency?: { code: string; symbol: string; decimals: number }
      base_price_incl_vat?: string | null
    }
  >
  earns_loyalty_points?: unknown
  id: number | string
  category_id: number | string | null
  sku: string
  name: { ar?: string | null; en?: string | null }
  description: { ar?: string | null; en?: string | null } | [] | null
  slug: string
  base_price?: number | string | null
  base_price_incl_vat?: number | string | null
  discount_percentage?: number | string | null
  discount_end_at?: string | null
  is_personalizable: boolean | 0 | 1 | '0' | '1'
  personalization_max_length: number | string | null
  personalization_fee: number | string | null
  personalization_languages?: JsonValue
  max_cart_item_quantity?: number | string | null
  is_new_arrival: boolean | 0 | 1 | '0' | '1'
  is_active: boolean | 0 | 1 | '0' | '1'
  sort_order: number | string
  simulated_viewers_count?: number | string | null
  simulated_orders_count?: number | string | null
  category?: { id: number | string; name: LocalizedName; slug?: string } | null
  variants: RawDashboardProductVariant[]
  images: RawProductMedia[]
  created_at: string
  updated_at: string
}

export type ProductDetail = {
  isBestSeller: boolean
  isLimitedOffer: boolean
  isFreeShipping: boolean
  prices?: ProductPriceRow[]
  earnsLoyaltyPoints?: boolean | null
  id: number
  categoryId: number | null
  sku: string
  name: LocalizedName
  description: LocalizedName
  slug: string
  basePrice: number | null
  basePriceInclVat?: number | null
  discountPercentage: number | null
  discountEndAt: string | null
  isPersonalizable: boolean
  personalizationMaxLength: number | null
  personalizationFee: number | null
  personalizationLanguages?: PersonalizationLanguage[]
  maxCartItemQuantity: number | null
  isNewArrival: boolean
  isActive: boolean
  sortOrder: number
  simulatedViewersCount: number | null
  simulatedOrdersCount: number | null
  category?: { id: number; name: LocalizedName; slug?: string } | null
  variants: ProductVariant[]
  images: ProductMedia[]
  createdAt: string
  updatedAt: string
}

export type RawProductDetailResponse = { success: boolean; message: string; data: RawProductDetail }
export type ProductDeleteResponse = { success: boolean; message: string }

export type ProductUpdatePayload = Partial<{
  isBestSeller: boolean
  isLimitedOffer: boolean
  isFreeShipping: boolean
  prices: ProductPriceRow[]
  earnsLoyaltyPoints: boolean
  categoryId: number
  sku: string
  name: { ar?: string | null; en?: string | null }
  description: { ar?: string | null; en?: string | null }
  basePrice: number
  discountPercentage: number | null
  discountEndAt: string | null
  isPersonalizable: boolean
  personalizationMaxLength: number | null
  personalizationFee: number | null
  personalizationLanguages: PersonalizationLanguage[]
  maxCartItemQuantity: number
  isNewArrival: boolean
  isActive: boolean
  sortOrder: number
  images: File[]
}>

export type ProductCreatePayload = {
  isBestSeller: boolean
  isLimitedOffer: boolean
  isFreeShipping: boolean
  prices?: ProductPriceRow[]
  earnsLoyaltyPoints: boolean
  categoryId: number
  sku: string
  name: LocalizedName
  description: LocalizedName
  basePrice: number | null
  discountPercentage: number | null
  discountEndAt: string | null
  isPersonalizable: boolean
  personalizationMaxLength: number | null
  personalizationFee: number | null
  personalizationLanguages: PersonalizationLanguage[]
  maxCartItemQuantity: number | null
  isNewArrival: boolean
  isActive: boolean
  sortOrder: number
  images: File[]
  variants: Array<{
    prices?: VariantPriceRow[]
    sku: string
    attributes: Record<string, string>
    priceOverride: number | null
    isActive: boolean
    stocks: Array<{ warehouseId: number; quantity: number }>
  }>
}

export type ProductCreateResult = { id: number }

export type ProductCreateResponse = {
  success: boolean
  message: string
  data: ProductCreateResult
}
