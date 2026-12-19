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
import { canAccessStaffAction } from '@/modules/auth/utils/staff-authorization'
import { canUpdateCod, type CodAction } from '../utils/order-cod'
import type { OrderDetail } from '../types/order.types'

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

function stillAuthorized({
  code,
  sessionVersion,
  authorization,
}: Pick<Transition, 'code' | 'sessionVersion' | 'authorization'>) {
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
  const actionKey = ['orders', 'action', code, id]
  const mutation = useMutation({
    mutationKey: actionKey,
    mutationFn: (origin: Transition) => {
      if (client.isMutating({ mutationKey: actionKey }) > 1) throw new Error('Order action is already in progress')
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

export function useUpdateOrderCod(id: number) {
  const client = useQueryClient()
  const { i18n } = useTranslation()
  const code = useDashboardCountry()?.code
  const actionKey = ['orders', 'action', code, id]
  const mutation = useMutation({
    mutationKey: actionKey,
    retry: false,
    mutationFn: async ({
      action,
      note,
      origin,
      attempted,
    }: {
      action: CodAction
      note: string
      origin: Pick<Transition, 'code' | 'sessionVersion' | 'authorization'>
      attempted: { value: boolean }
    }) => {
      if (client.isMutating({ mutationKey: actionKey }) > 1) throw new Error('Order action is already in progress')
      if (!stillAuthorized(origin) || !canAccessStaffAction(useAuth.getState(), 'orders.update-status'))
        throw new Error('Order action is no longer available')
      const current = client.getQueryData<OrderDetail>(ordersKeys.detail(id, origin.code))
      if (!current || current.id !== id || !canUpdateCod(current, action))
        throw new Error('Order action is no longer available')
      attempted.value = true
      return ordersService.updateCodCollection(id, action, note, origin.code)
    },
    onSuccess: async (detail, { action, origin }) => {
      if (!stillAuthorized(origin) || !canAccessStaffAction(useAuth.getState(), 'orders.update-status')) return
      const key = ordersKeys.detail(id, origin.code)
      await client.cancelQueries({ queryKey: key, exact: true })
      if (!stillAuthorized(origin) || !canAccessStaffAction(useAuth.getState(), 'orders.update-status')) return
      client.setQueryData(key, detail)
      toast.success(i18n.t(action === 'collected' ? 'orders.cod.collectedSuccess' : 'orders.cod.notCollectedSuccess'))
      await client.invalidateQueries({ queryKey: ordersKeys.lists(origin.code) })
    },
    onError: async (_error, { origin, attempted }) => {
      if (attempted.value && stillAuthorized(origin))
        await client.invalidateQueries({ queryKey: ordersKeys.detail(id, origin.code), exact: true })
    },
  })
  return {
    ...mutation,
    mutateAsync: (action: CodAction, note: string) =>
      mutation.mutateAsync({
        action,
        note,
        attempted: { value: false },
        origin: {
          code,
          sessionVersion: useAuth.getState().sessionVersion,
          authorization: useAuth.getState().returnAuthorizationGeneration,
        },
      }),
  }
}
