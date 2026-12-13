import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { regionsService } from '@/modules/regions/api/regions.service'
import { regionsKeys } from '@/modules/regions/queries/regions.keys'
import type { RegionsFilters } from '@/modules/regions/types/region.types'
import { emptyRegionsFilters } from '@/modules/regions/utils/region-filters'
import { useDashboardCountryRecord } from '@/modules/countries/useDashboardCountryRecord'

export function useRegions(filters: RegionsFilters = emptyRegionsFilters) {
  const code = useDashboardCountry()?.code
  const directory = useDashboardCountryRecord()
  const countryId = directory.country?.id
  const query = useInfinitePaginatedQuery({
    queryKey: [...scopedKey(regionsKeys.list(filters), code), countryId],
    queryFn: (page, signal) => {
      if (code && !countryId) throw new Error('Country directory unavailable')
      return regionsService.list(page, signal, filters, code, countryId)
    },
    enabled: !code || Boolean(countryId),
    retry: false,
  })
  return {
    ...query,
    isLoading: query.isLoading || (Boolean(code) && directory.isPending),
    isError: query.isError || (Boolean(code) && directory.isError),
    refetch: directory.isError ? directory.refetch : query.refetch,
  }
}
