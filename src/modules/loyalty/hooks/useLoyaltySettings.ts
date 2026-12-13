import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { useQuery } from '@tanstack/react-query'

import { loyaltyService } from '@/modules/loyalty/api/loyalty.service'
import { loyaltyKeys } from '@/modules/loyalty/queries/loyalty.keys'

export function useLoyaltySettings() {
  const code = useDashboardCountry()?.code
  return useQuery({
    queryKey: scopedKey(loyaltyKeys.settings(), code),
    queryFn: ({ signal }) => (code ? loyaltyService.getSettings(signal, code) : loyaltyService.getSettings(signal)),
    retry: false,
  })
}
