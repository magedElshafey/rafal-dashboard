import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { regionsService } from '@/modules/regions/api/regions.service'
import { regionsKeys } from '@/modules/regions/queries/regions.keys'
import type { RegionsFilters } from '@/modules/regions/types/region.types'
import { emptyRegionsFilters } from '@/modules/regions/utils/region-filters'

export function useRegions(filters: RegionsFilters = emptyRegionsFilters) {
  const code = useDashboardCountry()?.code
  return useInfinitePaginatedQuery({
    queryKey: scopedKey(regionsKeys.list(filters), code),
    queryFn: (page, signal) => (code ? regionsService.list(page, signal, filters, code) : regionsService.list(page, signal, filters)),
    retry: false,
  })
}
