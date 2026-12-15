import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFormContext, useWatch, type UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { FormWrapper } from '@/components/core/FormWrapper'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { useAuth } from '@/store/auth'
import { usePartialReturnCommand } from '../hooks/usePartialReturns'
import { returnScope, isReturnScopeCurrent } from '../queries/partial-returns.keys'
import { createReturnQuoteRequest } from '../utils/return-quote-request'
import { canActOnReturn } from '../utils/partial-return-access'
import { partialReturnFeedback } from '../utils/return-request-errors'
import { reviewDefaults, reviewPayload, type ReviewDraft } from '../utils/return-review-form'
import type { ReviewInput, ReturnQuote, StaffReturn } from '../types/partial-return.types'
import { ReturnQuoteSummary } from './ReturnQuoteSummary'

function LiveQuote({ enabled, onDraft }: { enabled: boolean; onDraft: (draft: ReviewDraft) => void }) {
  const values = useWatch<ReviewDraft>()
  const snapshot = JSON.stringify(values)
  useEffect(() => {
    if (!enabled) return
    const timer = setTimeout(() => onDraft(JSON.parse(snapshot) as ReviewDraft), 500)
    return () => clearTimeout(timer)
  }, [snapshot, enabled, onDraft])
  return null
}

export function ReviewFields({
  lines,
  disabled,
  onEdit,
  templates,
}: {
  lines: { id: number; name: string; requested_quantity: number }[]
  disabled: boolean
  onEdit: () => void
  templates?: string[]
}) {
  const { t } = useTranslation()
  const {
    register,
    setValue,
    getValues,
    control,
    formState: { errors },
  } = useFormContext<ReviewDraft>()
  const values = useWatch({ control })
  return (
    <fieldset disabled={disabled} onChange={onEdit} className="space-y-4">
      <legend className="mb-3 font-semibold">{t('returnRequests.workspace.reviewDecision')}</legend>
      {lines.map((line) => {
        const id = String(line.id),
          prefix = `lines.${id}` as const
        const draft = values.lines?.[id],
          reduced = Number(draft?.approved) < line.requested_quantity
        const error = errors.lines?.[id]
        return (
          <section
            key={id}
            className="space-y-3 rounded-md border p-4"
            aria-label={t('returnRequests.review.line', { id })}
          >
            <h3 className="font-medium">
              <bdi>{line.name || t('returnRequests.review.line', { id })}</bdi>
            </h3>
            <label className="block">
              {t('returnRequests.review.approved')}
              <Input
                type="number"
                min={0}
                max={line.requested_quantity}
                step={1}
                aria-invalid={!!error?.approved}
                aria-describedby={error?.approved ? `quantity-error-${id}` : undefined}
                {...register(`${prefix}.approved`, {
                  valueAsNumber: true,
                  validate: (value) =>
                    (Number.isInteger(value) && value >= 0 && value <= line.requested_quantity) ||
                    t('returnRequests.review.quantityError'),
                })}
              />
            </label>
            {error?.approved && (
              <p id={`quantity-error-${id}`} role="alert">
                {error.approved.message}
              </p>
            )}
            <p>
              {t('returnRequests.review.rejected')}:{' '}
              {Number.isFinite(Number(draft?.approved))
                ? Math.max(0, line.requested_quantity - Number(draft?.approved))
                : '—'}
            </p>
            {reduced && (
              <>
                <label className="block">
                  {t('returnRequests.review.rejectionReason')}
                  <select
                    aria-invalid={!!error?.reason}
                    aria-describedby={error?.reason ? `reason-error-${id}` : undefined}
                    className="mt-1 block w-full rounded-md border bg-background p-2"
                    {...register(`${prefix}.reason`, {
                      validate: (value) =>
                        Number(getValues(`${prefix}.approved`)) >= line.requested_quantity ||
                        Boolean(value) ||
                        t('returnRequests.review.reasonRequired'),
                    })}
                  >
                    <option value="">{t('returnRequests.review.choose')}</option>
                    {['photos', 'engraved', 'other'].map((value) => (
                      <option key={value} value={value}>
                        {t(`returnRequests.review.reasons.${value}`)}
                      </option>
                    ))}
                  </select>
                </label>
                {draft?.reason === 'other' && (
                  <label className="block">
                    {t('returnRequests.review.customReason')}
                    <textarea
                      aria-invalid={!!error?.custom}
                      aria-describedby={error?.custom ? `reason-error-${id}` : undefined}
                      className="block min-h-20 w-full rounded-md border p-2"
                      maxLength={250}
                      {...register(`${prefix}.custom`, {
                        validate: (value) =>
                          Number(getValues(`${prefix}.approved`)) >= line.requested_quantity ||
                          getValues(`${prefix}.reason`) !== 'other' ||
                          Boolean(value.trim()) ||
                          t('returnRequests.review.reasonRequired'),
                      })}
                    />
                  </label>
                )}
                {(error?.reason || error?.custom) && (
                  <p id={`reason-error-${id}`} role="alert">
                    {error.reason?.message ?? error.custom?.message}
                  </p>
                )}
              </>
            )}
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                disabled={Number(draft?.approved) === 0 || disabled}
                {...register(`${prefix}.fault`)}
              />
              {t('returnRequests.review.fault')}
            </label>
          </section>
        )
      })}
      {templates?.map((text) => (
        <Button type="button" variant="outline" key={text} onClick={() => setValue('instructions', text)}>
          {text}
        </Button>
      ))}
      <label className="block">
        {t('returnRequests.review.instructions')}
        <textarea
          aria-invalid={!!errors.instructions}
          aria-describedby={errors.instructions ? 'instructions-error' : undefined}
          className="mt-1 block min-h-28 w-full rounded-md border p-2"
          maxLength={500}
          placeholder={t('returnRequests.review.templates.mixed')}
          {...register('instructions', {
            validate: (value) =>
              !Object.values(getValues('lines') ?? {}).some((line) => Number(line?.approved) > 0) ||
              Boolean(value.trim()) ||
              t('returnRequests.review.instructionsRequired'),
          })}
        />
      </label>
      {errors.instructions && (
        <p id="instructions-error" role="alert">
          {errors.instructions.message}
        </p>
      )}
      <Button type="submit">{t(templates ? 'returnRequests.review.confirm' : 'returnRequests.review.prepare')}</Button>
    </fieldset>
  )
}

export function ReturnReviewForm({
  detail,
  countryCode,
  disabled,
  onReload,
}: {
  detail: StaffReturn
  countryCode: string
  disabled: boolean
  onReload: () => void
}) {
  const { t, i18n } = useTranslation()
  // Freeze the resource used to initialize this draft. A new version requires explicit restart.
  const [origin] = useState(detail)
  const [scope] = useState(() => returnScope(countryCode))
  const quoteRequest = useMemo(() => createReturnQuoteRequest(scope, detail.id), [scope, detail.id])
  const mutation = usePartialReturnCommand(countryCode, detail)
  const [confirmation, setConfirmation] = useState<{ data: ReviewInput; quote: ReturnQuote; key: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<ReturnQuote | null>(null)
  const [message, setMessage] = useState('')
  const [uncertain, setUncertain] = useState(false)
  const [committed, setCommitted] = useState(false)
  const methodsRef = useRef<UseFormReturn<ReviewDraft> | null>(null)
  const prepareButton = useRef<HTMLDivElement>(null)
  const generation = useRef(0),
    lock = useRef(false),
    alive = useRef(true)
  const changed = origin.version !== detail.version || origin.order_version !== detail.order_version
  const allowed = canActOnReturn(useAuth(), detail, 'review') && isReturnScopeCurrent(scope)
  const blocked = disabled || changed || !allowed || busy || mutation.isPending || uncertain
  const clear = () => {
    generation.current++
    quoteRequest.cancel()
    setConfirmation(null)
    setPreview(null)
    setMessage('')
  }
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      quoteRequest.cancel()
    }
  }, [quoteRequest])
  useEffect(() => {
    generation.current++
    quoteRequest.cancel()
    setConfirmation(null)
    setPreview(null)
  }, [changed, allowed, quoteRequest, i18n.language])
  const updateEstimate = useCallback(
    async (draft: ReviewDraft) => {
      let data: ReviewInput
      try {
        data = reviewPayload(origin, draft, t)
      } catch {
        return
      }
      const revision = ++generation.current
      try {
        const quote = await quoteRequest.request({
          expected_order_version: data.expected_order_version,
          expected_return_version: data.expected_return_version,
          stage: 'review',
          lines: data.lines,
        })
        if (alive.current && revision === generation.current && isReturnScopeCurrent(scope))
          setPreview(quote?.cap_passed ? quote : null)
      } catch {
        if (alive.current && revision === generation.current) setPreview(null)
      }
    },
    [origin, t, quoteRequest, scope]
  )
  const prepare = async (draft: ReviewDraft, methods: UseFormReturn<ReviewDraft>) => {
    if (blocked || lock.current) return
    methodsRef.current = methods
    let data: ReviewInput
    try {
      data = reviewPayload(origin, draft, t)
    } catch {
      methods.setError('root', { message: t('returnRequests.review.invalid') })
      setMessage(t('returnRequests.review.invalid'))
      return
    }
    const revision = ++generation.current
    setBusy(true)
    setMessage('')
    try {
      const quote = await quoteRequest.request({
        expected_order_version: data.expected_order_version,
        expected_return_version: data.expected_return_version,
        stage: 'review',
        lines: data.lines,
      })
      if (!alive.current || revision !== generation.current || !isReturnScopeCurrent(scope)) return
      if (!quote || !quote.cap_passed) {
        setMessage(t('returnRequests.review.quoteFailed'))
        return
      }
      setConfirmation({ data, quote, key: crypto.randomUUID() })
    } catch {
      if (alive.current && revision === generation.current) setMessage(t('returnRequests.review.quoteFailed'))
    } finally {
      if (alive.current) setBusy(false)
    }
  }
  const submit = async () => {
    if (!confirmation || blocked || lock.current) return
    lock.current = true
    try {
      await mutation.mutateAsync({ action: 'review', data: confirmation.data, key: confirmation.key })
      if (alive.current && isReturnScopeCurrent(scope)) {
        setConfirmation(null)
        setCommitted(true)
        setMessage(t('returnRequests.review.saved'))
      }
    } catch (error) {
      if (!alive.current || !isReturnScopeCurrent(scope)) return
      const feedback = partialReturnFeedback(error, t('returnRequests.review.failed'))
      for (const field of feedback.fieldErrors) {
        const suffix = field.path.split('.').at(-1)
        if (field.order_line_id !== null && origin.lines.some((line) => line.order_line_id === field.order_line_id)) {
          const name = suffix === 'approved_quantity' ? 'approved' : suffix === 'rejection_reason' ? 'reason' : null
          if (name)
            methodsRef.current?.setError(`lines.${field.order_line_id}.${name}`, {
              type: 'server',
              message: feedback.errors[field.path]?.[0] ?? feedback.message,
            })
        } else if (suffix === 'instructions')
          methodsRef.current?.setError('instructions', {
            type: 'server',
            message: feedback.errors[field.path]?.[0] ?? feedback.message,
          })
      }
      setConfirmation(null)
      setUncertain(feedback.code === 'UNKNOWN_OUTCOME')
      setMessage(
        feedback.code === 'UNKNOWN_OUTCOME'
          ? t('returnRequests.review.uncertain')
          : feedback.current?.status === 'cancelled'
            ? t('returnRequests.review.cancelled')
            : feedback.current?.status && feedback.current.status !== 'requested'
              ? t('returnRequests.review.alreadyReviewed')
              : feedback.code === 'STALE_RESOURCE_VERSION'
                ? t('returnRequests.review.conflict')
                : feedback.message
      )
    } finally {
      lock.current = false
    }
  }
  if (committed) return <p role="status">{t('returnRequests.review.saved')}</p>
  return (
    <div className="space-y-4" ref={prepareButton}>
      {(changed || !allowed) && (
        <p role="alert">
          {t(
            detail.status === 'cancelled'
              ? 'returnRequests.review.cancelled'
              : detail.status !== 'requested'
                ? 'returnRequests.review.alreadyReviewed'
                : 'returnRequests.review.conflict'
          )}
        </p>
      )}
      {(changed || uncertain) && allowed && (
        <Button variant="outline" onClick={onReload}>
          {t('returnRequests.review.restart')}
        </Button>
      )}
      <FormWrapper<ReviewDraft>
        defaultValues={reviewDefaults(origin, t)}
        onSubmit={prepare}
        submissionDisabled={blocked}
      >
        <ReviewFields
          lines={origin.lines.map((line) => ({
            id: line.order_line_id,
            requested_quantity: line.requested_quantity,
            name: origin.order_lines.find((i) => i.order_line_id === line.order_line_id)?.name ?? '',
          }))}
          disabled={blocked}
          onEdit={clear}
        />
        <LiveQuote enabled={!blocked && !confirmation} onDraft={updateEstimate} />
      </FormWrapper>
      {preview && !changed && allowed && <ReturnQuoteSummary quote={preview} />}
      {busy && <p role="status">{t('returnRequests.review.quoting')}</p>}
      {message && <p role="alert">{message}</p>}
      <Dialog
        open={Boolean(confirmation) && !changed && allowed}
        onOpenChange={(open) => {
          if (!open && !lock.current) setConfirmation(null)
        }}
      >
        <DialogContent
          onCloseAutoFocus={(event) => {
            const button = prepareButton.current?.querySelector<HTMLButtonElement>('button[type=submit]')
            if (button && !button.disabled) {
              event.preventDefault()
              button.focus()
            }
          }}
          showCloseButton={false}
          dir={t('returnRequests.direction')}
          className="max-h-[90dvh] overflow-y-auto"
        >
          <DialogTitle>{t('returnRequests.review.confirm')}</DialogTitle>
          <DialogDescription>{t('returnRequests.review.confirmDescription')}</DialogDescription>
          {confirmation && (
            <>
              <ul className="space-y-2">
                {confirmation.data.lines.map((line) => (
                  <li key={line.order_line_id}>
                    <bdi>
                      {origin.order_lines.find((item) => item.order_line_id === line.order_line_id)?.name ??
                        line.order_line_id}
                    </bdi>
                    : {t('returnRequests.review.approved')} {line.approved_quantity} /{' '}
                    {t('returnRequests.review.rejected')}{' '}
                    {origin.lines.find((item) => item.order_line_id === line.order_line_id)!.requested_quantity -
                      line.approved_quantity}
                    <p>{line.rejection_reason}</p>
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
                  </li>
                ))}
              </ul>
              <p className="whitespace-pre-wrap">{confirmation.data.instructions}</p>
              <ReturnQuoteSummary quote={confirmation.quote} />
            </>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={mutation.isPending} onClick={() => setConfirmation(null)}>
              {t('returnRequests.actions.cancel')}
            </Button>
            <Button disabled={blocked} onClick={() => void submit()}>
              {t(mutation.isPending ? 'returnRequests.actions.submitting' : 'returnRequests.review.submit')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
