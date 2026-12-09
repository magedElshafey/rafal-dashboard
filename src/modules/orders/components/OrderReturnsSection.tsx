import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useDashboardCountry, withCountry } from '@/modules/countries/dashboard-country'
import { useAuth } from '@/store/auth'
import { canReadReturns } from '@/modules/return-requests/utils/partial-return-access'
import { Routes } from '@/routes/routes'
import type { OrderDetail } from '../types/order.types'
import { OrderDetailsSection } from './OrderDetailsSection'

export function OrderReturnsSection({ order }: { order?: OrderDetail }) {
  const { t } = useTranslation(),
    actor = useAuth(),
    country = useDashboardCountry()
  if (!order?.returnSummary) return null
  const summary = order.returnSummary,
    code = country?.code ?? ''
  return (
    <OrderDetailsSection title={t('returnRequests.title')}>
      <p>{t(`returnRequests.refund.orderLabel.${summary.label}`)}</p>
      <p>
        {t('returnRequests.refund.prior')}:{' '}
        <bdi>
          {summary.refunded_total} {summary.currency}
        </bdi>
      </p>
      {order.returnLines?.map((line) => (
        <p key={line.order_line_id}>
          {t('returnRequests.review.line', { id: line.order_line_id })} · {t('returnRequests.refund.received')}:{' '}
          {line.received_quantity} · {t('returnRequests.refund.refunded')}: {line.refunded_quantity} ·{' '}
          <bdi>
            {line.refunded_amount} {summary.currency}
          </bdi>
        </p>
      ))}
      {canReadReturns(actor) && (
        <div className="flex flex-wrap gap-3">
          {summary.open_return_id && (
            <Link
              className="underline"
              to={Routes.returnRequestDetailPath(summary.open_return_id) + withCountry('', code)}
            >
              {t('returnRequests.refund.openReturn')}
            </Link>
          )}
          <Link className="underline" to={Routes.returnRequests + withCountry(`?order_id=${order.id}`, code)}>
            {t('returnRequests.refund.orderReturns')}
          </Link>
        </div>
      )}
    </OrderDetailsSection>
  )
}
