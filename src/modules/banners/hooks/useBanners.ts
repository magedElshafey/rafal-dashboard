import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { bannersService } from '@/modules/banners/api/banners.service'
import { bannersKeys } from '@/modules/banners/queries/banners.keys'
import type { BannersFilters } from '@/modules/banners/types/banner.types'
import { emptyBannersFilters } from '@/modules/banners/utils/banner-filters'

export function useBanners(filters: BannersFilters = emptyBannersFilters) {
  const code = useDashboardCountry()?.code
  return useInfinitePaginatedQuery({
    queryKey: scopedKey(bannersKeys.list(filters), code),
    queryFn: (page, signal) =>
      code ? bannersService.list(page, signal, filters, code) : bannersService.list(page, signal, filters),
    retry: false,
  })
}
