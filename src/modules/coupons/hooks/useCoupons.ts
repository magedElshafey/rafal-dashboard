import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import { couponsService } from '@/modules/coupons/api/coupons.service'
import { couponsKeys } from '@/modules/coupons/queries/coupons.keys'
import type { CouponsFilters } from '@/modules/coupons/types/coupon.types'
import { emptyCouponsFilters, validCouponsDateRange } from '@/modules/coupons/utils/coupon-filters'

export function useCoupons(filters: CouponsFilters = emptyCouponsFilters) {
  const code = useDashboardCountry()?.code
  return useInfinitePaginatedQuery({
    queryKey: scopedKey(couponsKeys.list(filters), code),
    queryFn: (page, signal) =>
      code ? couponsService.list(page, signal, filters, code) : couponsService.list(page, signal, filters),
    enabled: validCouponsDateRange(filters),
    retry: false,
  })
}
