import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  ResponsiveDataDesktop,
  ResponsiveDataTable,
  ResponsiveDataTableRow,
  ResponsiveDataTableCell,
  ResponsiveDataMobileCards,
  ResponsiveDataMobileCard,
  ResponsiveDataFact,
} from '@/components/shared/data-display/ResponsiveDataLayout'
import { Routes } from '@/routes/routes'
import { withCountry } from '@/modules/countries/dashboard-country'
import { formatDateTime, resolveAppLocale } from '@/utils/date/date.helpers'
import type { ReturnRow } from '../api/laravel-returns.service'
import { ReturnRequestStatusBadge } from './ReturnRequestStatusBadge'

export function NegotiatedReturnsList({
  items,
  countryCode,
  expected = false,
  onSelect,
}: {
  items: ReturnRow[]
  countryCode: string
  onSelect?: (id: number) => void
  expected?: boolean
}) {
  const { t, i18n } = useTranslation()
  const fields = expected
    ? ['reference', 'order', 'approved', 'warehouse', 'status', 'approvalDate', 'waiting']
    : ['reference', 'order', 'customer', 'requested', 'estimate', 'status', 'submissionDate', 'waiting']
  const label = (key: string) =>
    key === 'warehouse' ? t('returnRequests.review.filters.warehouse_id') : t(`returnRequests.review.${key}`)
  const values = (item: ReturnRow) => {
    const date = expected ? item.approved_at : item.created_at
    const status = item.status?.label ? (
      <>
        <ReturnRequestStatusBadge value={item.status.value} label={item.status.label} />
        {item.has_refund_error && <span className="block">{t('returnRequests.refund.failed')}</span>}
      </>
    ) : (
      '—'
    )
    const reference = onSelect ? (
      <button type="button" className="underline" onClick={() => onSelect(item.id)}>
        {item.reference}
      </button>
    ) : (
      <Link className="underline" to={Routes.returnRequestDetailPath(item.id) + withCountry('', countryCode)}>
        <bdi>{item.reference}</bdi>
      </Link>
    )
    const when = date ? (
      <time dateTime={date}>{formatDateTime(date, { locale: resolveAppLocale(i18n.language) })}</time>
    ) : (
      '—'
    )
    const wait = item.waiting_days == null ? '—' : t('returnRequests.review.waitingDays', { count: item.waiting_days })
    return expected
      ? [reference, item.order_number, item.units_approved ?? '—', item.warehouse?.name ?? '—', status, when, wait]
      : [
          reference,
          item.order_number,
          item.customer?.name?.trim() || '—',
          item.units_requested ?? '—',
          item.estimated_total ?? '—',
          status,
          when,
          wait,
        ]
  }
  return (
    <>
      <ResponsiveDataDesktop>
        <ResponsiveDataTable columns={fields.map((id) => ({ id, header: label(id) }))}>
          {items.map((item) => (
            <ResponsiveDataTableRow key={item.id}>
              {values(item).map((value, index) => (
                <ResponsiveDataTableCell key={fields[index]}>{value}</ResponsiveDataTableCell>
              ))}
            </ResponsiveDataTableRow>
          ))}
        </ResponsiveDataTable>
      </ResponsiveDataDesktop>
      <ResponsiveDataMobileCards>
        {items.map((item) => {
          const cells = values(item)
          return (
            <ResponsiveDataMobileCard
              key={item.id}
              title={cells[0]}
              subtitle={cells[1]}
              facts={cells.slice(2).map((cell, index) => (
                <ResponsiveDataFact key={fields[index + 2]} label={label(fields[index + 2])}>
                  {cell}
                </ResponsiveDataFact>
              ))}
            />
          )
        })}
      </ResponsiveDataMobileCards>
    </>
  )
}
