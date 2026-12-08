import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { staticPagesService } from '@/modules/static-pages/api/static-pages.service'
import { staticPagesKeys } from '@/modules/static-pages/queries/static-pages.keys'
import type { PagesFilters } from '@/modules/static-pages/types/static-page.types'
import { emptyPagesFilters } from '@/modules/static-pages/utils/static-page-filters'

export function useStaticPages(filters: PagesFilters = emptyPagesFilters) {
  const code = useDashboardCountry()?.code
  return useInfinitePaginatedQuery({
    queryKey: scopedKey(staticPagesKeys.list(filters), code),
    queryFn: (page, signal) =>
      code ? staticPagesService.list(page, signal, filters, code) : staticPagesService.list(page, signal, filters),
    retry: false,
  })
}
