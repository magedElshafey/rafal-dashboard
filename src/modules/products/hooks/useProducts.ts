import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { productsService } from '@/modules/products/api/products.service'
import { productsKeys } from '@/modules/products/queries/products.keys'
import type { ProductsFilters } from '@/modules/products/types/product.types'
import { validProductsRanges } from '@/modules/products/utils/product-filters'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { useProductPriceCountries } from '../components/ProductPriceFields'

export function useProducts(filters: ProductsFilters, projectOffers = false) {
  const selected = useDashboardCountry()?.code
  const code = projectOffers ? selected : undefined
  const countries = useProductPriceCountries()
  const countryId = countries.data?.find((country) => country.code === code)?.id
  const query = useInfinitePaginatedQuery({
    queryKey: code ? productsKeys.countryList(code, filters) : productsKeys.list(filters),
    queryFn: (page, signal) => {
      if (code && countryId === undefined) throw new Error('Selected product country is unavailable')
      return productsService.list(filters, page, signal, code, countryId)
    },
    enabled: validProductsRanges(filters) && (!code || !countries.isPending),
    retry: false,
  })
  return { ...query, isResolvingCountry: Boolean(code && countries.isPending) }
}
