import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { categoriesService } from '@/modules/categories/api/categories.service'
import { categoriesKeys } from '@/modules/categories/queries/categories.keys'
import type { CategoriesFilters } from '@/modules/categories/types/category.types'
import { emptyCategoriesFilters, validCategoriesCreatedRange } from '@/modules/categories/utils/category-filters'
import { useContentCountryFilter } from '@/modules/countries/useContentCountryFilter'

export function useCategories(filters: CategoriesFilters = emptyCategoriesFilters, unfiltered = false) {
  const scope = useContentCountryFilter(unfiltered)
  const query = useInfinitePaginatedQuery({
    queryKey: [...categoriesKeys.list(filters), scope.code, scope.all ? 'all' : scope.countryId],
    queryFn: (page, signal) => {
      if (scope.code && !scope.all && !scope.countryId) throw new Error('Country directory unavailable')
      return categoriesService.list(filters, page, signal, scope.code, scope.countryId)
    },
    enabled: validCategoriesCreatedRange(filters) && scope.enabled,
    retry: false,
  })
  return {
    ...query,
    isLoading: query.isLoading || scope.pending,
    isError: query.isError || scope.directoryError,
    refetch: scope.directoryError ? scope.retryDirectory : query.refetch,
  }
}
