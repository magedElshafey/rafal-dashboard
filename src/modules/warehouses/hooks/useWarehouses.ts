import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { warehousesService } from '@/modules/warehouses/api/warehouses.service'
import { warehousesKeys } from '@/modules/warehouses/queries/warehouses.keys'
import type { WarehousesFilters } from '@/modules/warehouses/types/warehouse.types'
import { emptyWarehousesFilters, validWarehousesCreatedRange } from '@/modules/warehouses/utils/warehouse-filters'
import { countryQueryKey } from '@/modules/countries/country-query-key'

export function useWarehouses(filters: WarehousesFilters = emptyWarehousesFilters, countryCode?: string, enabled = true) {
  const selected = useDashboardCountry()?.code
  const code = countryCode ?? selected
  return useInfinitePaginatedQuery({
    queryKey: code
      ? [...countryQueryKey('warehouses', code), 'list', filters]
      : warehousesKeys.list(filters),
    queryFn: (page, signal) =>
      code
        ? warehousesService.list(page, signal, filters, code)
        : warehousesService.list(page, signal, filters),
    enabled: enabled && validWarehousesCreatedRange(filters),
    retry: false,
  })
}
