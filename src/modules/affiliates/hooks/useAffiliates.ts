import { useDashboardCountryScope } from '@/modules/countries/useDashboardCountryRecord'
import { useAffiliateAccess } from '../config/affiliate-access'
import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { affiliatesService } from '@/modules/affiliates/api/affiliates.service'
import { affiliatesKeys } from '@/modules/affiliates/queries/affiliates.keys'
import type { AffiliateFilters } from '@/modules/affiliates/types/affiliate.types'
import { emptyAffiliateFilters } from '@/modules/affiliates/utils/affiliate-filters'

export function useAffiliates(filters: AffiliateFilters = emptyAffiliateFilters) {
  const allowed = useAffiliateAccess('view')
  const scope = useDashboardCountryScope(allowed)
  return useInfinitePaginatedQuery({
    queryKey: [...affiliatesKeys.list(filters), ...scope.key],
    queryFn: (page, signal) => affiliatesService.list(page, signal, filters, ...scope.requestIds()),
    enabled: scope.resolved && allowed,
    retry: false,
  })
}
