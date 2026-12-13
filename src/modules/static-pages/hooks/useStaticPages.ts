import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { scopedKey } from '@/modules/countries/country-operation'
import { staticPagesService } from '@/modules/static-pages/api/static-pages.service'
import { staticPagesKeys } from '@/modules/static-pages/queries/static-pages.keys'
import type { PagesFilters } from '@/modules/static-pages/types/static-page.types'
import { emptyPagesFilters } from '@/modules/static-pages/utils/static-page-filters'
import { useContentCountryFilter } from '@/modules/countries/useContentCountryFilter'

export function useStaticPages(filters: PagesFilters = emptyPagesFilters) {
  const { code, countryId, enabled, all, pending, directoryError, retryDirectory } = useContentCountryFilter()
  const query = useInfinitePaginatedQuery({
    queryKey: [...scopedKey(staticPagesKeys.list(filters), code), all ? 'all' : countryId],
    queryFn: (page, signal) => {
      if (code && !all && !countryId) throw new Error('Country directory unavailable')
      return staticPagesService.list(page, signal, filters, code, countryId)
    },
    enabled,
    retry: false,
  })
  return {
    ...query,
    isLoading: query.isLoading || pending,
    isError: query.isError || directoryError,
    refetch: directoryError ? retryDirectory : query.refetch,
  }
}
