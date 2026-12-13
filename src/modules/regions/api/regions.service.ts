import { countryRequest } from '@/modules/countries/country-operation'
import type {
  DeleteRegionResponse,
  RawRegion,
  RawRegionResponse,
  RegionsFilters,
  RegionPayload,
  RegionResponse,
  RegionsIndexResponse,
} from '@/modules/regions/types/region.types'
import { emptyRegionsFilters, serializeRegionsFilters } from '@/modules/regions/utils/region-filters'
import { $http } from '@/utils/http'

export function serializeRegion(payload: RegionPayload) {
  const body = new FormData()
  if (payload.countryId !== undefined && payload.countryId !== null) body.set('country_id', String(payload.countryId))
  body.set('name[ar]', payload.name.ar.trim())
  body.set('name[en]', payload.name.en.trim())
  const code = payload.code?.trim()
  if (code) body.set('code', code)
  if (payload.sortOrder !== undefined && payload.sortOrder !== null) {
    body.set('sort_order', String(payload.sortOrder))
  }
  body.set('is_active', payload.isActive ? '1' : '0')
  return body
}

function normalizeRegion(region: RawRegion) {
  return { ...region, name: { ...region.name }, cities_count: region.cities_count ?? 0 }
}

function normalizeResponse(response: RawRegionResponse): RegionResponse {
  return { ...response, data: normalizeRegion(response.data) }
}

const regionsHttpTransport = {
  async list(
    page: number,
    signal?: AbortSignal,
    filters: RegionsFilters = emptyRegionsFilters,
    countryCode?: string,
    countryId?: number
  ) {
    return (
      await $http.get<RegionsIndexResponse>({
        url: '/dashboard/regions',
        ...countryRequest(countryCode),
        query: { ...serializeRegionsFilters(filters), ...(countryId ? { country_id: countryId } : {}), page },
        signal,
        suppressErrorNotification: true,
      })
    ).data
  },
  async create(payload: RegionPayload, countryCode?: string) {
    return (
      await $http.post<RawRegionResponse>({
        url: '/dashboard/regions',
        ...countryRequest(countryCode),
        data: serializeRegion(payload),
        isFormData: true,
        suppressSuccessNotification: true,
        suppressErrorNotification: true,
      })
    ).data
  },
  async update(id: number, payload: RegionPayload, countryCode?: string) {
    return (
      await $http.put<RawRegionResponse>({
        url: `/dashboard/regions/${id}`,
        ...countryRequest(countryCode),
        data: serializeRegion(payload),
        isFormData: true,
        suppressSuccessNotification: true,
        suppressErrorNotification: true,
      })
    ).data
  },
  async delete(id: number, countryCode?: string) {
    return (
      await $http.delete<DeleteRegionResponse>({
        url: `/dashboard/regions/${id}`,
        ...countryRequest(countryCode),
        suppressSuccessNotification: true,
        suppressErrorNotification: true,
      })
    ).data
  },
}

export const regionsService = {
  async list(
    page: number,
    signal?: AbortSignal,
    filters: RegionsFilters = emptyRegionsFilters,
    countryCode?: string,
    countryId?: number
  ): Promise<PaginatedData<ReturnType<typeof normalizeRegion>>> {
    const response = await regionsHttpTransport.list(page, signal, filters, countryCode, countryId)
    const items = response.data.map(normalizeRegion)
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
  async create(payload: RegionPayload, countryCode?: string) {
    return normalizeResponse(await regionsHttpTransport.create(payload, countryCode))
  },
  async update(id: number, payload: RegionPayload, countryCode?: string) {
    return normalizeResponse(await regionsHttpTransport.update(id, payload, countryCode))
  },
  delete: (id: number, countryCode?: string) => regionsHttpTransport.delete(id, countryCode),
}
