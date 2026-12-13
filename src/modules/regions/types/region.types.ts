import type { PaginatedDashboardResponse } from '@/types/dashboard-api.types'
import type { LocalizedName } from '@/types/localized-name.types'

export type Region = {
  id: number
  country_id?: number
  name: LocalizedName
  code: string | null
  is_active: boolean
  sort_order: number
  cities_count: number
  created_at: string
  updated_at: string
}

export type RegionFormValues = {
  countryId?: number | null
  name: LocalizedName
  code: string
  sortOrder: number | null
  isActive: boolean
}

export type RegionPayload = {
  countryId?: number | null
  name: LocalizedName
  code?: string
  sortOrder?: number | null
  isActive: boolean
}
export type RawRegion = Omit<Region, 'cities_count'> & { cities_count?: number }
export type RegionsIndexResponse = PaginatedDashboardResponse<RawRegion>
export type RawRegionResponse = { success: boolean; message: string; data: RawRegion }
export type RegionResponse = { success: boolean; message: string; data: Region }
export type DeleteRegionResponse = Omit<RegionResponse, 'data'>

export type RegionSortBy = 'sort_order' | 'name' | 'code' | 'created_at'
export type RegionSortDir = 'asc' | 'desc'

export type RegionsFilters = {
  isActive: boolean | null
  sortBy: RegionSortBy | null
  sortDir: RegionSortDir | null
}
