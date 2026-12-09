import { useEffect, useRef, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { FormWrapper } from '@/components/core/FormWrapper'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { useAuth } from '@/store/auth'
import { usePartialReturnCommand } from '../hooks/usePartialReturns'
import { useReceiptUploads } from '../hooks/useReceiptUploads'
import { isReturnScopeCurrent, returnScope } from '../queries/partial-returns.keys'
import { canActOnReturn } from '../utils/partial-return-access'
import { partialReturnFeedback } from '../utils/return-request-errors'
import { receiptConditions, receiptDefaults, receiptPayload, type ReceiptDraft } from '../utils/return-receipt-form'
import type { ReceiptInput, StaffReturn, WarehouseReturn } from '../types/partial-return.types'
import { ReturnEvidenceGallery } from './ReturnEvidenceGallery'

type Detail = StaffReturn | WarehouseReturn
function Fields({
  detail,
  disabled,
  uploads,
}: {
  detail: Detail
  disabled: boolean
  uploads: ReturnType<typeof useReceiptUploads>
}) {
  const { t } = useTranslation()
  const {
    register,
    control,
    getValues,
    formState: { errors },
  } = useFormContext<ReceiptDraft>()
  const values = useWatch({ control })
  const total = Object.values(values.lines ?? {}).reduce(
    (sum, row) => sum + receiptConditions.reduce((n, c) => n + (Number(row?.[c]) || 0), 0),
    0
  )
  return (
    <fieldset disabled={disabled} className="space-y-4">
      <legend className="font-semibold">{t('returnRequests.receipt.title')}</legend>
      {detail.lines
        .filter((l) => (l.approved_quantity ?? 0) > 0)
        .map((line) => {
          const id = String(line.order_line_id),
            prefix = `lines.${id}` as const
          const row = values.lines?.[id]
          const received = receiptConditions.reduce((sum, c) => sum + (Number(row?.[c]) || 0), 0)
          return (
            <section
              key={id}
              className="space-y-3 rounded-md border p-4"
              aria-label={t('returnRequests.review.line', { id })}
            >
              <h3>{detail.order_lines.find((l) => l.order_line_id === line.order_line_id)?.name}</h3>
              <p>
                {t('returnRequests.review.approved')}: {line.approved_quantity}
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                {receiptConditions.map((condition) => (
                  <label key={condition}>
                    {t(`returnRequests.receipt.${condition}`)}
                    <Input
                      type="number"
                      min={0}
                      max={line.approved_quantity ?? 0}
                      step={1}
                      aria-invalid={!!errors.lines?.[id]?.[condition]}
                      aria-describedby={`receipt-error-${id}`}
                      {...register(`${prefix}.${condition}`, {
                        valueAsNumber: true,
                        validate: (value) =>
                          (Number.isSafeInteger(value) &&
                            value >= 0 &&
                            receiptConditions.reduce((sum, c) => sum + Number(getValues(`${prefix}.${c}`)), 0) <=
                              (line.approved_quantity ?? 0)) ||
                          t('returnRequests.receipt.quantityError'),
                      })}
                    />
                  </label>
                ))}
              </div>
              <p>
                {t('returnRequests.receipt.missing')}: {Math.max(0, (line.approved_quantity ?? 0) - received)}
              </p>
              {receiptConditions.some((c) => errors.lines?.[id]?.[c]) && (
                <p id={`receipt-error-${id}`} role="alert">
                  {t('returnRequests.receipt.quantityError')}
                </p>
              )}
              {(['damaged', 'nonmatching'] as const).map((condition) => {
                const entries = uploads.uploads.filter(
                  (u) => u.lineId === line.order_line_id && u.condition === condition
                )
                if (!(Number(row?.[condition]) > 0) && !entries.length) return null
                return (
                  <div key={condition} className="space-y-2 rounded-md border p-3">
                    <label className="block">
                      {t('returnRequests.receipt.conditionNote', {
                        condition: t(`returnRequests.receipt.${condition}`),
                      })}
                      <textarea
                        className="block min-h-20 w-full rounded-md border bg-background p-2"
                        maxLength={500}
                        aria-invalid={!!errors.lines?.[id]?.[`${condition}Note`]}
                        {...register(`${prefix}.${condition}Note`, {
                          validate: (value) =>
                            !(Number(getValues(`${prefix}.${condition}`)) > 0) ||
                            (Boolean(value.trim()) && value.length <= 500) ||
                            t('returnRequests.receipt.evidenceRequired'),
                        })}
                      />
                    </label>
                    {errors.lines?.[id]?.[`${condition}Note`] && (
                      <p role="alert">{t('returnRequests.receipt.evidenceRequired')}</p>
                    )}
                    <label className="block">
                      {t('returnRequests.receipt.photos', { condition: t(`returnRequests.receipt.${condition}`) })}
                      <Input
                        type="file"
                        accept="image/jpeg,image/png,image/heic"
                        multiple
                        onChange={(event) => {
                          uploads.add(line.order_line_id, condition, Array.from(event.target.files ?? []))
                          event.target.value = ''
                        }}
                      />
                    </label>
                    <p className="text-sm text-muted-foreground">{t('returnRequests.receipt.uploadLimits')}</p>
                    <ul className="space-y-2">
                      {entries.map((entry) => (
                        <li key={entry.key} className="flex flex-wrap items-center gap-2">
                          <bdi className="break-all">{entry.file.name}</bdi>
                          <span role="status">
                            {t(
                              entry.status === 'remove_failed'
                                ? 'returnRequests.receipt.removalFailed'
                                : `returnRequests.receipt.upload.${entry.status}`
                            )}
                          </span>
                          {entry.status === 'failed' && (
                            <>
                              <Button type="button" variant="outline" onClick={() => void uploads.retry(entry)}>
                                {t('returnRequests.retry')}
                              </Button>
                              <Button type="button" variant="outline" onClick={() => void uploads.remove(entry)}>
                                {t('returnRequests.receipt.discard')}
                              </Button>
                            </>
                          )}
                          {(entry.status === 'uploaded' || entry.status === 'remove_failed') && (
                            <>
                              <ReturnEvidenceGallery
                                ids={[entry.id!]}
                                orderNumber={detail.order_number}
                                countryCode={detail.country_code}
                              />
                              <Button type="button" variant="outline" onClick={() => void uploads.remove(entry)}>
                                {t('returnRequests.receipt.remove')}
                              </Button>
                            </>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
            </section>
          )
        })}
      <label className="block">
        {t('returnRequests.receipt.note')}
        <textarea
          className="block min-h-20 w-full rounded-md border bg-background p-2"
          maxLength={500}
          {...register('note', { maxLength: 500 })}
        />
      </label>
      {uploads.failed && <p role="alert">{t('returnRequests.receipt.uploadError')}</p>}
      <Button type="submit" disabled={total <= 0 || uploads.uploads.some((u) => u.status !== 'uploaded')}>
        {t('returnRequests.receipt.prepare')}
      </Button>
    </fieldset>
  )
}

export function ReturnReceiptForm({
  detail,
  countryCode,
  disabled,
  onReload,
}: {
  detail: Detail
  countryCode: string
  disabled: boolean
  onReload: () => void
}) {
  const { t, i18n } = useTranslation()
  const [origin] = useState(detail),
    [scope] = useState(() => returnScope(countryCode))
  const [confirmation, setConfirmation] = useState<{ data: ReceiptInput; key: string } | null>(null)
  const [message, setMessage] = useState(''),
    [uncertain, setUncertain] = useState(false),
    [saved, setSaved] = useState(false)
  const lock = useRef(false),
    alive = useRef(true),
    container = useRef<HTMLDivElement>(null)
  const mutation = usePartialReturnCommand(countryCode, detail)
  const allowed = canActOnReturn(useAuth(), detail, 'receive') && isReturnScopeCurrent(scope)
  const changed = origin.version !== detail.version || origin.order_version !== detail.order_version
  const blocked = disabled || !allowed || changed || uncertain || mutation.isPending || saved
  const uploads = useReceiptUploads(detail, countryCode, !blocked, () => setConfirmation(null))
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  useEffect(() => {
    setConfirmation(null)
  }, [changed, allowed, i18n.language])
  const submit = async () => {
    if (blocked || !confirmation || lock.current) return
    lock.current = true
    try {
      await mutation.mutateAsync({ action: 'receive', ...confirmation })
      if (alive.current && isReturnScopeCurrent(scope)) {
        setSaved(true)
        setConfirmation(null)
      }
    } catch (error) {
      if (!alive.current || !isReturnScopeCurrent(scope)) return
      const feedback = partialReturnFeedback(error, t('returnRequests.receipt.failed'))
      setUncertain(feedback.code === 'UNKNOWN_OUTCOME')
      setConfirmation(null)
      setMessage(
        feedback.code === 'UNKNOWN_OUTCOME'
          ? t('returnRequests.review.uncertain')
          : feedback.current?.status === 'cancelled'
            ? t('returnRequests.review.cancelled')
            : feedback.current?.status === 'received'
              ? t('returnRequests.receipt.alreadyReceived')
              : feedback.code === 'STALE_RESOURCE_VERSION'
                ? t('returnRequests.review.conflict')
                : feedback.message
      )
    } finally {
      lock.current = false
    }
  }
  if (saved) return <p role="status">{t('returnRequests.receipt.saved')}</p>
  return (
    <div ref={container} className="space-y-4">
      {(changed || !allowed) && (
        <p role="alert">
          {t(
            detail.status === 'cancelled'
              ? 'returnRequests.review.cancelled'
              : detail.status === 'received'
                ? 'returnRequests.receipt.alreadyReceived'
                : 'returnRequests.review.conflict'
          )}
        </p>
      )}
      {(changed || uncertain) && allowed && (
        <Button onClick={onReload} variant="outline">
          {t('returnRequests.review.restart')}
        </Button>
      )}
      <div onChange={() => setConfirmation(null)}>
        <FormWrapper<ReceiptDraft>
          defaultValues={receiptDefaults(origin)}
          submissionDisabled={blocked}
          onSubmit={(draft) => {
            if (blocked || lock.current) return
            try {
              const data = receiptPayload(origin, draft, uploads.uploads)
              setMessage('')
              setConfirmation({ data, key: crypto.randomUUID() })
            } catch {
              setMessage(t('returnRequests.receipt.invalid'))
            }
          }}
        >
          <Fields detail={origin} disabled={blocked} uploads={uploads} />
        </FormWrapper>
      </div>
      {message && <p role="alert">{message}</p>}
      <Dialog
        open={!!confirmation}
        onOpenChange={(open) => {
          if (!open && !lock.current) setConfirmation(null)
        }}
      >
        <DialogContent
          showCloseButton={false}
          dir={t('returnRequests.direction')}
          className="max-h-[85dvh] overflow-y-auto"
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            container.current?.querySelector<HTMLButtonElement>('button[type=submit]')?.focus()
          }}
        >
          <DialogTitle>{t('returnRequests.receipt.confirm')}</DialogTitle>
          <DialogDescription>{t('returnRequests.receipt.once')}</DialogDescription>
          {confirmation && (
            <>
              <ul className="space-y-4">
                {confirmation.data.lines.map((line) => (
                  <li key={line.order_line_id}>
                    <strong>{origin.order_lines.find((l) => l.order_line_id === line.order_line_id)?.name}</strong>
                    <p>
                      {t('returnRequests.review.approved')}:{' '}
                      {origin.lines.find((l) => l.order_line_id === line.order_line_id)?.approved_quantity}
                    </p>
                    {receiptConditions.map((c) => (
                      <p key={c}>
                        {t(`returnRequests.receipt.${c}`)}: {line[`${c}_quantity`]}
                      </p>
                    ))}
                    <p>
                      {t('returnRequests.receipt.missing')}:{' '}
                      {(origin.lines.find((l) => l.order_line_id === line.order_line_id)?.approved_quantity ?? 0) -
                        line.sellable_quantity -
                        line.damaged_quantity -
                        line.nonmatching_quantity}
                    </p>
                    {line.evidence.map((e) => (
                      <div key={e.condition}>
                        <p>
                          {t(`returnRequests.receipt.${e.condition}`)}: {e.note}
                        </p>
                        <ReturnEvidenceGallery
                          ids={e.evidence_ids}
                          orderNumber={origin.order_number}
                          countryCode={countryCode}
                        />
                      </div>
                    ))}
                  </li>
                ))}
              </ul>
              <p>{confirmation.data.note}</p>
            </>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={mutation.isPending} onClick={() => setConfirmation(null)}>
              {t('returnRequests.actions.cancel')}
            </Button>
            <Button disabled={blocked} onClick={() => void submit()}>
              {t(mutation.isPending ? 'returnRequests.actions.submitting' : 'returnRequests.receipt.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
