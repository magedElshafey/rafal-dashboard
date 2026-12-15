import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useDashboardCountry, withCountry } from '@/modules/countries/dashboard-country'
import { useAuth } from '@/store/auth'
import { hasStaffPermission } from '@/modules/auth/utils/staff-authorization'
import { Routes } from '@/routes/routes'
import type { OrderDetail } from '../types/order.types'
import { OrderDetailsSection } from './OrderDetailsSection'

export function OrderReturnsSection({ order }: { order?: OrderDetail }) {
  const { t } = useTranslation(),
    actor = useAuth(),
    country = useDashboardCountry()
  const view = hasStaffPermission(actor, 'returns.view')
  const orderQuery = order ? '?order_number=' + encodeURIComponent(order.orderNumber) : ''
  const orderReturnsPath = Routes.returnRequests + (country ? withCountry(orderQuery, country.code) : orderQuery)
  const labels: Record<string, string> = {
    in_progress: 'processing',
    partially_returned: 'partial',
    fully_returned: 'full',
  }
  if (order && ((order.returnLabel && labels[order.returnLabel]) || order.returns?.length)) {
    return (
      <OrderDetailsSection title={t('returnRequests.title')}>
        {order.returnLabel && labels[order.returnLabel] && (
          <p>{t('returnRequests.refund.orderLabel.' + labels[order.returnLabel])}</p>
        )}
        {view && order.returnLabel && labels[order.returnLabel] && !order.returns?.length && (
          <Link className="underline" to={orderReturnsPath}>
            {t('returnRequests.refund.orderReturns')}
          </Link>
        )}
        {order.returns?.map((row, index) => (
          <p key={row.id ?? index}>
            {row.id && view ? (
              <Link
                className="underline"
                to={Routes.returnRequestDetailPath(row.id) + withCountry('', country?.code ?? '')}
              >
                {row.reference || t('returnRequests.view')}
              </Link>
            ) : (
              row.reference
            )}{' '}
            {row.status?.label}
          </p>
        ))}
      </OrderDetailsSection>
    )
  }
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
      {view && summary.label !== 'none' && (
        <div className="flex flex-wrap gap-3">
          {summary.open_return_id && (
            <Link
              className="underline"
              to={Routes.returnRequestDetailPath(summary.open_return_id) + withCountry('', code)}
            >
              {t('returnRequests.refund.openReturn')}
            </Link>
          )}
          <Link className="underline" to={orderReturnsPath}>
            {t('returnRequests.refund.orderReturns')}
          </Link>
        </div>
      )}
    </OrderDetailsSection>
  )
}
