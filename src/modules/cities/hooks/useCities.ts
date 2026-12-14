import { useDashboardCountryRecord } from '@/modules/countries/useDashboardCountryRecord'
import { scopedKey } from '@/modules/countries/country-operation'
import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { citiesService } from '@/modules/cities/api/cities.service'
import { citiesKeys } from '@/modules/cities/queries/cities.keys'
import type { CitiesFilters } from '@/modules/cities/types/city.types'
import { emptyCitiesFilters } from '@/modules/cities/utils/city-filters'

export function useCities(filters: CitiesFilters = emptyCitiesFilters) {
  const directory = useDashboardCountryRecord()
  const { code } = directory
  const countryId = directory.isError ? undefined : directory.country?.id
  const awaitingCountry = Boolean(code && !countryId)
  const key = scopedKey(citiesKeys.list(filters), code)
  const query = useInfinitePaginatedQuery({
    queryKey: code ? [...key, countryId] : key,
    enabled: !awaitingCountry,
    queryFn: (page, signal) => {
      if (!code) return citiesService.list(page, signal, filters)
      if (!countryId) throw new Error('Country directory unavailable')
      return citiesService.list(page, signal, filters, code, countryId)
    },
    retry: false,
  })
  return {
    ...query,
    isLoading: awaitingCountry ? directory.isPending : query.isLoading,
    isError: awaitingCountry ? !directory.isPending : query.isError,
    isFetching: awaitingCountry ? directory.isFetching : query.isFetching,
    refetch: awaitingCountry ? directory.refetch : query.refetch,
  }
}
