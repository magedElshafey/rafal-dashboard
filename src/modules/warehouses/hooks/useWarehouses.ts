import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { warehousesService } from '@/modules/warehouses/api/warehouses.service'
import { warehousesKeys } from '@/modules/warehouses/queries/warehouses.keys'
import type { WarehousesFilters } from '@/modules/warehouses/types/warehouse.types'
import { emptyWarehousesFilters, validWarehousesCreatedRange } from '@/modules/warehouses/utils/warehouse-filters'
import { countryQueryKey } from '@/modules/countries/country-query-key'

export function useWarehouses(filters: WarehousesFilters = emptyWarehousesFilters, countryCode?: string) {
  return useInfinitePaginatedQuery({
    queryKey: countryCode
      ? [...countryQueryKey('warehouses', countryCode), 'list', filters]
      : warehousesKeys.list(filters),
    queryFn: (page, signal) =>
      countryCode
        ? warehousesService.list(page, signal, filters, countryCode)
        : warehousesService.list(page, signal, filters),
    enabled: validWarehousesCreatedRange(filters),
    retry: false,
  })
}
