import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { citiesService } from '@/modules/cities/api/cities.service'
import { citiesKeys } from '@/modules/cities/queries/cities.keys'
import type { CitiesFilters } from '@/modules/cities/types/city.types'
import { emptyCitiesFilters } from '@/modules/cities/utils/city-filters'

export function useCities(filters: CitiesFilters = emptyCitiesFilters) {
  const code = useDashboardCountry()?.code
  return useInfinitePaginatedQuery({
    queryKey: scopedKey(citiesKeys.list(filters), code),
    queryFn: (page, signal) => (code ? citiesService.list(page, signal, filters, code) : citiesService.list(page, signal, filters)),
    retry: false,
  })
}
