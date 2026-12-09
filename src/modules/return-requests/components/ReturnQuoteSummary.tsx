import { useTranslation } from 'react-i18next'
import type { QuoteSnapshot, ReturnQuote } from '../types/partial-return.types'

export function ReturnQuoteSummary({ quote }: { quote: QuoteSnapshot | ReturnQuote }) {
  const { t } = useTranslation()
  const title = t(
    quote.stage === 'customer' ? 'returnRequests.review.submissionEstimate' : 'returnRequests.review.estimate'
  )
  return (
    <section className="space-y-2 rounded-md border p-4" aria-label={title}>
      <h3 className="font-semibold">
        {title}:{' '}
        <bdi>
          {quote.amount} {quote.currency}
        </bdi>
      </h3>
      <p className="text-sm text-muted-foreground">{t('returnRequests.review.provisional')}</p>
      <ul>
        {quote.lines.map((line) => (
          <li key={line.order_line_id}>
            <bdi>
              {t('returnRequests.review.line', { id: line.order_line_id })}: {line.amount} {quote.currency}
            </bdi>{' '}
            · {t('returnRequests.review.vat')}:{' '}
            <bdi>
              {line.vat} {quote.currency}
            </bdi>
          </li>
        ))}
      </ul>
      <p>
        {t('returnRequests.review.vat')}:{' '}
        <bdi>
          {quote.vat} {quote.currency}
        </bdi>
      </p>
      <p>{t(`returnRequests.review.fees.${quote.fees_eligibility}`)}</p>
    </section>
  )
}
