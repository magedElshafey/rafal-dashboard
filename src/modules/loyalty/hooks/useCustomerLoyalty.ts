import { useDashboardCountryRecord } from '@/modules/countries/useDashboardCountryRecord'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { useQuery } from '@tanstack/react-query'

import { loyaltyService } from '@/modules/loyalty/api/loyalty.service'
import { loyaltyKeys } from '@/modules/loyalty/queries/loyalty.keys'

export function useCustomerLoyalty(customerId: number, enabled: boolean) {
  const code = useDashboardCountry()?.code
  const { country } = useDashboardCountryRecord(enabled)
  return useQuery({
    queryKey: scopedKey(loyaltyKeys.customerSummary(customerId), code),
    queryFn: ({ signal }) =>
      code
        ? loyaltyService.getCustomerSummary(customerId, signal, country?.id)
        : loyaltyService.getCustomerSummary(customerId, signal),
    enabled: enabled && (!code || Boolean(country)),
    retry: false,
  })
}
