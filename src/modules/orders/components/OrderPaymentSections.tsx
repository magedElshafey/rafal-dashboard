import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDateTime, resolveAppLocale } from '@/utils/date/date.helpers'
import type { OrderDetail } from '../types/order.types'
import { OrderDetailsFacts, OrderDetailsSection } from './OrderDetailsSection'
import { OrderStatusBadge } from './OrderStatusBadge'
import { orderMoneyLabel, paymentMethodLabel } from '../utils/order-presentation'

export function OrderPaymentSections({ order }: { order?: OrderDetail }) {
  const { t, i18n } = useTranslation()
  const payment = order?.payment
  const paymentFacts: [string, ReactNode][] = [
    [
      t('orders.method'),
      payment?.methodLabel ?? (payment?.method.trim() ? paymentMethodLabel(payment.method, t) : '—'),
    ],
    [
      t('orders.fields.paymentStatus'),
      payment ? <OrderStatusBadge payment value={payment.status} label={payment.statusLabel} /> : '—',
    ],
    ...(payment?.method === 'cod' && payment.codAmountToCollect != null && order
      ? [
          [
            t('orders.codCollection'),
            orderMoneyLabel(payment.codAmountToCollect, order.money.currency, i18n.language),
          ] as [string, ReactNode],
        ]
      : []),
    [t('orders.reference'), payment?.reference?.trim() || '—'],
    [t('orders.paidAt'), formatDateTime(payment?.paidAt, { locale: resolveAppLocale(i18n.language) }) || '—'],
  ]
  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-2">
      <OrderDetailsSection title={t('orders.payment')}>
        <OrderDetailsFacts loading={!order} facts={paymentFacts} />
      </OrderDetailsSection>
      <OrderDetailsSection title={t('orders.fields.warehouse')}>
        <OrderDetailsFacts
          loading={!order}
          facts={[
            [t('orders.name'), order?.warehouse?.name.trim() || '—'],
            [t('orders.id'), order?.warehouse?.id ?? '—'],
          ]}
        />
      </OrderDetailsSection>
    </div>
  )
}
