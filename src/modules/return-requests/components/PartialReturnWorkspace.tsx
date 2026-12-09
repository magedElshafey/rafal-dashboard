import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { DashboardPageHeader } from '@/components/shared/dashboard/atoms/DashboardPageHeader'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/store/auth'
import { Routes } from '@/routes/routes'
import { withCountry } from '@/modules/countries/dashboard-country'
import { formatDateTime, resolveAppLocale } from '@/utils/date/date.helpers'
import type { StaffReturn, WarehouseReturn } from '../types/partial-return.types'
import { canActOnReturn } from '../utils/partial-return-access'
import { usePartialReturns } from '../hooks/usePartialReturns'
import { ReturnRequestBackLink } from './ReturnRequestWorkspace'
import { ReturnRequestDetailsSection } from './ReturnRequestDetailsSection'
import { ReturnRequestStatusBadge } from './ReturnRequestStatusBadge'
import { ReturnEvidenceGallery } from './ReturnEvidenceGallery'
import { ReturnReviewForm } from './ReturnReviewForm'
import { ReturnQuoteSummary } from './ReturnQuoteSummary'
import { ReturnReceiptForm } from './ReturnReceiptForm'
import { ReturnParcelNotes } from './ReturnParcelNotes'
import { ReturnRefundWorkspace } from './ReturnRefundWorkspace'
import { RefundHistory } from './RefundQuoteSummary'

export function PartialReturnWorkspace({
  detail,
  countryCode,
  disabled,
  refetch,
}: {
  detail: StaffReturn | WarehouseReturn
  countryCode: string
  disabled: boolean
  refetch: () => Promise<unknown>
}) {
  const { t, i18n } = useTranslation()
  const actor = useAuth()
  const [started] = useState(() => canActOnReturn(actor, detail, 'review'))
  const [receiptStarted] = useState(() => canActOnReturn(actor, detail, 'receive'))
  const [revision, setRevision] = useState(0)
  const date = (value: string) => formatDateTime(value, { locale: resolveAppLocale(i18n.language) })
  return (
    <div className="space-y-5" dir={t('returnRequests.direction')}>
      <DashboardPageHeader title={<bdi>{detail.reference}</bdi>} actions={<ReturnRequestBackLink />} />
      <div className="flex flex-wrap items-center gap-3">
        <ReturnRequestStatusBadge value={detail.status} />
        <bdi>{detail.order_number}</bdi>
        <span>
          {t('returnRequests.review.filters.warehouse_id')}: {detail.original_warehouse_id}
        </span>
        {detail.projection === 'staff' && (
          <Button variant="outline" asChild>
            <Link to={Routes.orderDetailPath(detail.order_id) + withCountry('', countryCode)}>
              {t('returnRequests.workspace.viewOrder')}
            </Link>
          </Button>
        )}
      </div>
      {detail.projection === 'staff' && (
        <p>
          <bdi>{detail.customer.display_name}</bdi> ·{' '}
          <time dateTime={detail.created_at}>{date(detail.created_at)}</time>
        </p>
      )}
      <ReturnRequestDetailsSection title={t('returnRequests.review.historical')}>
        <div className="grid gap-4 md:grid-cols-2">
          {detail.order_lines
            .filter(
              (item) =>
                detail.projection === 'staff' || detail.lines.some((line) => line.order_line_id === item.order_line_id)
            )
            .map((item) => (
              <article key={item.order_line_id} className="flex gap-3 rounded-md border p-3">
                {item.image_url && (
                  <img src={item.image_url} alt="" loading="lazy" className="size-20 rounded object-cover" />
                )}
                <div>
                  <h3 className="font-medium">
                    <bdi>{item.name}</bdi>
                  </h3>
                  <p>
                    <bdi>{item.variant}</bdi>
                  </p>
                  <p>
                    {t('returnRequests.review.engraving')}:{' '}
                    <bdi>{item.engraving_text ?? t('returnRequests.unavailable')}</bdi>
                  </p>
                  <p>
                    {t('returnRequests.review.purchased')}: {item.purchased_quantity}
                  </p>
                  <p>{t('returnRequests.review.line', { id: item.order_line_id })}</p>
                </div>
              </article>
            ))}
        </div>
      </ReturnRequestDetailsSection>
      {detail.projection === 'staff' ? (
        <>
          <ReturnRequestDetailsSection title={t('returnRequests.review.submitted')}>
            <div className="space-y-4">
              {detail.lines.map((line) => (
                <article key={line.order_line_id} className="space-y-2 rounded-md border p-4">
                  <h3 className="font-semibold">
                    <bdi>
                      {detail.order_lines.find((item) => item.order_line_id === line.order_line_id)?.name ??
                        t('returnRequests.review.line', { id: line.order_line_id })}
                    </bdi>
                  </h3>
                  <p>
                    {t('returnRequests.review.requested')}: {line.requested_quantity}
                  </p>
                  <p>{t(`returnRequests.reason.${line.reason_code}`)}</p>
                  <p className="whitespace-pre-wrap">
                    <bdi>{line.note}</bdi>
                  </p>
                  <ReturnEvidenceGallery
                    ids={line.evidence_ids}
                    orderNumber={detail.order_number}
                    countryCode={countryCode}
                  />
                  {line.approved_quantity !== null && (
                    <>
                      <p>
                        {t('returnRequests.review.approved')}: {line.approved_quantity} ·{' '}
                        {t('returnRequests.review.rejected')}: {line.rejected_quantity}
                      </p>
                      <p>
                        <bdi>{line.rejection_reason}</bdi>
                      </p>
                      <p>
                        {t('returnRequests.review.fault')}:{' '}
                        {t(
                          line.rafal_fault === null
                            ? 'returnRequests.unavailable'
                            : line.rafal_fault
                              ? 'returnRequests.review.yes'
                              : 'returnRequests.review.no'
                        )}
                      </p>
                    </>
                  )}
                </article>
              ))}
            </div>
          </ReturnRequestDetailsSection>
          {started || canActOnReturn(actor, detail, 'review') ? (
            <ReturnReviewForm
              key={revision}
              detail={detail}
              countryCode={countryCode}
              disabled={disabled}
              onReload={() => {
                void refetch().then(() => setRevision((value) => value + 1))
              }}
            />
          ) : (
            <p>{t('returnRequests.review.readOnly')}</p>
          )}
          {detail.instructions && (
            <p className="whitespace-pre-wrap">
              <strong>{t('returnRequests.review.instructions')}: </strong>
              <bdi>{detail.instructions}</bdi>
            </p>
          )}
          <ReturnQuoteSummary quote={detail.review_estimate ?? detail.submission_estimate} />
          <ReturnRequestDetailsSection title={t('returnRequests.workspace.lifecycle')}>
            <ol className="space-y-2">
              {detail.history.map((event, index) => (
                <li key={index}>
                  <ReturnRequestStatusBadge value={event.status} />{' '}
                  <time dateTime={event.occurred_at}>{date(event.occurred_at)}</time>
                </li>
              ))}
            </ol>
          </ReturnRequestDetailsSection>
          <ReturnRequestDetailsSection title={t('returnRequests.review.audit')}>
            <ul>
              {detail.audit.map((event, index) => (
                <li key={index}>
                  <bdi>{t(`returnRequests.review.auditActions.${event.action}`, { defaultValue: event.action })}</bdi> ·{' '}
                  {event.actor_id === null
                    ? t('returnRequests.review.system')
                    : t('returnRequests.review.actor', { id: event.actor_id })}{' '}
                  · <time dateTime={event.occurred_at}>{date(event.occurred_at)}</time>
                </li>
              ))}
            </ul>
          </ReturnRequestDetailsSection>
          <EarlierReturns orderId={detail.order_id} currentId={detail.id} countryCode={countryCode} />
        </>
      ) : (
        <ReturnRequestDetailsSection title={t('returnRequests.receipt.title')}>
          {detail.instructions && <p>{detail.instructions}</p>}
          {detail.lines.map((line) => (
            <div key={line.order_line_id} className="space-y-2 rounded-md border p-3">
              <p>
                {t('returnRequests.review.line', { id: line.order_line_id })} · {t('returnRequests.review.approved')}:{' '}
                {line.approved_quantity ?? 0}
              </p>
              {(line.approved_quantity ?? 0) > 0 && (
                <ReturnEvidenceGallery
                  ids={line.evidence_ids}
                  orderNumber={detail.order_number}
                  countryCode={countryCode}
                />
              )}
            </div>
          ))}
          {!canActOnReturn(actor, detail, 'receive') && <p>{t('returnRequests.review.readOnly')}</p>}
        </ReturnRequestDetailsSection>
      )}
      {(receiptStarted || canActOnReturn(actor, detail, 'receive')) && (
        <ReturnReceiptForm
          key={`receipt-${revision}`}
          detail={detail}
          countryCode={countryCode}
          disabled={disabled}
          onReload={() => {
            void refetch().then(() => setRevision((value) => value + 1))
          }}
        />
      )}
      {detail.receipt_confirmed_at && (
        <ReturnRequestDetailsSection title={t('returnRequests.receipt.recorded')}>
          <time dateTime={detail.receipt_confirmed_at}>{date(detail.receipt_confirmed_at)}</time>
          {detail.lines
            .filter((line) => line.receipt)
            .map((line) => (
              <div key={line.order_line_id} className="rounded-md border p-3">
                <h3>{detail.order_lines.find((item) => item.order_line_id === line.order_line_id)?.name}</h3>
                {(['sellable', 'damaged', 'nonmatching', 'missing'] as const).map((condition) => (
                  <p key={condition}>
                    {t(`returnRequests.receipt.${condition}`)}: {line.receipt![`${condition}_quantity`]}
                  </p>
                ))}
              </div>
            ))}
          <p>{detail.receipt_note}</p>
          {detail.receipt_evidence?.map((evidence) => (
            <div key={`${evidence.order_line_id}-${evidence.condition}`}>
              <p>
                {t('returnRequests.review.line', { id: evidence.order_line_id })} ·{' '}
                {t(`returnRequests.receipt.${evidence.condition}`)}: {evidence.note}
              </p>
              <ReturnEvidenceGallery
                ids={evidence.evidence_ids}
                orderNumber={detail.order_number}
                countryCode={countryCode}
              />
            </div>
          ))}
        </ReturnRequestDetailsSection>
      )}
      {detail.status === 'received' && (
        <ReturnRefundWorkspace
          key={`refund-${revision}`}
          detail={detail}
          countryCode={countryCode}
          disabled={disabled}
          onRefresh={refetch}
          onReload={() => {
            void refetch().then(() => setRevision((value) => value + 1))
          }}
        />
      )}
      {detail.projection === 'staff' &&
        (detail.attempts.length > 0 || detail.refund || detail.closure_reason === 'all_received_excluded') && (
          <RefundHistory detail={detail} />
        )}
      <ReturnParcelNotes detail={detail} countryCode={countryCode} disabled={disabled} />
    </div>
  )
}
function EarlierReturns({
  orderId,
  currentId,
  countryCode,
}: {
  orderId: number
  currentId: number
  countryCode: string
}) {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const query = usePartialReturns(countryCode, {
    order_id: orderId,
    page,
    per_page: 10,
    sort_by: 'created_at',
    sort_dir: 'asc',
  })
  return (
    <ReturnRequestDetailsSection title={t('returnRequests.review.earlier')}>
      {query.isLoading && <p role="status">{t('returnRequests.loading')}</p>}
      {query.isError && <Button onClick={() => void query.refetch()}>{t('returnRequests.retry')}</Button>}
      <ul>
        {query.data?.items
          .filter((item) => item.id !== currentId)
          .map((item) => (
            <li key={item.id}>
              <Link className="underline" to={Routes.returnRequestDetailPath(item.id) + withCountry('', countryCode)}>
                {item.contract_kind === 'partial_returns_v1'
                  ? item.reference
                  : t('returnRequests.requestTitle', { id: item.id })}
              </Link>{' '}
              <ReturnRequestStatusBadge value={item.status} />
            </li>
          ))}
      </ul>
      {query.data && (
        <div className="flex gap-2">
          <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>
            {t('returnRequests.review.previous')}
          </Button>
          <Button variant="outline" disabled={page >= query.data.meta.last_page} onClick={() => setPage(page + 1)}>
            {t('returnRequests.review.next')}
          </Button>
        </div>
      )}
    </ReturnRequestDetailsSection>
  )
}
