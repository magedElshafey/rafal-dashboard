import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useAuth } from '@/store/auth'
import { ordersKeys } from '@/modules/orders/queries/orders.keys'
import { returnRequestsService } from '../api/return-requests.service'
import { returnRequestsKeys } from '../queries/return-requests.keys'
import type { ReturnRequestDecisionPayload } from '../types/return-request.types'
import type { ReturnRequestsFilters } from '../types/return-request.types'
import { emptyReturnRequestsFilters, validReturnRequestsDateRange } from '../utils/return-request-filters'
import { invalidateReturnCommand, isReturnScopeCurrent, returnScope } from '../queries/partial-returns.keys'
import { canActOnReturn } from '../utils/partial-return-access'
import type { LegacyReturn } from '../types/partial-return.types'

export function useReturnRequests(filters: ReturnRequestsFilters = emptyReturnRequestsFilters) {
  const code = useDashboardCountry()?.code
  return useInfiniteQuery({
    queryKey: scopedKey(returnRequestsKeys.list(filters), code),
    queryFn: ({ pageParam, signal }) =>
      code
        ? returnRequestsService.list(filters, pageParam, signal, code)
        : returnRequestsService.list(filters, pageParam, signal),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => lastPage.nextPage,
    enabled: validReturnRequestsDateRange(filters),
    retry: false,
  })
}

export function useReturnRequest(id: number) {
  const code = useDashboardCountry()?.code
  return useQuery({
    queryKey: scopedKey(returnRequestsKeys.detail(id), code),
    queryFn: ({ signal }) =>
      code ? returnRequestsService.show(id, signal, code) : returnRequestsService.show(id, signal),
    enabled: Number.isSafeInteger(id) && id > 0,
    retry: false,
  })
}

export function useDecideReturnRequest(id: number, negotiated?: LegacyReturn) {
  const authorization = useAuth((s) => s.returnAuthorizationGeneration)
  const code = useDashboardCountry()?.code
  const detailKey = scopedKey(returnRequestsKeys.detail(id), code)
  const listsKey = scopedKey(returnRequestsKeys.lists(), code)
  const client = useQueryClient()
  const { t } = useTranslation()
  const scope = returnScope(code ?? '')
  return useCountryOperationMutation(code, {
    mutationFn: ({ action, decisionNote }: ReturnRequestDecisionPayload) => {
      if (
        negotiated &&
        (!isReturnScopeCurrent(scope) ||
          !canActOnReturn(useAuth.getState(), negotiated, action === 'approve' ? 'approve_legacy' : 'reject_legacy'))
      )
        throw new Error('Return action unavailable')
      return action === 'approve'
        ? code
          ? returnRequestsService.approve(id, decisionNote, code)
          : returnRequestsService.approve(id, decisionNote)
        : code
          ? returnRequestsService.reject(id, decisionNote, code)
          : returnRequestsService.reject(id, decisionNote)
    },
    retry: false,
    onMutate: () => ({ authorization }),
    onSuccess: async (response, variables, origin) => {
      if (useAuth.getState().returnAuthorizationGeneration !== origin?.authorization) return
      if (negotiated) {
        await invalidateReturnCommand(client, scope, id, negotiated.order.id)
        return
      }
      void client.cancelQueries({ queryKey: detailKey, exact: true })
      const approvedDetail = variables.action === 'approve' ? response.detail : null
      if (approvedDetail) client.setQueryData(detailKey, approvedDetail)
      toast.success(
        t(variables.action === 'approve' ? 'returnRequests.feedback.approved' : 'returnRequests.feedback.rejected')
      )
      if (approvedDetail) {
        await Promise.all([
          client.invalidateQueries({ queryKey: listsKey }),
          client.invalidateQueries({
            queryKey: ordersKeys.detail(approvedDetail.order.id, code),
            exact: true,
            refetchType: 'none',
          }),
          client.invalidateQueries({ queryKey: ordersKeys.lists(code), refetchType: 'none' }),
        ])
      } else {
        await Promise.all([
          client.invalidateQueries({ queryKey: detailKey, exact: true }),
          client.invalidateQueries({ queryKey: listsKey }),
        ])
      }
    },
    onError: (_error, _variables, origin) => {
      if (useAuth.getState().returnAuthorizationGeneration !== origin?.authorization) return
      if (negotiated) {
        void invalidateReturnCommand(client, scope, id, negotiated.order.id)
        return
      }
      void client.invalidateQueries({ queryKey: detailKey, exact: true })
    },
  })
}
