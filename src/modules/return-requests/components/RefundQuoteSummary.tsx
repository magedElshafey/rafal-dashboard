import { useTranslation } from 'react-i18next'
import type { ReturnQuote, StaffReturn } from '../types/partial-return.types'

export function RefundQuoteSummary({ quote }: { quote: ReturnQuote }) {
  const { t } = useTranslation()
  return (
    <section aria-label={t('returnRequests.refund.quote')} className="space-y-2 rounded-md border p-4">
      <h3 className="font-semibold">
        {t('returnRequests.refund.quote')}:{' '}
        <bdi>
          {quote.amount} {quote.currency}
        </bdi>
      </h3>
      <p>{t('returnRequests.refund.proposal')}</p>
      {quote.lines.map((line) => (
        <p key={line.order_line_id}>
          {t('returnRequests.review.line', { id: line.order_line_id })}: {t('returnRequests.refund.eligible')}{' '}
          {line.quantity} ·{' '}
          <bdi>
            {line.amount} {quote.currency}
          </bdi>{' '}
          · {t('returnRequests.review.vat')}:{' '}
          <bdi>
            {line.vat} {quote.currency}
          </bdi>
        </p>
      ))}
      <p>
        {t('returnRequests.review.vat')}:{' '}
        <bdi>
          {quote.vat} {quote.currency}
        </bdi>
      </p>
      <p>{t(`returnRequests.review.fees.${quote.fees_eligibility}`)}</p>
      {quote.fees.map((fee) => (
        <p key={fee.code}>
          {t(`returnRequests.refund.${fee.code}`)}:{' '}
          <bdi>
            {fee.amount} {quote.currency}
          </bdi>{' '}
          · {t('returnRequests.review.vat')}:{' '}
          <bdi>
            {fee.vat} {quote.currency}
          </bdi>
        </p>
      ))}
      <p>
        {t('returnRequests.refund.remaining')}:{' '}
        <bdi>
          {quote.remaining_paid} {quote.currency}
        </bdi>
      </p>
      <p>
        {t('returnRequests.refund.prior')}:{' '}
        <bdi>
          {quote.prior_refunded_total} {quote.currency}
        </bdi>
      </p>
      <p>
        {t(`returnRequests.refund.${quote.method.kind}`)} ·{' '}
        <bdi>
          {quote.method.provider_label} {quote.method.masked_destination}
        </bdi>
      </p>
      {!quote.cap_passed && <p role="alert">{t('returnRequests.refund.cap')}</p>}
    </section>
  )
}
export function RefundHistory({ detail }: { detail: StaffReturn }) {
  const { t } = useTranslation()
  return (
    <section className="space-y-3 rounded-md border p-4" aria-label={t('returnRequests.refund.history')}>
      <h2 className="font-semibold">{t('returnRequests.refund.history')}</h2>
      {detail.refund && (
        <>
          <h3>
            {t('returnRequests.refund.settled')}:{' '}
            <bdi>
              {detail.refund.amount} {detail.currency}
            </bdi>
          </h3>
          <p>
            {t('returnRequests.review.vat')}: {detail.refund.vat} {detail.currency}
          </p>
          <time dateTime={detail.refund.refunded_at}>{detail.refund.refunded_at}</time>
          <p>
            {t(`returnRequests.refund.${detail.refund.method.kind}`)} ·{' '}
            <bdi>
              {detail.refund.method.provider_label} {detail.refund.method.masked_destination}
            </bdi>
          </p>
          {detail.refund.lines.map((line) => (
            <p key={line.order_line_id}>
              {t('returnRequests.review.line', { id: line.order_line_id })}: {t('returnRequests.refund.refunded')}{' '}
              {line.quantity} · {line.amount} {detail.currency} · {t('returnRequests.review.vat')} {line.vat}{' '}
              {detail.currency}
            </p>
          ))}
          {detail.refund.fees.map((fee) => (
            <p key={fee.code}>
              {t(`returnRequests.refund.${fee.code}`)}: {fee.amount} {detail.currency} ·{' '}
              {t('returnRequests.review.vat')} {fee.vat} {detail.currency}
            </p>
          ))}
        </>
      )}
      {detail.closure_reason === 'all_received_excluded' && <p>{t('returnRequests.refund.closed')}</p>}
      {detail.lines.flatMap((line) =>
        (line.exclusions ?? []).map((e, index) => (
          <p key={`${line.order_line_id}-${index}`}>
            {t('returnRequests.review.line', { id: line.order_line_id })} ·{' '}
            {t(`returnRequests.receipt.${e.receipt_condition}`)}: {e.quantity} ·{' '}
            {t(`returnRequests.refund.reasons.${e.reason_code}`)} <bdi>{e.reason_text}</bdi>
          </p>
        ))
      )}
      <ul className="space-y-2">
        {detail.attempts.map((attempt) => (
          <li key={attempt.id}>
            {t('returnRequests.refund.attempt', { id: attempt.id })} ·{' '}
            {t(`returnRequests.refund.attemptStatus.${attempt.status}`)} · {attempt.amount} {detail.currency} ·{' '}
            <time dateTime={attempt.created_at}>{attempt.created_at}</time>
            {attempt.transfer_record && (
              <p>
                {t('returnRequests.refund.transfer')}:{' '}
                <bdi>
                  {attempt.transfer_record.reference} · {attempt.transfer_record.transferred_on}
                </bdi>
              </p>
            )}
            {attempt.safe_code && (
              <p>
                {t('returnRequests.refund.safeCode')}: <bdi>{attempt.safe_code}</bdi>
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
