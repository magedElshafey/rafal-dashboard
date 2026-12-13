import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { scopedKey } from '@/modules/countries/country-operation'
import { bannersService } from '@/modules/banners/api/banners.service'
import { bannersKeys } from '@/modules/banners/queries/banners.keys'
import type { BannersFilters } from '@/modules/banners/types/banner.types'
import { emptyBannersFilters } from '@/modules/banners/utils/banner-filters'
import { useContentCountryFilter } from '@/modules/countries/useContentCountryFilter'

export function useBanners(filters: BannersFilters = emptyBannersFilters) {
  const { code, countryId, enabled, all, pending, directoryError, retryDirectory } = useContentCountryFilter()
  const query = useInfinitePaginatedQuery({
    queryKey: [...scopedKey(bannersKeys.list(filters), code), all ? 'all' : countryId],
    queryFn: (page, signal) => {
      if (code && !all && !countryId) throw new Error('Country directory unavailable')
      return bannersService.list(page, signal, filters, code, countryId)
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
