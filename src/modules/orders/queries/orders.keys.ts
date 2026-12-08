import type { OrdersFilters } from '../types/order.types'
import { countryQueryKey } from '@/modules/countries/country-query-key'
export const ordersKeys = {
  all: ['orders'] as const,
  lists: (code?: string) => [...countryQueryKey('orders', code), 'list'] as const,
  list: (filters: OrdersFilters, code?: string) => [...ordersKeys.lists(code), filters] as const,
  details: (code?: string) => [...countryQueryKey('orders', code), 'detail'] as const,
  detail: (id: number, code?: string) => [...ordersKeys.details(code), id] as const,
  statuses: (code?: string) => [...countryQueryKey('orders', code), 'statuses'] as const,
}
