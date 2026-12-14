import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { productsService } from '@/modules/products/api/products.service'
import { productsKeys } from '@/modules/products/queries/products.keys'
import type { ProductsFilters } from '@/modules/products/types/product.types'
import { validProductsRanges } from '@/modules/products/utils/product-filters'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { useProductPriceCountries } from '../components/ProductPriceFields'

export function useProducts(filters: ProductsFilters, scope: boolean | { countryId: number | null } = false) {
  const selected = useDashboardCountry()?.code
  const countries = useProductPriceCountries()
  const explicit = typeof scope === 'object'
  const owner = explicit ? countries.data?.find((country) => country.id === scope.countryId) : undefined
  const code = explicit ? owner?.code : scope ? selected : undefined
  const countryId = explicit
    ? (scope.countryId ?? undefined)
    : countries.data?.find((country) => country.code === code)?.id
  const unresolved = explicit && countryId !== undefined && (!owner || countries.isError)
  const key = code ? productsKeys.countryList(code, filters) : productsKeys.list(filters)
  const query = useInfinitePaginatedQuery({
    queryKey: unresolved ? [...productsKeys.all, 'unresolved-owner', countryId, filters] : key,
    queryFn: (page, signal) => {
      if (unresolved || (code && countryId === undefined)) throw new Error('Selected product country is unavailable')
      return productsService.list(filters, page, signal, code, countryId)
    },
    enabled: validProductsRanges(filters) && !unresolved && (!code || !countries.isPending),
    retry: false,
  })
  return {
    ...query,
    isLoading: query.isLoading || (unresolved && countries.isPending),
    isError: query.isError || (unresolved && !countries.isPending),
    refetch: unresolved ? countries.refetch : query.refetch,
    isResolvingCountry: Boolean((code || unresolved) && countries.isPending),
  }
}
