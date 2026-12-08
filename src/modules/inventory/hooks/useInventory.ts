import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { useQuery } from '@tanstack/react-query'
import { inventoryService } from '@/modules/inventory/api/inventory.service'
import { inventoryKeys } from '@/modules/inventory/queries/inventory.keys'

import type { InventoryFilters } from '../types/inventory.types'

export function useInventory(warehouseId: number, page: number, filters: InventoryFilters) {
  const code = useDashboardCountry()?.code
  return useQuery({
    queryKey: scopedKey(inventoryKeys.list(warehouseId, page, filters), code),
    queryFn: ({ signal }) => (code ? inventoryService.list(warehouseId, page, signal, filters, code) : inventoryService.list(warehouseId, page, signal, filters)),
    staleTime: 0,
    retry: false,
  })
}
