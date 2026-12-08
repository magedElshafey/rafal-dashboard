import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { useQuery } from '@tanstack/react-query'

import { warehousesService } from '@/modules/warehouses/api/warehouses.service'
import { warehousesKeys } from '@/modules/warehouses/queries/warehouses.keys'

export function useWarehouse(id: number | null, enabled: boolean) {
  const code = useDashboardCountry()?.code
  return useQuery({
    queryKey: scopedKey(warehousesKeys.detail(id ?? 0), code),
    queryFn: ({ signal }) => (code ? warehousesService.show(id as number, signal, code) : warehousesService.show(id as number, signal)),
    enabled: enabled && id !== null,
    staleTime: 0,
    retry: false,
  })
}
