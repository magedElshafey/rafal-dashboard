import axios from 'axios'
import { useEffect, useRef, useState } from 'react'
import { laravelReturns, received, executable, type Preview, type Exclusions } from '../api/laravel-returns.service'
import { useTranslation } from 'react-i18next'
import { humanizeOrderValue, orderMoneyLabel } from '@/modules/orders/utils/order-presentation'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import type { PrepareReturnCommand, ReturnDetail } from '../api/laravel-returns.service'
export function LaravelRefundForm({
  detail,
  country,
  allowed,
  prepare,
}: {
  detail: ReturnDetail
  country: string
  allowed: boolean
  prepare: PrepareReturnCommand
}) {
  const { t, i18n } = useTranslation(),
    [result, setResult] = useState<{ preview: Preview; body: Exclusions } | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  const hasRefundableUnits = result?.preview.items.some((item) => item.refundable > 0)
  const method = result?.preview.refund_method ?? ''
  const methodLabel = t('orders.values.' + method, { defaultValue: humanizeOrderValue(method) })
  const money = (amount: string, currency: string) => orderMoneyLabel(amount, currency, i18n.language)
  return (
    <section className="space-y-3">
      <form
        onChange={() => setResult(null)}
        onSubmit={async (e) => {
          e.preventDefault()
          if (request.current) return
          const fields = new FormData(e.currentTarget),
            body: Exclusions = { exclusions: [] }
          for (const item of detail.items) {
            const qty = Number(fields.get('q' + item.id)),
              reason = String(fields.get('r' + item.id) ?? '').trim()
            if (qty) {
              if (!reason || !Number.isSafeInteger(qty) || qty < 0 || qty > (received(item) ?? 0)) {
                setError('returnRequests.laravel.previewError')
                return
              }
              body.exclusions.push({ return_item_id: item.id, qty_excluded: qty, exclusion_reason: reason })
            }
          }
          const controller = new AbortController()
          request.current = controller
          setBusy(true)
          setError('')
          setResult(null)
          try {
            const preview = await laravelReturns.preview(country, detail.id, body, controller.signal)
            if (!controller.signal.aborted) setResult({ preview, body })
          } catch (cause) {
            if (!controller.signal.aborted)
              setError(
                axios.isAxiosError(cause) && cause.response?.status === 422
                  ? 'returnRequests.laravel.previewError'
                  : 'returnRequests.laravel.previewFailed'
              )
          } finally {
            request.current = null
            if (!controller.signal.aborted) setBusy(false)
          }
        }}
      >
        <fieldset disabled={busy} className="space-y-3">
          {allowed &&
            detail.items.map((item) => {
              const count = received(item)
              return (
                count != null &&
                count > 0 && (
                  <div key={item.id} className="rounded-md border p-3">
                    <strong>{item.product_name}</strong>
                    <label className="block">
                      {t('returnRequests.refund.excluded')}
                      <Input type="number" min={0} max={count} step={1} defaultValue={0} name={'q' + item.id} />
                    </label>
                    <label>
                      {t('returnRequests.refund.reason')}
                      <Input name={'r' + item.id} />
                    </label>
                  </div>
                )
              )
            })}
          <Button type="submit">{t('returnRequests.refund.prepare')}</Button>
        </fieldset>
      </form>
      {error && <p role="alert">{t(error)}</p>}
      {result && (
        <>
          <dl className="grid grid-cols-2 gap-2">
            {(['total', 'vat', 'fees', 'fees_vat', 'points'] as const).map((k) => (
              <div key={k}>
                <dt>{t('returnRequests.laravel.' + k)}</dt>
                <dd>{k === 'points' ? result.preview.points : money(result.preview[k], result.preview.currency)}</dd>
              </div>
            ))}
            <div>
              <dt>{t('returnRequests.refund.original_payment')}</dt>
              <dd>{methodLabel}</dd>
            </div>
            <div>
              <dt>{t('returnRequests.laravel.manual')}</dt>
              <dd>{t('returnRequests.review.' + (result.preview.manual ? 'yes' : 'no'))}</dd>
            </div>
          </dl>
          {result.preview.lines.length > 0 && (
            <details>
              <summary>{t('returnRequests.refund.quote')}</summary>
              <ul>
                {result.preview.lines.map((line) => (
                  <li key={line.order_item_id}>
                    {detail.items.find((item) => item.order_item_id === line.order_item_id)?.product_name ||
                      t('returnRequests.review.line', { id: line.order_item_id })}
                    {' · '}
                    {line.units}
                    {' · '}
                    {money(line.amount, result.preview.currency)}
                    {' · '}
                    {t('returnRequests.laravel.vat')} {money(line.vat, result.preview.currency)}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {result.preview.exceeds_cap && <p role="alert">{t('returnRequests.laravel.capExceeded')}</p>}
          {allowed && hasRefundableUnits && executable(result.preview) && Number(result.preview.total) > 0 && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault()
                const fields = new FormData(e.currentTarget),
                  reference = String(fields.get('reference') ?? '').trim(),
                  date = String(fields.get('date') ?? '')
                if (result.preview.manual && !reference) {
                  setError('returnRequests.laravel.validation')
                  return
                }
                prepare(
                  {
                    action: 'refund',
                    body: {
                      ...result.body,
                      ...(result.preview.manual
                        ? { manual_reference: reference, ...(date ? { manual_date: date } : {}) }
                        : {}),
                    },
                  },
                  [
                    methodLabel,
                    money(result.preview.total, result.preview.currency),
                    reference,
                    date,
                    result.preview.manual ? t('returnRequests.laravel.tap') : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                )
              }}
            >
              {result.preview.manual && (
                <>
                  <label className="block">
                    <input required type="checkbox" /> {t('returnRequests.laravel.tap')}
                  </label>
                  <label>
                    {t('returnRequests.laravel.reference')}
                    <Input required name="reference" />
                  </label>
                  <label>
                    {t('returnRequests.refund.date')}
                    <Input type="date" name="date" />
                  </label>
                </>
              )}
              <Button type="submit">
                {t(result.preview.manual ? 'returnRequests.laravel.record' : 'returnRequests.refund.confirm')}
              </Button>
            </form>
          )}
        </>
      )}
    </section>
  )
}
