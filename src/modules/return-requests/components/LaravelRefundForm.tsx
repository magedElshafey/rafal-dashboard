import { useEffect, useRef, useState } from 'react'
import { laravelReturns, received, executable, type Preview, type Exclusions } from '../api/laravel-returns.service'
import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation(),
    [result, setResult] = useState<{ preview: Preview; body: Exclusions } | null>(null),
    [error, setError] = useState(false),
    [busy, setBusy] = useState(false),
    request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  const allExcluded =
    result &&
    detail.items.length > 0 &&
    detail.items.every((item) => {
      const count = received(item)
      return (
        count !== null &&
        count === (result.body.exclusions.find((line) => line.return_item_id === item.id)?.qty_excluded ?? 0)
      )
    })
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
                setError(true)
                return
              }
              body.exclusions.push({ return_item_id: item.id, qty_excluded: qty, exclusion_reason: reason })
            }
          }
          const controller = new AbortController()
          request.current = controller
          setBusy(true)
          setError(false)
          setResult(null)
          try {
            const preview = await laravelReturns.preview(country, detail.id, body, controller.signal)
            if (!controller.signal.aborted) setResult({ preview, body })
          } catch {
            if (!controller.signal.aborted) setError(true)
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
      {error && <p role="alert">{t('returnRequests.laravel.previewError')}</p>}
      {result && (
        <>
          <dl className="grid grid-cols-2 gap-2">
            {(['total', 'vat', 'fees', 'fees_vat', 'points'] as const).map((k) => (
              <div key={k}>
                <dt>{t('returnRequests.laravel.' + k)}</dt>
                <dd>{result.preview[k]}</dd>
              </div>
            ))}
            <div>
              <dt>{t('returnRequests.refund.original_payment')}</dt>
              <dd>{result.preview.refund_method.label}</dd>
            </div>
            <div>
              <dt>{t('returnRequests.laravel.manual')}</dt>
              <dd>{t('returnRequests.review.' + (result.preview.manual ? 'yes' : 'no'))}</dd>
            </div>
          </dl>
          {allowed && !allExcluded && executable(result.preview) && Number(result.preview.total) > 0 && (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault()
                const fields = new FormData(e.currentTarget),
                  reference = String(fields.get('reference') ?? '').trim(),
                  date = String(fields.get('date') ?? '')
                if (result.preview.manual && !reference) {
                  setError(true)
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
                    result.preview.refund_method.label,
                    [
                      result.preview.total,
                      typeof detail.order?.currency === 'string' ? detail.order.currency : detail.order?.currency?.code,
                    ]
                      .filter(Boolean)
                      .join(' '),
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
