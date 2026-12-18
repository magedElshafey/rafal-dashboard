import { countryRequest } from '@/modules/countries/country-operation'
import type {
  DeleteShippingMethodResponse,
  RawShippingMethod,
  RawShippingMethodResponse,
  ShippingMethod,
  ShippingMethodCreatePayload,
  ShippingMethodResponse,
  ShippingMethodsIndexResponse,
  ShippingMethodsFilters,
  ShippingMethodUpdatePayload,
} from '@/modules/shipping-methods/types/shipping-method.types'
import {
  emptyShippingMethodsFilters,
  serializeShippingMethodsFilters,
} from '@/modules/shipping-methods/utils/shipping-method-filters'
import { toApiBoolean } from '@/utils/api/serialize-api-boolean'
import { $http } from '@/utils/http'

function assertPickupPrice(payload: { isPickup?: boolean; price?: string | number }) {
  if (payload.isPickup === true && Number(payload.price) !== 0) {
    throw new Error('Pickup shipping methods must include a zero price')
  }
}

export function serializeShippingMethodCreate(payload: ShippingMethodCreatePayload) {
  assertPickupPrice(payload)
  if (!Number.isSafeInteger(payload.countryId) || Number(payload.countryId) <= 0)
    throw new Error('Shipping country is required')
  const body = new FormData()
  body.set('country_id', String(payload.countryId))
  body.set('code', payload.code.trim())
  body.set('name[ar]', payload.name.ar.trim())
  body.set('name[en]', payload.name.en.trim())
  body.set('eta_label[ar]', payload.etaLabel.ar.trim())
  body.set('eta_label[en]', payload.etaLabel.en.trim())
  body.set('is_pickup', String(toApiBoolean(payload.isPickup)))
  body.set('free_with_free_shipping_products', String(toApiBoolean(payload.freeWithFreeShippingProducts)))
  body.set('price', String(payload.price))
  if (payload.sortOrder !== null) body.set('sort_order', String(payload.sortOrder))
  body.set('is_active', String(toApiBoolean(payload.isActive)))
  return body
}

export function serializeShippingMethodUpdate(payload: ShippingMethodUpdatePayload) {
  assertPickupPrice(payload)
  if (payload.countryId !== undefined && (!Number.isSafeInteger(payload.countryId) || Number(payload.countryId) <= 0))
    throw new Error('Shipping country is invalid')
  if (payload.countryId !== undefined && payload.price === undefined)
    throw new Error('A new country requires a new price')
  const body = new FormData()
  if (payload.countryId !== undefined) body.set('country_id', String(payload.countryId))
  if (payload.code !== undefined) body.set('code', payload.code.trim())
  if (payload.nameAr !== undefined) body.set('name[ar]', payload.nameAr.trim())
  if (payload.nameEn !== undefined) body.set('name[en]', payload.nameEn.trim())
  if (payload.etaLabelAr !== undefined) body.set('eta_label[ar]', payload.etaLabelAr.trim())
  if (payload.etaLabelEn !== undefined) body.set('eta_label[en]', payload.etaLabelEn.trim())
  if (payload.isPickup !== undefined) body.set('is_pickup', String(toApiBoolean(payload.isPickup)))
  if (payload.freeWithFreeShippingProducts !== undefined)
    body.set('free_with_free_shipping_products', String(toApiBoolean(payload.freeWithFreeShippingProducts)))
  if (payload.price !== undefined) body.set('price', String(payload.price))
  if (payload.sortOrder !== undefined) body.set('sort_order', String(payload.sortOrder))
  if (payload.isActive !== undefined) body.set('is_active', String(toApiBoolean(payload.isActive)))
  return body
}

export function normalizeShippingMethod(raw: RawShippingMethod): ShippingMethod {
  if (typeof raw.price !== 'string' && typeof raw.price !== 'number')
    throw new Error('Shipping method price is unavailable')
  return {
    id: raw.id,
    ...(raw.country_id !== undefined ? { countryId: raw.country_id } : {}),
    ...(raw.currency !== undefined ? { currency: raw.currency } : {}),
    code: raw.code,
    name: { ...raw.name },
    etaLabel: { ...raw.eta_label },
    price: String(raw.price),
    isPickup: raw.is_pickup,
    freeWithFreeShippingProducts: raw.free_with_free_shipping_products ?? false,
    isActive: raw.is_active,
    sortOrder: raw.sort_order,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  }
}

function normalizeResponse(response: RawShippingMethodResponse): ShippingMethodResponse {
  return { ...response, data: normalizeShippingMethod(response.data) }
}

const shippingMethodsHttpTransport = {
  async list(
    page: number,
    signal?: AbortSignal,
    filters: ShippingMethodsFilters = emptyShippingMethodsFilters,
    countryCode?: string,
    countryId?: number
  ) {
    return (
      await $http.get<ShippingMethodsIndexResponse>({
        url: '/dashboard/shipping-methods',
        ...countryRequest(countryCode),
        query: { ...serializeShippingMethodsFilters(filters), ...(countryId ? { country_id: countryId } : {}), page },
        signal,
        suppressErrorNotification: true,
      })
    ).data
  },
  async create(body: FormData, countryCode?: string) {
    return (
      await $http.post<RawShippingMethodResponse>({
        url: '/dashboard/shipping-methods',
        ...countryRequest(countryCode),
        data: body,
        isFormData: true,
        suppressSuccessNotification: true,
        suppressErrorNotification: true,
      })
    ).data
  },
  async update(id: number, body: FormData, countryCode?: string) {
    return (
      await $http.put<RawShippingMethodResponse>({
        url: `/dashboard/shipping-methods/${id}`,
        ...countryRequest(countryCode),
        data: body,
        isFormData: true,
        suppressSuccessNotification: true,
        suppressErrorNotification: true,
      })
    ).data
  },
  async delete(id: number, countryCode?: string) {
    return (
      await $http.delete<DeleteShippingMethodResponse>({
        url: `/dashboard/shipping-methods/${id}`,
        ...countryRequest(countryCode),
        suppressSuccessNotification: true,
        suppressErrorNotification: true,
      })
    ).data
  },
}

export const shippingMethodsService = {
  async show(id: number, signal?: AbortSignal, countryCode?: string) {
    const response = await $http.get<RawShippingMethodResponse>({
      url: `/dashboard/shipping-methods/${id}`,
      signal,
      ...countryRequest(countryCode),
      suppressErrorNotification: true,
    })
    const result = normalizeResponse(response.data)
    if (result.data.id !== id) throw new Error('Shipping method identity mismatch')
    return result.data
  },
  async list(
    page: number,
    signal?: AbortSignal,
    filters: ShippingMethodsFilters = emptyShippingMethodsFilters,
    countryCode?: string,
    countryId?: number
  ): Promise<PaginatedData<ShippingMethod>> {
    const response = await shippingMethodsHttpTransport.list(page, signal, filters, countryCode, countryId)
    const items = response.data.map(normalizeShippingMethod)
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
  async create(payload: ShippingMethodCreatePayload, countryCode?: string) {
    return normalizeResponse(
      await shippingMethodsHttpTransport.create(serializeShippingMethodCreate(payload), countryCode)
    )
  },
  async update(id: number, payload: ShippingMethodUpdatePayload, countryCode?: string) {
    return normalizeResponse(
      await shippingMethodsHttpTransport.update(id, serializeShippingMethodUpdate(payload), countryCode)
    )
  },
  delete: (id: number, countryCode?: string) => shippingMethodsHttpTransport.delete(id, countryCode),
}
