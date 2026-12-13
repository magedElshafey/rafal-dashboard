import { normalizeCategory } from '@/modules/categories/api/category.mapper'

import type {
  Category,
  CategoriesFilters,
  CategoryPayload,
  CategoryResponse,
  DeleteCategoryResponse,
  RawCategoriesIndexResponse,
  RawCategoryResponse,
} from '@/modules/categories/types/category.types'
import { serializeCategoriesFilters } from '@/modules/categories/utils/category-filters'
import { $http } from '@/utils/http'
import { countryRequest } from '@/modules/countries/country-operation'

function normalizeResponse(response: RawCategoryResponse): CategoryResponse {
  return { ...response, data: normalizeCategory(response.data) }
}

export function serializeCategory(payload: CategoryPayload) {
  const body = new FormData()
  if (payload.country_id !== undefined)
    body.set('country_id', payload.country_id === null ? '' : String(payload.country_id))
  body.set('name[ar]', payload.name.ar)
  body.set('name[en]', payload.name.en)
  body.set('is_active', payload.is_active ? '1' : '0')
  body.set('sort_order', String(payload.sort_order))
  body.set('parent_id', payload.parent_id === null ? '' : String(payload.parent_id))
  if (payload.parent_id === null) {
    if (payload.description) {
      body.set('description[ar]', payload.description.ar)
      body.set('description[en]', payload.description.en)
    }
    if (payload.image) body.set('image', payload.image)
  }
  return body
}

const categoriesHttpTransport = {
  async list(filters: CategoriesFilters, page: number, signal?: AbortSignal, countryCode?: string, countryId?: number) {
    const response = await $http.get<RawCategoriesIndexResponse>({
      url: '/dashboard/categories',
      ...countryRequest(countryCode),
      query: { ...serializeCategoriesFilters(filters), ...(countryId ? { country_id: countryId } : {}), page },
      signal,
      suppressErrorNotification: true,
    })
    return response.data
  },
  async show(id: number, signal?: AbortSignal) {
    const response = await $http.get<RawCategoryResponse>({
      url: `/dashboard/categories/${id}`,
      signal,
      suppressErrorNotification: true,
    })
    return response.data
  },
  async create(payload: CategoryPayload) {
    const response = await $http.post<RawCategoryResponse>({
      url: '/dashboard/categories',
      data: serializeCategory(payload),
      isFormData: true,
      suppressSuccessNotification: true,
      suppressErrorNotification: true,
    })
    return response.data
  },
  async update(id: number, payload: CategoryPayload) {
    const response = await $http.put<RawCategoryResponse>({
      url: `/dashboard/categories/${id}`,
      data: serializeCategory(payload),
      isFormData: true,
      suppressSuccessNotification: true,
      suppressErrorNotification: true,
    })
    return response.data
  },
  async delete(id: number) {
    const response = await $http.delete<DeleteCategoryResponse>({
      url: `/dashboard/categories/${id}`,
      suppressSuccessNotification: true,
      suppressErrorNotification: true,
    })
    return response.data
  },
}

export const categoriesService = {
  async list(
    filters: CategoriesFilters,
    page: number,
    signal?: AbortSignal,
    countryCode?: string,
    countryId?: number
  ): Promise<PaginatedData<Category>> {
    const response = await categoriesHttpTransport.list(filters, page, signal, countryCode, countryId)
    if (
      response.success !== true ||
      !Array.isArray(response.data) ||
      !response.meta ||
      !Number.isFinite(response.meta.current_page) ||
      !Number.isFinite(response.meta.last_page) ||
      !Number.isFinite(response.meta.total)
    )
      throw new Error('Invalid categories response')
    const items = response.data.map(normalizeCategory)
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
  async show(id: number, signal?: AbortSignal) {
    return normalizeResponse(await categoriesHttpTransport.show(id, signal))
  },
  async create(payload: CategoryPayload) {
    return normalizeResponse(await categoriesHttpTransport.create(payload))
  },
  async update(id: number, payload: CategoryPayload) {
    return normalizeResponse(await categoriesHttpTransport.update(id, payload))
  },
  delete: (id: number) => categoriesHttpTransport.delete(id),
}
