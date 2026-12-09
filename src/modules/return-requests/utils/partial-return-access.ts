import { hasStaffPermission, type StaffClaims } from '@/modules/auth/utils/staff-authorization'
import { returnStatusSchema } from '../schemas/partial-return.commands'
import type { NegotiatedReturn, ReturnAccess } from '../types/partial-return.types'

export type ReturnActor = StaffClaims & { isAuthenticated: boolean; returnAccess: ReturnAccess | null }
export function canReadReturns(actor: ReturnActor, warehouseId?: number) {
  if (!actor.isAuthenticated || !actor.returnAccess || actor.returnAccess.read_scope === 'none') return false
  if (
    actor.returnAccess.read_scope === 'country' &&
    (hasStaffPermission(actor, 'returns.manage') || hasStaffPermission(actor, 'orders.refund'))
  )
    return true
  return (
    hasStaffPermission(actor, 'returns.receive') &&
    actor.returnAccess.warehouse_ids.length > 0 &&
    (warehouseId === undefined || actor.returnAccess.warehouse_ids.includes(warehouseId))
  )
}
export function canReceiveReturns(actor: ReturnActor, warehouseId: number) {
  return (
    canReadReturns(actor, warehouseId) &&
    hasStaffPermission(actor, 'returns.receive') &&
    actor.returnAccess?.warehouse_ids.includes(warehouseId) === true
  )
}
export function canAddParcelNote(actor: ReturnActor, detail: NegotiatedReturn) {
  return (
    detail.contract_kind === 'partial_returns_v1' &&
    canReadReturns(actor, detail.original_warehouse_id) &&
    (hasStaffPermission(actor, 'returns.manage') || canReceiveReturns(actor, detail.original_warehouse_id))
  )
}
type Action =
  | 'review'
  | 'receive'
  | 'quote_refund'
  | 'execute_refund'
  | 'reconcile'
  | 'close_without_refund'
  | 'view_bank_details'
  | 'approve_legacy'
  | 'reject_legacy'
export function canActOnReturn(actor: ReturnActor, detail: NegotiatedReturn, action: Action) {
  if (!canReadReturns(actor)) return false
  if (detail.contract_kind === 'legacy_return_v0') {
    return (
      actor.returnAccess?.read_scope === 'country' &&
      hasStaffPermission(actor, 'returns.manage') &&
      detail.status === 'pending' &&
      ((action === 'approve_legacy' && detail.legacy_capabilities.can_approve) ||
        (action === 'reject_legacy' && detail.legacy_capabilities.can_reject))
    )
  }
  if (!returnStatusSchema.safeParse(detail.status).success || action === 'approve_legacy' || action === 'reject_legacy')
    return false
  if (!canReadReturns(actor, detail.original_warehouse_id)) return false
  const capability = `can_${action}` as const
  if (
    !(capability in detail.staff_capabilities) ||
    detail.staff_capabilities[capability as keyof typeof detail.staff_capabilities] !== true
  )
    return false
  if (action === 'receive')
    return (
      ['approved', 'partially_approved'].includes(detail.status) &&
      canReceiveReturns(actor, detail.original_warehouse_id)
    )
  if (action === 'review')
    return detail.projection === 'staff' && detail.status === 'requested' && hasStaffPermission(actor, 'returns.manage')
  if (detail.status !== 'received') return false
  if (action === 'quote_refund') return true
  if (detail.projection !== 'staff' || !hasStaffPermission(actor, 'orders.refund')) return false
  if (action === 'reconcile') return detail.attempts.some((a) => a.status === 'unknown' || a.status === 'processing')
  if (detail.attempts.some((a) => ['unknown', 'processing', 'succeeded'].includes(a.status))) return false
  if (action === 'view_bank_details') return detail.method.kind === 'bank_transfer'
  if (action === 'execute_refund' && detail.method.kind === 'bank_transfer')
    return detail.staff_capabilities.can_view_bank_details
  return true
}
