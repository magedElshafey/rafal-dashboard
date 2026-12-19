import { normalizeDashboardProductVariant } from '@/modules/products/api/product-variants.service'
import type {
  PersonalizationLanguage,
  ProductCreatePayload,
  ProductCreateResponse,
  ProductDetail,
  ProductDeleteResponse,
  ProductListItem,
  ProductsFilters,
  ProductUpdatePayload,
  ProductsIndexResponse,
  RawProductDetail,
  RawProductDetailResponse,
  RawProductListItem,
} from '@/modules/products/types/product.types'
import { serializeProductsFilters } from '@/modules/products/utils/product-filters'
import { ProductLoyaltyUpdateUnconfirmedError } from '../utils/product-error.utils'
import { toApiBoolean } from '@/utils/api/serialize-api-boolean'
import { $http } from '@/utils/http'

function appendOptional(body: FormData, key: string, value: string | number | null) {
  if (value !== null && value !== '') body.append(key, String(value))
}

function appendPartial(body: FormData, key: string, value: string | number | null | undefined) {
  if (value !== undefined) body.set(key, value === null ? 'null' : String(value))
}

export function serializeProductCreate(payload: ProductCreatePayload) {
  if (typeof payload.earnsLoyaltyPoints !== 'boolean') throw new Error('Product loyalty eligibility is invalid')
  const numericValues = [
    payload.categoryId,
    payload.maxCartItemQuantity,
    payload.sortOrder,
    payload.isPersonalizable ? payload.personalizationMaxLength : null,
  ].filter((value): value is number => value !== null)
  if (numericValues.some((value) => !Number.isFinite(value))) {
    throw new Error('Product Create contains an invalid numeric value')
  }
  if (payload.images.length === 0) throw new Error('Product Create requires at least one image')
  if (!payload.prices?.length) throw new Error('Product Create requires at least one country price')

  const body = new FormData()
  // Temporary compatibility field required by the backend; never editable form state.
  body.set('hide_price_on_packaging', '0')
  body.set('earns_loyalty_points', String(toApiBoolean(payload.earnsLoyaltyPoints)))
  body.set('category_id', String(payload.categoryId))
  body.set('sku', payload.sku.trim())
  body.set('name[ar]', payload.name.ar.trim())
  appendOptional(body, 'name[en]', payload.name.en.trim())
  appendOptional(body, 'description[ar]', payload.description.ar.trim())
  appendOptional(body, 'description[en]', payload.description.en.trim())
  if (!payload.prices?.length) throw new Error('Product Create requires a country price')
  payload.prices.forEach((price, index) => appendProductPrice(body, `prices[${index}]`, price))
  body.set('is_personalizable', String(toApiBoolean(payload.isPersonalizable)))
  if (payload.isPersonalizable) {
    appendOptional(body, 'personalization_max_length', payload.personalizationMaxLength)
    payload.personalizationLanguages.forEach((language) => body.append('personalization_languages[]', language))
  }
  if (payload.maxCartItemQuantity !== null) body.set('max_cart_item_quantity', String(payload.maxCartItemQuantity))
  body.set('is_new_arrival', String(toApiBoolean(payload.isNewArrival)))
  body.set('is_best_seller', String(toApiBoolean(payload.isBestSeller)))
  body.set('is_limited_offer', String(toApiBoolean(payload.isLimitedOffer)))
  body.set('is_free_shipping', String(toApiBoolean(payload.isFreeShipping)))
  body.set('is_active', String(toApiBoolean(payload.isActive)))
  body.set('sort_order', String(payload.sortOrder))
  payload.images.forEach((image) => body.append('images[]', image))
  payload.variants.forEach((variant, variantIndex) => {
    const prefix = `variants[${variantIndex}]`
    body.set(`${prefix}[sku]`, variant.sku.trim())
    Object.entries(variant.attributes).forEach(([key, value]) => {
      body.set(`${prefix}[attributes][${key}]`, value)
    })
    variant.prices?.forEach((price, index) => {
      body.set(`${prefix}[prices][${index}][country_id]`, String(price.country_id))
      body.set(`${prefix}[prices][${index}][price_override]`, price.price_override)
    })
    body.set(`${prefix}[is_active]`, String(toApiBoolean(variant.isActive)))
    variant.stocks.forEach((stock, stockIndex) => {
      const stockPrefix = `${prefix}[stocks][${stockIndex}]`
      body.set(`${stockPrefix}[warehouse_id]`, String(stock.warehouseId))
      body.set(`${stockPrefix}[quantity]`, String(stock.quantity))
    })
  })
  return body
}

function appendProductPrice(
  body: FormData,
  prefix: string,
  price: NonNullable<ProductCreatePayload['prices']>[number]
) {
  body.set(`${prefix}[country_id]`, String(price.country_id))
  body.set(`${prefix}[base_price]`, price.base_price)
  appendOptional(body, `${prefix}[discount_percentage]`, price.discount_percentage)
  appendOptional(body, `${prefix}[discount_end_at]`, price.discount_end_at)
  appendOptional(body, `${prefix}[personalization_fee]`, price.personalization_fee)
}

export function formatProductDateTime(value: string | null) {
  const trimmed = value?.trim() ?? ''
  if (!trimmed) return null
  const [date, time = ''] = trimmed.split('T')
  return `${date} ${time.length === 5 ? `${time}:00` : time}`
}

export function toProductDateTimeLocal(value: string | null) {
  if (!value) return ''
  const normalized = value.trim().replace(' ', 'T')
  return normalized.slice(0, 16)
}

function finiteNumber(value: number | string, field: string) {
  const normalized = typeof value === 'string' && value.trim() === '' ? Number.NaN : Number(value)
  if (!Number.isFinite(normalized)) throw new Error(`Product ${field} is unavailable`)
  return normalized
}

function nullableFiniteNumber(value: number | string | null, field: string) {
  return value === null ? null : finiteNumber(value, field)
}

function normalizeProductMedia(image: { id: number | string; url: string }) {
  if (typeof image.url !== 'string' || image.url.trim() === '') throw new Error('Product image is unavailable')
  return { id: finiteNumber(image.id, 'image id'), url: image.url }
}

function apiBoolean(value: boolean | 0 | 1 | '0' | '1', field: string) {
  if (value === true || value === 1 || value === '1') return true
  if (value === false || value === 0 || value === '0') return false
  throw new Error(`Product ${field} is unavailable`)
}

// Missing or malformed eligibility is unknown, never an implicit eligible/excluded value.
function productLoyaltyEligibility(value: unknown): boolean | null {
  if (value === true || value === 1 || value === '1') return true
  if (value === false || value === 0 || value === '0') return false
  return null
}

export function normalizeProductDetail(raw: RawProductDetail): ProductDetail {
  const description = Array.isArray(raw.description) || raw.description === null ? {} : raw.description
  return {
    prices: raw.prices?.map(
      ({ country_id, base_price, discount_percentage, discount_end_at, personalization_fee }) => ({
        country_id,
        base_price,
        discount_percentage,
        discount_end_at,
        personalization_fee,
      })
    ),
    id: finiteNumber(raw.id, 'id'),
    categoryId: raw.category_id === null ? null : finiteNumber(raw.category_id, 'category'),
    sku: raw.sku,
    name: { ar: raw.name.ar ?? '', en: raw.name.en ?? '' },
    description: { ar: description.ar ?? '', en: description.en ?? '' },
    slug: raw.slug,
    basePrice: nullableFiniteNumber(raw.base_price ?? null, 'base price'),
    basePriceInclVat: nullableFiniteNumber(raw.base_price_incl_vat ?? null, 'base price including VAT'),
    discountPercentage: nullableFiniteNumber(raw.discount_percentage ?? null, 'discount percentage'),
    discountEndAt: raw.discount_end_at ?? null,
    earnsLoyaltyPoints: productLoyaltyEligibility(raw.earns_loyalty_points),
    isPersonalizable: apiBoolean(raw.is_personalizable, 'personalizable flag'),
    personalizationMaxLength: nullableFiniteNumber(
      raw.personalization_max_length ?? null,
      'personalization max length'
    ),
    personalizationFee: nullableFiniteNumber(raw.personalization_fee ?? null, 'personalization fee'),
    personalizationLanguages: Array.isArray(raw.personalization_languages)
      ? raw.personalization_languages.filter(
          (language): language is PersonalizationLanguage => language === 'ar' || language === 'en'
        )
      : [],
    maxCartItemQuantity: nullableFiniteNumber(raw.max_cart_item_quantity ?? null, 'maximum cart item quantity'),
    isNewArrival: apiBoolean(raw.is_new_arrival, 'new arrival flag'),
    isBestSeller: apiBoolean(raw.is_best_seller ?? false, 'best seller flag'),
    isLimitedOffer: apiBoolean(raw.is_limited_offer ?? false, 'limited offer flag'),
    isFreeShipping: apiBoolean(raw.is_free_shipping ?? false, 'free shipping flag'),
    isActive: apiBoolean(raw.is_active, 'active flag'),
    sortOrder: finiteNumber(raw.sort_order, 'sort order'),
    simulatedViewersCount: nullableFiniteNumber(raw.simulated_viewers_count ?? null, 'simulated viewers count'),
    simulatedOrdersCount: nullableFiniteNumber(raw.simulated_orders_count ?? null, 'simulated orders count'),
    category: raw.category
      ? {
          id: finiteNumber(raw.category.id, 'category id'),
          name: { ...raw.category.name },
          ...(raw.category.slug ? { slug: raw.category.slug } : {}),
        }
      : null,
    variants: raw.variants.map(normalizeDashboardProductVariant),
    images: raw.images.map(normalizeProductMedia),
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  }
}

export function serializeProductUpdate(payload: ProductUpdatePayload) {
  if (payload.earnsLoyaltyPoints !== undefined && typeof payload.earnsLoyaltyPoints !== 'boolean')
    throw new Error('Product loyalty eligibility is invalid')
  const json = {
    hide_price_on_packaging: false,
    ...(payload.earnsLoyaltyPoints !== undefined ? { earns_loyalty_points: payload.earnsLoyaltyPoints } : {}),
    ...(payload.categoryId !== undefined ? { category_id: payload.categoryId } : {}),
    ...(payload.sku !== undefined ? { sku: payload.sku.trim() } : {}),
    ...(payload.name !== undefined
      ? {
          name: {
            ...(payload.name.ar !== undefined ? { ar: payload.name.ar === null ? null : payload.name.ar.trim() } : {}),
            ...(payload.name.en !== undefined ? { en: payload.name.en === null ? null : payload.name.en.trim() } : {}),
          },
        }
      : {}),
    ...(payload.description !== undefined
      ? {
          description: {
            ...(payload.description.ar !== undefined
              ? { ar: payload.description.ar === null ? null : payload.description.ar.trim() }
              : {}),
            ...(payload.description.en !== undefined
              ? { en: payload.description.en === null ? null : payload.description.en.trim() }
              : {}),
          },
        }
      : {}),
    ...(payload.prices !== undefined ? { prices: payload.prices } : {}),
    ...(payload.isPersonalizable !== undefined ? { is_personalizable: payload.isPersonalizable } : {}),
    ...(payload.isPersonalizable !== false && payload.personalizationMaxLength !== undefined
      ? { personalization_max_length: payload.personalizationMaxLength }
      : {}),
    ...(payload.isPersonalizable !== false && payload.personalizationLanguages !== undefined
      ? { personalization_languages: payload.personalizationLanguages }
      : {}),
    ...(payload.maxCartItemQuantity !== undefined ? { max_cart_item_quantity: payload.maxCartItemQuantity } : {}),
    ...(payload.isNewArrival !== undefined ? { is_new_arrival: toApiBoolean(payload.isNewArrival) } : {}),
    ...(payload.isBestSeller !== undefined ? { is_best_seller: toApiBoolean(payload.isBestSeller) } : {}),
    ...(payload.isLimitedOffer !== undefined ? { is_limited_offer: toApiBoolean(payload.isLimitedOffer) } : {}),
    ...(payload.isFreeShipping !== undefined ? { is_free_shipping: toApiBoolean(payload.isFreeShipping) } : {}),
    ...(payload.isActive !== undefined ? { is_active: toApiBoolean(payload.isActive) } : {}),
    ...(payload.sortOrder !== undefined ? { sort_order: payload.sortOrder } : {}),
  }
  if (!payload.images?.length) return json
  if (payload.prices?.length === 0) throw new Error('Clear country prices separately from image uploads')

  const body = new FormData()
  // Temporary compatibility field required by the backend; never editable form state.
  body.set('hide_price_on_packaging', '0')
  if (payload.earnsLoyaltyPoints !== undefined)
    body.set('earns_loyalty_points', String(toApiBoolean(payload.earnsLoyaltyPoints)))
  appendPartial(body, 'category_id', payload.categoryId)
  appendPartial(body, 'sku', payload.sku?.trim())
  appendPartial(body, 'name[ar]', payload.name?.ar === null ? null : payload.name?.ar?.trim())
  appendPartial(body, 'name[en]', payload.name?.en === null ? null : payload.name?.en?.trim())
  appendPartial(body, 'description[ar]', payload.description?.ar === null ? null : payload.description?.ar?.trim())
  appendPartial(body, 'description[en]', payload.description?.en === null ? null : payload.description?.en?.trim())
  // Laravel replaces the supplied rows. An omitted optional field in a replacement row becomes null.
  payload.prices?.forEach((price, index) => appendProductPrice(body, `prices[${index}]`, price))
  if (payload.isPersonalizable !== undefined)
    body.set('is_personalizable', String(toApiBoolean(payload.isPersonalizable)))
  if (payload.isPersonalizable !== false) {
    appendPartial(body, 'personalization_max_length', payload.personalizationMaxLength)
    payload.personalizationLanguages?.forEach((language) => body.append('personalization_languages[]', language))
  }
  appendPartial(body, 'max_cart_item_quantity', payload.maxCartItemQuantity)
  if (payload.isNewArrival !== undefined) body.set('is_new_arrival', String(toApiBoolean(payload.isNewArrival)))
  if (payload.isBestSeller !== undefined) body.set('is_best_seller', String(toApiBoolean(payload.isBestSeller)))
  if (payload.isLimitedOffer !== undefined) body.set('is_limited_offer', String(toApiBoolean(payload.isLimitedOffer)))
  if (payload.isFreeShipping !== undefined) body.set('is_free_shipping', String(toApiBoolean(payload.isFreeShipping)))
  if (payload.isActive !== undefined) body.set('is_active', String(toApiBoolean(payload.isActive)))
  appendPartial(body, 'sort_order', payload.sortOrder)
  payload.images?.forEach((image) => body.append('images[]', image))
  return body
}

export function normalizeProductListItem(raw: RawProductListItem): ProductListItem {
  return normalizeProductIndexRow(raw)
}

function normalizeProductIndexRow(raw: RawProductListItem, countryId?: number): ProductListItem {
  const selectedPrice =
    countryId === undefined ? null : (raw.prices?.find((row) => row.country_id === countryId) ?? null)
  const basePrice = selectedPrice
    ? finiteNumber(selectedPrice.base_price, 'base price')
    : countryId === undefined && raw.base_price != null
      ? finiteNumber(raw.base_price, 'base price')
      : null
  if (basePrice !== null && !Number.isFinite(basePrice)) throw new Error('Product base price is unavailable')

  let discountPercentage: number | null = null
  if ((selectedPrice?.discount_percentage ?? (countryId === undefined ? raw.discount_percentage : null)) != null) {
    const source = selectedPrice?.discount_percentage ?? raw.discount_percentage
    discountPercentage = typeof source === 'string' && source.trim() === '' ? Number.NaN : Number(source)

    if (!Number.isFinite(discountPercentage)) {
      throw new Error('Product discount percentage is unavailable')
    }
  }

  const images = (raw.images ?? []).map((image, index) =>
    typeof image === 'string' ? { id: -(index + 1), url: image } : normalizeProductMedia(image)
  )

  return {
    id: finiteNumber(raw.id, 'id'),
    categoryId: raw.category_id === null ? null : finiteNumber(raw.category_id, 'category'),
    sku: raw.sku,
    name: { ...raw.name },
    slug: raw.slug,
    basePrice,
    ...(countryId !== undefined
      ? {
          selectedPrice: selectedPrice
            ? { ...selectedPrice, discount_percentage: selectedPrice.discount_percentage ?? null }
            : null,
        }
      : {}),
    discountPercentage,
    discountEndAt: raw.discount_end_at ?? null,
    earnsLoyaltyPoints: productLoyaltyEligibility(raw.earns_loyalty_points),
    isPersonalizable: apiBoolean(raw.is_personalizable, 'personalizable flag'),
    isNewArrival: apiBoolean(raw.is_new_arrival, 'new arrival flag'),
    isActive: apiBoolean(raw.is_active, 'active flag'),
    sortOrder: finiteNumber(raw.sort_order, 'sort order'),
    simulatedViewersCount: nullableFiniteNumber(raw.simulated_viewers_count ?? null, 'simulated viewers count'),
    simulatedOrdersCount: nullableFiniteNumber(raw.simulated_orders_count ?? null, 'simulated orders count'),
    variantCount: raw.variants?.length ?? 0,
    images,
    createdAt: raw.created_at ?? '',
    updatedAt: raw.updated_at ?? '',
  }
}

export const productsHttpTransport = {
  async list(filters: ProductsFilters, page: number, signal?: AbortSignal, countryCode?: string, countryId?: number) {
    return (
      await $http.get<ProductsIndexResponse>({
        url: '/dashboard/products',
        ...(countryCode ? { countryCode, suppressForbiddenRedirect: true } : {}),
        query: { ...serializeProductsFilters(filters), ...(countryId ? { country_id: countryId } : {}), page },
        signal,
        suppressErrorNotification: true,
      })
    ).data
  },
  async create(body: FormData | Record<string, unknown>, countryCode?: string) {
    const isFormData = body instanceof FormData
    return (
      await $http.post<ProductCreateResponse>({
        url: '/dashboard/products',
        ...(countryCode ? { countryCode, suppressForbiddenRedirect: true } : {}),
        data: body,
        ...(isFormData ? { isFormData: true } : {}),
        suppressSuccessNotification: true,
        suppressErrorNotification: true,
      })
    ).data
  },
  async show(
    id: number,
    signal?: AbortSignal,
    options?: { suppressForbiddenRedirect?: boolean; countryCode?: string }
  ) {
    return (
      await $http.get<RawProductDetailResponse>({
        url: `/dashboard/products/${id}`,
        ...(options?.countryCode ? { countryCode: options.countryCode } : {}),
        signal,
        suppressErrorNotification: true,
        ...(options?.suppressForbiddenRedirect ? { suppressForbiddenRedirect: true } : {}),
      })
    ).data
  },
  async update(id: number, body: FormData | Record<string, unknown>) {
    const isFormData = body instanceof FormData
    return (
      await $http.put<RawProductDetailResponse>({
        url: `/dashboard/products/${id}`,
        data: body,
        ...(isFormData ? { isFormData: true } : {}),
        suppressSuccessNotification: true,
        suppressErrorNotification: true,
      })
    ).data
  },
  async delete(id: number) {
    return (
      await $http.delete<ProductDeleteResponse>({
        url: `/dashboard/products/${id}`,
        suppressSuccessNotification: true,
        suppressErrorNotification: true,
      })
    ).data
  },
}

export const productsService = {
  async list(
    filters: ProductsFilters,
    page: number,
    signal?: AbortSignal,
    code?: string,
    countryId?: number
  ): Promise<PaginatedData<ProductListItem>> {
    const response = await productsHttpTransport.list(filters, page, signal, code, countryId)
    const items = response.data.map((raw) => normalizeProductIndexRow(raw, countryId))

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
  async create(payload: ProductCreatePayload, countryCode?: string) {
    const response = await productsHttpTransport.create(serializeProductCreate(payload), countryCode)
    return response.data
  },
  async show(
    id: number,
    signal?: AbortSignal,
    options?: { suppressForbiddenRedirect?: boolean; countryCode?: string }
  ) {
    return normalizeProductDetail((await productsHttpTransport.show(id, signal, options)).data)
  },
  async update(id: number, payload: ProductUpdatePayload) {
    // Transport failures (including 422) retain the existing Product error handling.
    const response = await productsHttpTransport.update(id, serializeProductUpdate(payload))
    if (payload.earnsLoyaltyPoints === undefined) return normalizeProductDetail(response.data)
    try {
      const product = normalizeProductDetail(response.data)
      if (product.id === id && product.earnsLoyaltyPoints === payload.earnsLoyaltyPoints) return product
    } catch {
      // A successful but incomplete response cannot establish whether the write persisted.
    }
    try {
      const product = normalizeProductDetail((await productsHttpTransport.show(id)).data)
      if (product.id === id && product.earnsLoyaltyPoints === payload.earnsLoyaltyPoints) return product
    } catch {
      // Read failure does not turn an acknowledged write into a definite mutation failure.
    }
    throw new ProductLoyaltyUpdateUnconfirmedError()
  },
  delete: (id: number) => productsHttpTransport.delete(id),
}
