import { rawOrderDetailSchema, rawOrderListItemSchema, rawOrderStatusSchema } from '../schemas/order.schema'
import type {
  OrderDetail,
  OrderListItem,
  OrderStatusDefinition,
  RawOrderDetail,
  RawOrderListItem,
} from '../types/order.types'

function identity(raw: RawOrderListItem | RawOrderDetail) {
  return {
    ...(raw.return_summary !== undefined ? { returnSummary: raw.return_summary } : {}),
    id: raw.id,
    orderNumber: raw.order_number,
    displayNumber: raw.display_number,
    status: raw.status,
    customer: raw.customer,
    warehouse: raw.warehouse,
    placedAt: raw.placed_at,
  }
}
export function normalizeOrderListItem(value: unknown): OrderListItem {
  const raw = rawOrderListItemSchema.parse(value)
  return {
    ...identity(raw),
    itemsCount: raw.items_count,
    total: raw.total,
    currency: raw.currency,
    paymentStatus: raw.payment_status,
    ...(raw.payment_method !== undefined ? { paymentMethod: raw.payment_method } : {}),
    ...(raw.payment_status_label !== undefined ? { paymentStatusLabel: raw.payment_status_label } : {}),
    ...(raw.cod_amount_to_collect !== undefined ? { codAmountToCollect: raw.cod_amount_to_collect } : {}),
    isGift: raw.is_gift === true || raw.is_gift === 1,
  }
}
export function normalizeOrderStatus(value: unknown): OrderStatusDefinition {
  const raw = rawOrderStatusSchema.parse(value)
  return { value: raw.value, label: raw.label, customerStatus: raw.customer_status }
}
export function normalizeOrderDetail(value: unknown): OrderDetail {
  const raw = rawOrderDetailSchema.parse(value)
  const address = raw.shipping_address
  const money = raw.money
  const gift = raw.gift
  return {
    ...identity(raw),
    customer: raw.customer,
    ...(raw.affiliate ? { affiliate: raw.affiliate } : {}),
    returns: raw.returns,
    returnLabel: raw.return_label,
    ...(raw.return_lines !== undefined ? { returnLines: raw.return_lines } : {}),
    shippingAddress: address
      ? {
          recipientName: address.recipient_name,
          recipientPhone: address.recipient_phone,
          city: address.city,
          district: address.district,
          streetDetails: address.street_details,
        }
      : null,
    items: raw.items.map((item) => ({
      id: item.id,
      productName: item.product_name,
      variantSku: item.variant_sku,
      variantAttributes: item.variant_attributes,
      quantity: item.quantity,
      unitPrice: item.unit_price,
      discountAmount: item.discount_amount,
      lineTotal: item.line_total,
      personalization: item.personalization,
    })),
    money: {
      subtotal: money.subtotal,
      discountTotal: money.discount_total,
      shippingFee: money.shipping_fee,
      personalizationTotal: money.personalization_total,
      giftWrapFee: money.gift_wrap_fee,
      ...(money.cod_fee !== undefined ? { codFee: money.cod_fee } : {}),
      taxableAmount: money.taxable_amount,
      vat: money.vat,
      total: money.total,
      currency: money.currency,
    },
    coupon: raw.coupon,
    ...(raw.first_order_discount !== undefined ? { firstOrderDiscount: raw.first_order_discount } : {}),
    loyalty: raw.loyalty
      ? {
          pointsEarned: raw.loyalty.points_earned,
          earnedStatus: raw.loyalty.earned_status,
          availableOn: raw.loyalty.available_on,
          returnWindowDays: raw.loyalty.return_window_days,
          pointsRedeemed: raw.loyalty.points_redeemed,
          amountApplied: raw.loyalty.amount_applied,
          amountDue: raw.loyalty.amount_due,
          valuePerPoint: raw.loyalty.value_per_point,
          pointsReturned: raw.loyalty.points_returned,
          amountPerPoint: raw.loyalty.amount_per_point,
          ruleVersionId: raw.loyalty.rule_version_id,
        }
      : null,
    payment: {
      method: raw.payment.method,
      ...(raw.payment.method_label !== undefined ? { methodLabel: raw.payment.method_label } : {}),
      status: raw.payment.status,
      ...(raw.payment.status_label !== undefined ? { statusLabel: raw.payment.status_label } : {}),
      ...(raw.payment.cod_amount_to_collect !== undefined
        ? { codAmountToCollect: raw.payment.cod_amount_to_collect }
        : {}),
      reference: raw.payment.reference,
      paidAt: raw.payment.paid_at,
    },
    statusHistory: raw.status_history.map((entry) => ({
      fromStatus: entry.from_status,
      toStatus: entry.to_status,
      note: entry.note,
      actorType: entry.actor_type,
      actorId: entry.actor_id,
      actorName: entry.actor_name,
      createdAt: entry.created_at,
    })),
    allowedTransitions: [...new Set(raw.allowed_transitions)],
    cancelledAt: raw.cancelled_at,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    gift: gift
      ? {
          isAnonymous: gift.is_anonymous === true || gift.is_anonymous === 1,
          message: gift.message,
          wrap: gift.wrap === true || gift.wrap === 1,
          wrapFee: gift.wrap_fee,
          buyer: gift.buyer,
          recipient: {
            name: gift.recipient.name,
            phone: gift.recipient.phone,
            city: gift.recipient.city,
            district: gift.recipient.district,
            streetDetails: gift.recipient.street_details,
          },
        }
      : null,
    ...(raw.gift_details !== undefined
      ? {
          giftDetails: raw.gift_details
            ? {
                recipientName: raw.gift_details.recipient_name ?? null,
                recipientPhone: raw.gift_details.recipient_phone ?? null,
                senderDisplay:
                  raw.gift_details.is_anonymous === true || raw.gift_details.is_anonymous === 1
                    ? null
                    : (raw.gift_details.sender_display ?? null),
                isAnonymous: raw.gift_details.is_anonymous === true || raw.gift_details.is_anonymous === 1,
                cardText: raw.gift_details.card_text ?? null,
                hidePrice: raw.gift_details.hide_price === true || raw.gift_details.hide_price === 1,
              }
            : null,
        }
      : {}),
  }
}
