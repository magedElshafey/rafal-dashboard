import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { hasStaffPermission } from '@/modules/auth/utils/staff-authorization'
import {
  laravelReturns,
  permitted,
  type ReturnDetail,
  type ReturnCommand as LaravelCommand,
} from '../api/laravel-returns.service'
import { useDashboardCountryRecord } from '@/modules/countries/useDashboardCountryRecord'
import { ordersKeys } from '@/modules/orders/queries/orders.keys'
import { useAuth } from '@/store/auth'
import { partialReturnsService } from '../api/partial-returns.service'
import {
  invalidateReturnCommand,
  isReturnScopeCurrent,
  partialReturnsKeys,
  returnScope,
  type ReturnScope,
} from '../queries/partial-returns.keys'
import { canActOnReturn, canReadReturns, canReceiveReturns, canAddParcelNote } from '../utils/partial-return-access'
import type * as Wire from '../types/partial-return.types'
import { reviewInputFor, receiptInputFor, refundInputFor, closeInputFor } from '../schemas/partial-return.validation'

function useReturnScope(countryCode: string) {
  useAuth((s) => s.sessionVersion)
  useAuth((s) => s.returnAuthorizationGeneration)
  useAuth((s) => s.countryProfile)
  return returnScope(countryCode)
}
export function useReturnParcelNote(countryCode: string, detail: Wire.StaffReturn | Wire.WarehouseReturn) {
  const scope = useReturnScope(countryCode)
  const client = useQueryClient()
  return useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async ({ data, key }: { data: Wire.ParcelNoteInput; key: string }) => {
      if (!isReturnScopeCurrent(scope) || !canAddParcelNote(useAuth.getState(), detail) || data.return_id !== detail.id)
        throw new Error('Return action unavailable')
      return partialReturnsService.addParcelNote(detail.order_id, data, key, { countryCode })
    },
    onSettled: () => invalidateReturnCommand(client, scope, detail.id, detail.order_id, true),
  })
}
export function usePartialReturns(countryCode: string, filters: Wire.PartialReturnFilters = {}, enabled = true) {
  const scope = useReturnScope(countryCode)
  return useQuery({
    queryKey: partialReturnsKeys.list(scope, filters),
    enabled:
      enabled &&
      isReturnScopeCurrent(scope) &&
      (filters.view === 'expected'
        ? filters.warehouse_id !== undefined && canReceiveReturns(useAuth.getState(), filters.warehouse_id)
        : canReadReturns(useAuth.getState(), filters.warehouse_id)),
    retry: false,
    queryFn: async ({ signal }) => {
      const result = await partialReturnsService.list(filters, { countryCode, signal })
      if (!isReturnScopeCurrent(scope)) throw new Error('Return scope changed')
      return result
    },
  })
}
export function usePartialReturn(countryCode: string, id: number) {
  const scope = useReturnScope(countryCode)
  return useQuery({
    queryKey: partialReturnsKeys.detail(scope, id),
    enabled: Number.isSafeInteger(id) && id > 0 && isReturnScopeCurrent(scope) && canReadReturns(useAuth.getState()),
    retry: false,
    queryFn: async ({ signal }) => {
      const result = await partialReturnsService.show(id, { countryCode, signal })
      if (!isReturnScopeCurrent(scope)) throw new Error('Return scope changed')
      return result
    },
  })
}
type ReturnCommand = { key: string } & (
  | { action: 'review'; data: Wire.ReviewInput }
  | { action: 'receive'; data: Wire.ReceiptInput }
  | { action: 'refund'; data: Wire.RefundInput }
  | { action: 'reconcile'; attemptId: number; data: Wire.ExpectedVersions }
  | { action: 'closeWithoutRefund'; data: Wire.CloseInput }
)
const actionCapability = {
  review: 'review',
  receive: 'receive',
  refund: 'execute_refund',
  reconcile: 'reconcile',
  closeWithoutRefund: 'close_without_refund',
} as const
export function usePartialReturnCommand(countryCode: string, detail: Wire.NegotiatedReturn) {
  const scope = useReturnScope(countryCode)
  const client = useQueryClient()
  const mutation = useMutation({
    mutationKey: [...partialReturnsKeys.scope(scope), 'command', detail.id],
    retry: false,
    gcTime: 0,
    mutationFn: async ({
      command,
      scope,
      detail,
    }: {
      command: ReturnCommand
      scope: ReturnScope
      detail: Wire.NegotiatedReturn
    }) => {
      if (!isReturnScopeCurrent(scope) || !canActOnReturn(useAuth.getState(), detail, actionCapability[command.action]))
        throw new Error('Return action unavailable')
      const context = { countryCode: scope.countryCode }
      if (detail.contract_kind !== 'partial_returns_v1') throw new Error('Legacy workflow unsupported')
      switch (command.action) {
        case 'review':
          if (detail.projection !== 'staff') throw new Error('Staff projection required')
          return partialReturnsService.review(
            detail.id,
            reviewInputFor(detail).parse(command.data),
            command.key,
            context
          )
        case 'receive':
          return partialReturnsService.receive(
            detail.id,
            receiptInputFor(detail).parse(command.data),
            command.key,
            context
          )
        case 'refund':
          if (detail.projection !== 'staff') throw new Error('Staff projection required')
          return partialReturnsService.refund(
            detail.id,
            refundInputFor(detail).parse(command.data),
            command.key,
            context
          )
        case 'reconcile':
          return partialReturnsService.reconcile(detail.id, command.attemptId, command.data, command.key, context)
        case 'closeWithoutRefund':
          if (detail.projection !== 'staff') throw new Error('Staff projection required')
          return partialReturnsService.closeWithoutRefund(
            detail.id,
            closeInputFor(detail).parse(command.data),
            command.key,
            context
          )
      }
    },
    onSuccess: async ({ result }, origin) => {
      await invalidateReturnCommand(client, origin.scope, result.return_id, result.order_id)
    },
    onError: async (_error, { scope, detail }) => {
      await invalidateReturnCommand(
        client,
        scope,
        detail.id,
        detail.contract_kind === 'legacy_return_v0' ? detail.order.id : detail.order_id
      )
    },
  })
  return {
    ...mutation,
    mutate: (command: ReturnCommand) => mutation.mutate({ command, scope, detail }),
    mutateAsync: (command: ReturnCommand) => mutation.mutateAsync({ command, scope, detail }),
    replayAsync: (command: ReturnCommand, original: Wire.NegotiatedReturn) => {
      if (
        original.id !== detail.id ||
        !isReturnScopeCurrent(scope) ||
        !canActOnReturn(useAuth.getState(), detail, actionCapability[command.action])
      )
        return Promise.reject(new Error('Return replay unavailable'))
      // Only the caller's frozen command is replayed. Validate against its original
      // snapshot; the server checks current authorization before its idempotency record.
      return mutation.mutateAsync({ command, scope, detail: original })
    },
  }
}
export function useLaravelList(country: string, expected: boolean, filters: Record<string, string>, enabled: boolean) {
  const scope = useReturnScope(country),
    { i18n } = useTranslation()
  const directory = useDashboardCountryRecord(enabled)
  const countryId = directory.country?.code === country ? directory.country.id : undefined
  const query = useQuery({
    queryKey: [...partialReturnsKeys.lists(scope), 'laravel', i18n.language, countryId, expected, filters],
    retry: false,
    enabled:
      enabled &&
      !!countryId &&
      isReturnScopeCurrent(scope) &&
      hasStaffPermission(useAuth.getState(), expected ? 'returns.receive' : 'returns.view'),
    queryFn: ({ signal }) => {
      if (!countryId) throw new Error('Country directory unavailable')
      return laravelReturns.list(country, countryId, expected, filters, signal)
    },
  })
  return {
    ...query,
    isLoading: query.isLoading || (!!country && directory.isPending),
    isError: query.isError || (!countryId && !directory.isPending),
    refetch: countryId ? query.refetch : directory.refetch,
  }
}
export function useLaravelDetail(country: string, id: number) {
  const scope = useReturnScope(country),
    { i18n } = useTranslation()
  return useQuery({
    queryKey: [...partialReturnsKeys.detail(scope, id), 'laravel', i18n.language],
    retry: false,
    enabled: isReturnScopeCurrent(scope) && hasStaffPermission(useAuth.getState(), 'returns.view'),
    queryFn: ({ signal }) => laravelReturns.detail(country, id, signal),
  })
}
export function useLaravelCommand(country: string, detail: ReturnDetail, expectedWarehouseRow = false) {
  const scope = useReturnScope(country),
    client = useQueryClient()
  return useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async (command: LaravelCommand) => {
      if (!isReturnScopeCurrent(scope) || !permitted(useAuth.getState(), detail, command.action, expectedWarehouseRow))
        throw new Error('Return action unavailable')
      await laravelReturns.command(country, detail.id, command)
    },
    onSettled: async () => {
      if (!isReturnScopeCurrent(scope)) return
      await Promise.all([
        client.invalidateQueries({ queryKey: partialReturnsKeys.detail(scope, detail.id) }),
        client.invalidateQueries({ queryKey: partialReturnsKeys.lists(scope) }),
        ...(detail.order?.id
          ? [client.invalidateQueries({ queryKey: ordersKeys.detail(detail.order.id, country) })]
          : []),
        client.invalidateQueries({ queryKey: ordersKeys.lists(country), refetchType: 'none' }),
      ])
    },
  })
}
