import { useQuery } from '@tanstack/react-query'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'

import { staticPagesService } from '@/modules/static-pages/api/static-pages.service'
import { staticPagesKeys } from '@/modules/static-pages/queries/static-pages.keys'

export function useStaticPage(id: number | null) {
  const code = useDashboardCountry()?.code
  return useQuery({
    queryKey: scopedKey(staticPagesKeys.detail(id ?? 0), code),
    queryFn: ({ signal }) =>
      code ? staticPagesService.show(id as number, signal, code) : staticPagesService.show(id as number, signal),
    enabled: id !== null,
    retry: false,
  })
}
