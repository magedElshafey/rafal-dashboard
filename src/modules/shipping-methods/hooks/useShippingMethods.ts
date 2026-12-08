import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { shippingMethodsService } from '@/modules/shipping-methods/api/shipping-methods.service'
import { shippingMethodsKeys } from '@/modules/shipping-methods/queries/shipping-methods.keys'
import type { ShippingMethodsFilters } from '@/modules/shipping-methods/types/shipping-method.types'
import { emptyShippingMethodsFilters } from '@/modules/shipping-methods/utils/shipping-method-filters'

export function useShippingMethods(filters: ShippingMethodsFilters = emptyShippingMethodsFilters) {
  const code = useDashboardCountry()?.code
  return useInfinitePaginatedQuery({
    queryKey: scopedKey(shippingMethodsKeys.list(filters), code),
    queryFn: (page, signal) => (code ? shippingMethodsService.list(page, signal, filters, code) : shippingMethodsService.list(page, signal, filters)),
    retry: false,
  })
}
