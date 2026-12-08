import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { useQuery } from '@tanstack/react-query'

import { settingsService } from '@/modules/settings/api/settings.service'
import { settingsKeys } from '@/modules/settings/queries/settings.keys'

export function useSettings() {
  const code = useDashboardCountry()?.code
  return useQuery({
    queryKey: scopedKey(settingsKeys.detail(), code),
    queryFn: ({ signal }) => (code ? settingsService.get(signal, code) : settingsService.get(signal)),
    retry: false,
  })
}
