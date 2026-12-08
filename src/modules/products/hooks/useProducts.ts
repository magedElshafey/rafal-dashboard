import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { productsService } from '@/modules/products/api/products.service'
import { productsKeys } from '@/modules/products/queries/products.keys'
import type { ProductsFilters } from '@/modules/products/types/product.types'
import { validProductsRanges } from '@/modules/products/utils/product-filters'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'

export function useProducts(filters: ProductsFilters, projectOffers = false) {
  const selected = useDashboardCountry()?.code
  const code = projectOffers ? selected : undefined
  return useInfinitePaginatedQuery({
    queryKey: code ? productsKeys.countryList(code, filters) : productsKeys.list(filters),
    queryFn: (page, signal) => code ? productsService.list(filters, page, signal, code) : productsService.list(filters, page, signal),
    enabled: validProductsRanges(filters),
    retry: false,
  })
}
