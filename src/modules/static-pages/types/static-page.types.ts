import type { PaginatedDashboardResponse } from '@/types/dashboard-api.types'

export type StaticPageLocalizedText = {
  ar: string | null
  en: string | null
}

export type StaticPage = {
  id: number
  countryId?: number | null
  country?: { id: number; code: string; name?: string | { ar: string; en: string } } | null
  slug: string
  title: StaticPageLocalizedText
  content: StaticPageLocalizedText
  isPublished: boolean
  isSystem: boolean
  createdAt: string
  updatedAt: string
}

export type StaticPageFormValues = {
  countryId?: number | null
  slug: string
  title: { ar: string; en: string }
  content: { ar: string; en: string }
  isPublished: boolean
}

export type StaticPageCreatePayload = StaticPageFormValues
export type StaticPageUpdatePayload = StaticPageFormValues

export type StaticPageSortBy = 'created_at' | 'slug'
export type StaticPageSortDir = 'asc' | 'desc'

export type PagesFilters = {
  search: string
  isPublished: boolean | null
  sortBy: StaticPageSortBy | null
  sortDir: StaticPageSortDir | null
}

export type RawStaticPage = {
  id: number
  country_id?: number | null
  country?: StaticPage['country']
  slug: string
  title: Partial<Record<'ar' | 'en', string | null>>
  content: Partial<Record<'ar' | 'en', string | null>>
  is_published: boolean | 0 | 1
  is_system: boolean | 0 | 1
  created_at: string
  updated_at: string
}

export type StaticPagesIndexResponse = PaginatedDashboardResponse<RawStaticPage>
export type RawStaticPageResponse = {
  success: boolean
  message: string
  data: RawStaticPage
}

export type RawStaticPageUpdateResponse = {
  success: boolean
  message: string
  data?: RawStaticPage
}
