import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { customersService } from '@/modules/customers/api/customers.service'
import { customersKeys } from '@/modules/customers/queries/customers.keys'
import { scopedKey } from '@/modules/countries/country-operation'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'

export function useCustomerOrders(id: number | null) {
  const code = useDashboardCountry()?.code
  return useInfinitePaginatedQuery({
    queryKey: scopedKey(customersKeys.ordersList(id ?? 0), code),
    queryFn: (page, signal) =>
      code
        ? customersService.orders(id as number, page, signal, code)
        : customersService.orders(id as number, page, signal),
    enabled: id !== null,
    retry: false,
  })
}
