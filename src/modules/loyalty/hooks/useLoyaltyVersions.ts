import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { useQuery } from '@tanstack/react-query'

import { loyaltyService } from '@/modules/loyalty/api/loyalty.service'
import { loyaltyKeys } from '@/modules/loyalty/queries/loyalty.keys'

const HISTORY_PAGE_SIZE = 20

export function useLoyaltyVersions(page: number) {
  const code = useDashboardCountry()?.code
  return useQuery({
    queryKey: scopedKey(loyaltyKeys.history(page, HISTORY_PAGE_SIZE), code),
    queryFn: ({ signal }) =>
      code
        ? loyaltyService.getVersions(page, HISTORY_PAGE_SIZE, signal, code)
        : loyaltyService.getVersions(page, HISTORY_PAGE_SIZE, signal),
    retry: false,
    // Global refetchOnMount is disabled. Refresh only a stale/invalidated cached
    // history when its URL-driven tab becomes active again.
    refetchOnMount: true,
  })
}
