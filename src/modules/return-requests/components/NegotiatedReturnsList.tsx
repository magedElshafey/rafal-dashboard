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
import type { NegotiatedSummary } from '../types/partial-return.types'
import { ReturnRequestStatusBadge } from './ReturnRequestStatusBadge'

export function NegotiatedReturnsList({
  items,
  countryCode,
  expected = false,
}: {
  items: NegotiatedSummary[]
  countryCode: string
  expected?: boolean
}) {
  const { t, i18n } = useTranslation()
  const fields = expected
    ? ['reference', 'order', 'approved', 'warehouse', 'status', 'approvalDate', 'waiting']
    : ['reference', 'order', 'customer', 'requested', 'estimate', 'status', 'submissionDate', 'waiting']
  const label = (key: string) =>
    key === 'warehouse' ? t('returnRequests.review.filters.warehouse_id') : t(`returnRequests.review.${key}`)
  const values = (item: NegotiatedSummary) => {
    const legacy = item.contract_kind === 'legacy_return_v0'
    const staff = !legacy && item.projection === 'staff' ? item : null
    const created = legacy ? item.created_at : staff?.created_at
    const reference = legacy ? t('returnRequests.requestTitle', { id: item.id }) : item.reference
    if (expected && !legacy)
      return [
        <Link className="underline" to={Routes.returnRequestDetailPath(item.id) + withCountry('', countryCode)}>
          <bdi>{reference}</bdi>
        </Link>,
        <bdi>{item.order_number}</bdi>,
        item.approved_quantity ?? '—',
        item.original_warehouse_id,
        <ReturnRequestStatusBadge value={item.status} />,
        item.approved_at ? (
          <time dateTime={item.approved_at}>
            {formatDateTime(item.approved_at, { locale: resolveAppLocale(i18n.language) })}
          </time>
        ) : (
          '—'
        ),
        item.approved_at
          ? t('returnRequests.review.waitingDays', {
              count: Math.max(0, Math.floor((Date.now() - Date.parse(item.approved_at)) / 86400000)),
            })
          : '—',
      ]
    return [
      <Link className="underline" to={Routes.returnRequestDetailPath(item.id) + withCountry('', countryCode)}>
        <bdi>{reference}</bdi>
      </Link>,
      <bdi>{legacy ? item.order.order_number : item.order_number}</bdi>,
      <bdi>{legacy ? item.user.name : (staff?.customer_display_name ?? t('returnRequests.unavailable'))}</bdi>,
      staff?.requested_quantity ?? '—',
      staff?.estimated_amount ? (
        <bdi>
          {staff.estimated_amount} {staff.currency}
        </bdi>
      ) : (
        '—'
      ),
      <ReturnRequestStatusBadge value={item.status} />,
      created ? (
        <time dateTime={created}>{formatDateTime(created, { locale: resolveAppLocale(i18n.language) })}</time>
      ) : (
        '—'
      ),
      created && ['pending', 'requested'].includes(item.status)
        ? t('returnRequests.review.waitingDays', {
            count: Math.max(0, Math.floor((Date.now() - Date.parse(created)) / 86400000)),
          })
        : '—',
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
