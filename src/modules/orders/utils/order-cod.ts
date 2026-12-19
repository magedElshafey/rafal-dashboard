import type { OrderDetail } from '../types/order.types'

export type CodAction = 'collected' | 'not-collected'

export function canUpdateCod(order: OrderDetail, action: CodAction) {
  if (order.payment.method !== 'cod' || order.payment.status !== 'pending_collection') return false
  return action === 'collected' ? ['shipped', 'delivered'].includes(order.status) : order.status === 'shipped'
}
