import type { ProductsFilters } from '../types/product.types'

export const productsKeys = {
  all: ['products'] as const,
  lists: () => [...productsKeys.all, 'list'] as const,
  countryLists: (code: string) => [...productsKeys.all, 'country', code, 'list'] as const,
  countryList: (code: string, filters: ProductsFilters) => [...productsKeys.countryLists(code), filters] as const,
  list: (filters: ProductsFilters) => [...productsKeys.lists(), filters] as const,
  details: () => [...productsKeys.all, 'detail'] as const,
  detail: (id: number) => [...productsKeys.details(), id] as const,
}
