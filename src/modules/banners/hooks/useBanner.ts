import { useQuery } from '@tanstack/react-query'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'

import { bannersService } from '@/modules/banners/api/banners.service'
import { bannersKeys } from '@/modules/banners/queries/banners.keys'

export function useBanner(id: number | null, enabled: boolean) {
  const code = useDashboardCountry()?.code
  return useQuery({
    queryKey: scopedKey(bannersKeys.detail(id ?? 0), code),
    queryFn: ({ signal }) =>
      code ? bannersService.show(id as number, signal, code) : bannersService.show(id as number, signal),
    enabled: enabled && id !== null,
    staleTime: 0,
    retry: false,
  })
}
