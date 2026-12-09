import type { QueryClient } from '@tanstack/react-query'
import { ordersKeys } from '@/modules/orders/queries/orders.keys'
import { returnRequestsKeys } from './return-requests.keys'
import { scopedKey } from '@/modules/countries/country-operation'
import { authorizedCountries } from '@/modules/countries/country-contract'
import { useAuth } from '@/store/auth'
import type { PartialReturnFilters } from '../types/partial-return.types'

export type ReturnScope = { actorId: number | null; session: number; authorization: number; countryCode: string }
export function returnScope(countryCode: string): ReturnScope {
  const state = useAuth.getState()
  return {
    actorId: state.admin?.id ?? null,
    session: state.sessionVersion,
    authorization: state.returnAuthorizationGeneration,
    countryCode,
  }
}
export function isReturnScopeCurrent(scope: ReturnScope) {
  const state = useAuth.getState()
  const current = returnScope(scope.countryCode)
  return (
    state.isAuthenticated &&
    scope.actorId !== null &&
    JSON.stringify(scope) === JSON.stringify(current) &&
    (state.countryProfile === 'legacy' ||
      (typeof state.countryProfile === 'object' &&
        state.countryProfile !== null &&
        authorizedCountries(state.countryProfile).some((c) => c.code === scope.countryCode)))
  )
}
export const partialReturnsKeys = {
  scope: (scope: ReturnScope) =>
    [
      'return-requests',
      'country',
      scope.countryCode,
      'partial_returns_v1',
      scope.actorId,
      scope.session,
      scope.authorization,
    ] as const,
  lists: (scope: ReturnScope) => [...partialReturnsKeys.scope(scope), 'list'] as const,
  list: (scope: ReturnScope, filters: PartialReturnFilters) => [...partialReturnsKeys.lists(scope), filters] as const,
  detail: (scope: ReturnScope, id: number) => [...partialReturnsKeys.scope(scope), 'detail', id] as const,
}
export async function invalidateReturnCommand(
  client: QueryClient,
  scope: ReturnScope,
  returnId: number,
  orderId: number,
  parcelNoteOnly = false
) {
  if (!isReturnScopeCurrent(scope)) return
  await Promise.all([
    client.invalidateQueries({ queryKey: partialReturnsKeys.detail(scope, returnId), exact: true }),
    client.invalidateQueries({ queryKey: ordersKeys.detail(orderId, scope.countryCode), exact: true }),
    ...(!parcelNoteOnly
      ? [
          client.invalidateQueries({ queryKey: partialReturnsKeys.lists(scope) }),
          client.invalidateQueries({ queryKey: scopedKey(returnRequestsKeys.lists(), scope.countryCode) }),
          client.invalidateQueries({ queryKey: ordersKeys.lists(scope.countryCode), refetchType: 'none' }),
        ]
      : []),
  ])
}
