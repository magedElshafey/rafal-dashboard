import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { ordersService } from '../api/orders.service'
import { ordersKeys } from '../queries/orders.keys'
import type { OrdersFilters } from '../types/order.types'
import { validOrdersDateRange } from '../utils/order-filters'
import { orderTransitionFeedback } from '../utils/order-errors'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { authorizedCountries } from '@/modules/countries/country-contract'
import { useAuth } from '@/store/auth'

export function useOrders(filters: OrdersFilters) {
  const code = useDashboardCountry()?.code
  return useInfinitePaginatedQuery({
    queryKey: ordersKeys.list(filters, code),
    queryFn: (page, signal) =>
      code ? ordersService.list(filters, page, signal, code) : ordersService.list(filters, page, signal),
    enabled: validOrdersDateRange(filters),
    retry: false,
  })
}
export function useOrderStatuses() {
  const code = useDashboardCountry()?.code
  return useQuery({
    queryKey: ordersKeys.statuses(code),
    queryFn: ({ signal }) => (code ? ordersService.statuses(signal, code) : ordersService.statuses(signal)),
    staleTime: 5 * 60 * 1000,
    retry: false,
  })
}
export function useOrder(id: number) {
  const code = useDashboardCountry()?.code
  return useQuery({
    queryKey: ordersKeys.detail(id, code),
    queryFn: ({ signal }) => (code ? ordersService.show(id, signal, code) : ordersService.show(id, signal)),
    enabled: Number.isSafeInteger(id) && id > 0,
    retry: false,
  })
}
type Transition = { id: number; status: string; code?: string; sessionVersion: number; authorization: number }

function stillAuthorized({ code, sessionVersion, authorization }: Transition) {
  const state = useAuth.getState()
  if (state.sessionVersion !== sessionVersion || state.returnAuthorizationGeneration !== authorization) return false
  if (!state.isAuthenticated) return false
  if (state.countryProfile === 'legacy') return true
  if (!code) return state.countryProfile === null
  return (
    state.countryProfile &&
    typeof state.countryProfile === 'object' &&
    authorizedCountries(state.countryProfile).some((country) => country.code === code)
  )
}

export function useUpdateOrderStatus(id: number) {
  const client = useQueryClient()
  const { i18n } = useTranslation()
  const code = useDashboardCountry()?.code
  const mutation = useMutation({
    mutationFn: (origin: Transition) => {
      if (!stillAuthorized(origin)) throw new Error('Order scope is no longer available')
      return origin.code
        ? ordersService.updateStatus(origin.id, origin.status, origin.code)
        : ordersService.updateStatus(origin.id, origin.status)
    },
    retry: false,
    onSuccess: async (response, origin) => {
      if (!stillAuthorized(origin)) return
      const detailKey = ordersKeys.detail(origin.id, origin.code)
      await client.cancelQueries({ queryKey: detailKey, exact: true })
      if (!stillAuthorized(origin)) return
      if (response.detail) client.setQueryData(detailKey, response.detail)
      toast.success(i18n.t('orders.updated'))
      await Promise.all([
        response.detail ? Promise.resolve() : client.invalidateQueries({ queryKey: detailKey, exact: true }),
        client.invalidateQueries({ queryKey: ordersKeys.lists(origin.code) }),
      ])
    },
    onError: (error, origin) => {
      if (stillAuthorized(origin) && orderTransitionFeedback(error, '').stale)
        void client.invalidateQueries({ queryKey: ordersKeys.detail(origin.id, origin.code), exact: true })
      // The confirmation dialog owns error feedback; no duplicate interceptor/hook toast.
    },
  })
  return {
    ...mutation,
    mutateAsync: (status: string) =>
      mutation.mutateAsync({
        id,
        status,
        code,
        sessionVersion: useAuth.getState().sessionVersion,
        authorization: useAuth.getState().returnAuthorizationGeneration,
      }),
  }
}
