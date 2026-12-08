import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { useQuery } from '@tanstack/react-query'

import { aboutUsService } from '@/modules/about-us/api/about-us.service'
import { aboutUsKeys } from '@/modules/about-us/queries/about-us.keys'

export function useAboutUs() {
  const code = useDashboardCountry()?.code
  return useQuery({
    queryKey: scopedKey(aboutUsKeys.detail(), code),
    queryFn: ({ signal }) => (code ? aboutUsService.get(signal, code) : aboutUsService.get(signal)),
    retry: false,
  })
}
