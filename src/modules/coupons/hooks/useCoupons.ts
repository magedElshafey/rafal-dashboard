import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { couponsService } from '@/modules/coupons/api/coupons.service'
import { couponsKeys } from '@/modules/coupons/queries/coupons.keys'
import type { CouponsFilters } from '@/modules/coupons/types/coupon.types'
import { emptyCouponsFilters, validCouponsDateRange } from '@/modules/coupons/utils/coupon-filters'
import { useDashboardCountryRecord } from '@/modules/countries/useDashboardCountryRecord'

export function useCoupons(filters: CouponsFilters = emptyCouponsFilters) {
  const code = useDashboardCountry()?.code
  const directory = useDashboardCountryRecord()
  const countryId = directory.country?.id
  const query = useInfinitePaginatedQuery({
    queryKey: [...scopedKey(couponsKeys.list(filters), code), countryId],
    queryFn: (page, signal) => {
      if (code && !countryId) throw new Error('Country directory unavailable')
      return couponsService.list(page, signal, filters, code, countryId)
    },
    enabled: validCouponsDateRange(filters) && (!code || Boolean(countryId)),
    retry: false,
  })
  return {
    ...query,
    isLoading: query.isLoading || (Boolean(code) && directory.isPending),
    isError: query.isError || (Boolean(code) && directory.isError),
    refetch: directory.isError ? directory.refetch : query.refetch,
  }
}
