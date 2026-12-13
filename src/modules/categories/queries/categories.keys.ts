import type { CategoriesFilters } from '../types/category.types'
import type { Query } from '@tanstack/react-query'

export const categoriesKeys = {
  all: ['categories'] as const,
  lists: () => [...categoriesKeys.all, 'list'] as const,
  list: (filters: CategoriesFilters) => [...categoriesKeys.lists(), filters] as const,
  details: () => [...categoriesKeys.all, 'detail'] as const,
  detail: (id: number) => [...categoriesKeys.details(), id] as const,
}

export function affectedCategoryList(query: Query, countryIds: readonly (number | null | undefined)[]) {
  const key = query.queryKey
  if (key[0] !== 'categories' || key[1] !== 'list') return false
  const scope = key[4]
  return scope === 'all' || scope === undefined || countryIds.some((id) => id != null && id === scope)
}
