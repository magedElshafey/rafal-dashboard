import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { shippingMethodsService } from '@/modules/shipping-methods/api/shipping-methods.service'
import { shippingMethodsKeys } from '@/modules/shipping-methods/queries/shipping-methods.keys'
import type { ShippingMethodsFilters } from '@/modules/shipping-methods/types/shipping-method.types'
import { emptyShippingMethodsFilters } from '@/modules/shipping-methods/utils/shipping-method-filters'
import { useDashboardCountryRecord } from '@/modules/countries/useDashboardCountryRecord'

export function useShippingMethods(filters: ShippingMethodsFilters = emptyShippingMethodsFilters) {
  const code = useDashboardCountry()?.code
  const directory = useDashboardCountryRecord()
  const countryId = directory.country?.id
  const query = useInfinitePaginatedQuery({
    queryKey: [...scopedKey(shippingMethodsKeys.list(filters), code), countryId],
    queryFn: (page, signal) => {
      if (code && !countryId) throw new Error('Country directory unavailable')
      return shippingMethodsService.list(page, signal, filters, code, countryId)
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
