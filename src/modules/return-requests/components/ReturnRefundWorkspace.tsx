import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FormWrapper } from '@/components/core/FormWrapper'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { useAuth } from '@/store/auth'
import { hasStaffPermission } from '@/modules/auth/utils/staff-authorization'
import { usePartialReturnCommand } from '../hooks/usePartialReturns'
import { returnScope, isReturnScopeCurrent } from '../queries/partial-returns.keys'
import { canActOnReturn } from '../utils/partial-return-access'
import { createReturnQuoteRequest } from '../utils/return-quote-request'
import { partialReturnFeedback } from '../utils/return-request-errors'
import { closeInputFor, refundInputFor } from '../schemas/partial-return.validation'
import {
  allReceivedExcluded,
  currentTransferDate,
  refundDefaults,
  refundQuoteInput,
  type RefundDetail,
  type RefundDraft,
} from '../utils/return-refund-form'
import type { CloseInput, RefundInput, ReturnQuote } from '../types/partial-return.types'
import { RefundFields } from './RefundFields'
import { RefundQuoteSummary } from './RefundQuoteSummary'
import { ProtectedBankReveal } from './ProtectedBankReveal'

type FinalQuote = Extract<ReturnQuote, { stage: 'final' }>
type FinancialCommand =
  { action: 'refund'; data: RefundInput; key: string } | { action: 'closeWithoutRefund'; data: CloseInput; key: string }
export function ReturnRefundWorkspace({
  detail,
  countryCode,
  disabled,
  onReload,
  onRefresh,
}: {
  detail: RefundDetail
  countryCode: string
  disabled: boolean
  onReload: () => void
  onRefresh: () => Promise<unknown>
}) {
  const { t, i18n } = useTranslation(),
    actor = useAuth()
  const [origin] = useState(detail),
    [scope] = useState(() => returnScope(countryCode))
  const mutation = usePartialReturnCommand(countryCode, detail)
  const request = useMemo(() => createReturnQuoteRequest(scope, detail.id), [scope, detail.id])
  const [quote, setQuote] = useState<FinalQuote | null>(null),
    [confirmation, setConfirmation] = useState<{ command: FinancialCommand; quote: FinalQuote } | null>(null)
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [uncertain, setUncertain] = useState(false),
    [revealUntil, setRevealUntil] = useState(0)
  const frozen = useRef<FinancialCommand | null>(null),
    lock = useRef(false),
    alive = useRef(true),
    revision = useRef(0),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const root = useRef<HTMLDivElement>(null),
    draft = useRef(refundDefaults(origin))
  const changed = origin.version !== detail.version || origin.order_version !== detail.order_version
  const pending =
    detail.projection === 'staff' && detail.attempts.some((a) => a.status === 'processing' || a.status === 'unknown')
  const currentScope = isReturnScopeCurrent(scope)
  const canQuote = currentScope && canActOnReturn(actor, detail, 'quote_refund') && !pending
  const editable = detail.projection === 'staff' && hasStaffPermission(actor, 'orders.refund') && canQuote
  const canReconcile = currentScope && canActOnReturn(actor, detail, 'reconcile')
  const cod = detail.projection === 'staff' && detail.method.kind === 'bank_transfer'
  const blocked = disabled || changed || !canQuote || uncertain || mutation.isPending || busy
  const access = useRef({ blocked, editable, canQuote, changed, detail })
  access.current = { blocked, editable, canQuote, changed, detail }
  const clearQuote = useCallback(() => {
    revision.current++
    clearTimeout(timer.current)
    request.cancel()
    setQuote(null)
    setConfirmation(null)
  }, [request])
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      clearTimeout(timer.current)
      request.cancel()
      frozen.current = null
    }
  }, [request])
  useEffect(() => {
    if (!revealUntil) return
    const timeout = setTimeout(
      () => {
        setRevealUntil(0)
        setConfirmation(null)
      },
      Math.max(0, Math.min(revealUntil - Date.now(), 2147483647))
    )
    return () => clearTimeout(timeout)
  }, [revealUntil])
  const fetchQuote = useCallback(
    async (values: RefundDraft, generation: number) => {
      const input = refundQuoteInput(origin, values)
      const result = await request.request(input)
      if (
        !alive.current ||
        generation !== revision.current ||
        !access.current.canQuote ||
        access.current.changed ||
        !isReturnScopeCurrent(scope) ||
        result?.stage !== 'final' ||
        result.return_version !== origin.version ||
        result.order_version !== origin.order_version
      )
        return null
      // S3 may include protected holder display; normal quote/confirmation never retains or renders it.
      const safe = { ...result, account_holder_display: undefined }
      setQuote(safe)
      return safe
    },
    [origin, request, scope]
  )
  const onDraft = useCallback(
    (values: RefundDraft) => {
      if (lock.current || frozen.current) return
      draft.current = values
      clearQuote()
      setMessage('')
      const generation = revision.current
      timer.current = setTimeout(() => {
        if (!access.current.canQuote || access.current.changed) return
        void fetchQuote(values, generation).catch(() => {
          if (alive.current && generation === revision.current) setQuote(null)
        })
      }, 400)
    },
    [clearQuote, fetchQuote]
  )
  useEffect(() => {
    clearQuote()
    setRevealUntil(0)
    if (canQuote && !changed) onDraft(draft.current)
  }, [changed, canQuote, currentScope, i18n.language, clearQuote, onDraft])
  const authorizeReveal = useCallback((expires: number) => {
    setRevealUntil(expires)
    if (!expires) setConfirmation(null)
  }, [])
  const prepare = async (values: RefundDraft) => {
    if (blocked || !editable || lock.current || origin.projection !== 'staff') return
    clearQuote()
    const generation = revision.current
    setBusy(true)
    setMessage('')
    try {
      const result = await fetchQuote(values, generation)
      if (!result) return
      if (!result.cap_passed) {
        setMessage(t('returnRequests.refund.cap'))
        return
      }
      const lines = result.selection.lines,
        closing = allReceivedExcluded(origin, lines)
      if (!closing && result.amount === '0.00') {
        setMessage(t('returnRequests.refund.zero'))
        return
      }
      if (closing && result.amount !== '0.00') {
        setMessage(t('returnRequests.refund.invalid'))
        return
      }
      if (
        !canActOnReturn(useAuth.getState(), access.current.detail, closing ? 'close_without_refund' : 'execute_refund')
      )
        return
      if (
        !closing &&
        cod &&
        (revealUntil <= Date.now() ||
          !values.transferConfirmed ||
          !values.reference.trim() ||
          !values.transferred_on ||
          values.transferred_on > currentTransferDate())
      ) {
        setMessage(t('returnRequests.refund.transferRequired'))
        return
      }
      const data = {
        expected_order_version: origin.order_version,
        expected_return_version: origin.version,
        quote_token: result.quote_token,
        lines,
      }
      const command: FinancialCommand = closing
        ? { action: 'closeWithoutRefund', data: closeInputFor(origin).parse(data), key: crypto.randomUUID() }
        : {
            action: 'refund',
            data: refundInputFor(origin).parse({
              ...data,
              transfer_record: cod
                ? { reference: values.reference.trim(), transferred_on: values.transferred_on }
                : null,
            }),
            key: crypto.randomUUID(),
          }
      if (generation === revision.current) setConfirmation({ command, quote: result })
    } catch {
      if (alive.current && generation === revision.current) setMessage(t('returnRequests.refund.invalid'))
    } finally {
      if (alive.current) setBusy(false)
    }
  }
  const execute = async (replay = false) => {
    const command = replay ? frozen.current : confirmation?.command
    if (
      !command ||
      lock.current ||
      disabled ||
      (!replay && changed) ||
      !isReturnScopeCurrent(scope) ||
      !canActOnReturn(
        useAuth.getState(),
        detail,
        command.action === 'refund' ? 'execute_refund' : 'close_without_refund'
      )
    )
      return
    if (!replay && cod && command.action === 'refund' && revealUntil <= Date.now()) {
      setConfirmation(null)
      setMessage(t('returnRequests.refund.transferRequired'))
      return
    }
    lock.current = true
    frozen.current = command
    setConfirmation(null)
    try {
      const acknowledgement = await (replay ? mutation.replayAsync(command, origin) : mutation.mutateAsync(command))
      if (!alive.current || !isReturnScopeCurrent(scope)) return
      frozen.current = null
      setUncertain(acknowledgement.result.status === 'received')
      setRevealUntil(0)
      setQuote(null)
      setMessage(
        t(
          acknowledgement.reconciliationRequired
            ? 'returnRequests.refund.unresolved'
            : acknowledgement.result.status === 'refunded'
              ? 'returnRequests.refund.settled'
              : acknowledgement.result.status === 'rejected'
                ? 'returnRequests.refund.closed'
                : 'returnRequests.refund.refreshed'
        )
      )
    } catch (error) {
      if (!alive.current || !isReturnScopeCurrent(scope)) return
      const feedback = partialReturnFeedback(error, t('returnRequests.refund.failed'))
      const unknown = feedback.code === 'UNKNOWN_OUTCOME'
      setUncertain(unknown)
      if (!unknown) frozen.current = null
      setQuote(null)
      setRevealUntil(0)
      setMessage(
        unknown
          ? t('returnRequests.refund.unknown')
          : t(`returnRequests.refund.errors.${feedback.code}`, { defaultValue: feedback.message })
      )
    } finally {
      lock.current = false
    }
  }
  const reconcile = async () => {
    if (!canReconcile || disabled || lock.current || detail.projection !== 'staff') return
    const attempt = detail.attempts.find((a) => a.status === 'unknown' || a.status === 'processing')
    if (!attempt) return
    lock.current = true
    try {
      await mutation.mutateAsync({
        action: 'reconcile',
        attemptId: attempt.id,
        data: { expected_order_version: detail.order_version, expected_return_version: detail.version },
        key: crypto.randomUUID(),
      })
      if (alive.current && isReturnScopeCurrent(scope)) {
        frozen.current = null
        setUncertain(false)
        setMessage(t('returnRequests.refund.refreshed'))
      }
    } catch {
      if (alive.current && isReturnScopeCurrent(scope)) setMessage(t('returnRequests.refund.reconcileFailed'))
    } finally {
      lock.current = false
    }
  }
  return (
    <section ref={root} className="space-y-4" aria-label={t('returnRequests.refund.title')}>
      <h2 className="text-xl font-semibold">{t('returnRequests.refund.title')}</h2>
      {!editable && <p>{t('returnRequests.review.readOnly')}</p>}
      {pending && <p role="status">{t('returnRequests.refund.unresolved')}</p>}
      {canReconcile && (
        <Button disabled={disabled || mutation.isPending} onClick={() => void reconcile()}>
          {t('returnRequests.refund.reconcile')}
        </Button>
      )}
      {uncertain && (
        <Button variant="outline" disabled={disabled || mutation.isPending} onClick={() => void onRefresh()}>
          {t('returnRequests.refund.refresh')}
        </Button>
      )}
      {changed &&
        !pending &&
        (!uncertain || (detail.projection === 'staff' && detail.attempts.some((a) => a.status === 'failed'))) && (
          <Button
            variant="outline"
            disabled={disabled || mutation.isPending}
            onClick={() => {
              frozen.current = null
              onReload()
            }}
          >
            {t('returnRequests.refund.restart')}
          </Button>
        )}
      {uncertain && !pending && frozen.current && (
        <Button disabled={disabled || mutation.isPending} onClick={() => void execute(true)}>
          {t('returnRequests.refund.replay')}
        </Button>
      )}
      {changed && <p role="alert">{t('returnRequests.review.conflict')}</p>}
      <FormWrapper<RefundDraft>
        defaultValues={refundDefaults(origin)}
        submissionDisabled={blocked || !editable}
        onSubmit={prepare}
      >
        <RefundFields
          detail={origin}
          disabled={blocked || !!frozen.current}
          editable={editable}
          cod={cod}
          onDraft={onDraft}
        />
      </FormWrapper>
      {cod && detail.projection === 'staff' && editable && (
        <ProtectedBankReveal
          detail={detail}
          countryCode={countryCode}
          disabled={disabled || changed || mutation.isPending || uncertain}
          onAuthorized={authorizeReveal}
        />
      )}
      {quote && <RefundQuoteSummary quote={quote} />}
      {quote?.amount === '0.00' && !allReceivedExcluded(origin, quote.selection.lines) && (
        <p role="alert">{t('returnRequests.refund.zero')}</p>
      )}
      {message && <p role="status">{message}</p>}
      <Dialog
        open={!!confirmation}
        onOpenChange={(open) => {
          if (!open) setConfirmation(null)
        }}
      >
        <DialogContent
          showCloseButton={false}
          dir={t('returnRequests.direction')}
          className="max-h-[85dvh] overflow-y-auto"
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            root.current?.querySelector<HTMLButtonElement>('button[type=submit]')?.focus()
          }}
        >
          <DialogTitle>
            {t(
              confirmation?.command.action === 'closeWithoutRefund'
                ? 'returnRequests.refund.close'
                : 'returnRequests.refund.confirm'
            )}
          </DialogTitle>
          <DialogDescription>{t('returnRequests.refund.confirmHelp')}</DialogDescription>
          <p>
            <bdi>{detail.reference}</bdi>
          </p>
          {confirmation && (
            <>
              <RefundQuoteSummary quote={confirmation.quote} />
              {confirmation.command.data.lines.flatMap((line) =>
                line.exclusions.map((e, index) => (
                  <p key={`${line.order_line_id}-${index}`}>
                    {t('returnRequests.review.line', { id: line.order_line_id })} ·{' '}
                    {t(`returnRequests.receipt.${e.receipt_condition}`)}: {e.quantity} ·{' '}
                    {t(`returnRequests.refund.reasons.${e.reason_code}`)} <bdi>{e.reason_text}</bdi>
                  </p>
                ))
              )}
              {confirmation.command.action === 'refund' && confirmation.command.data.transfer_record && (
                <p>
                  {t('returnRequests.refund.transfer')}:{' '}
                  <bdi>
                    {confirmation.command.data.transfer_record.reference} ·{' '}
                    {confirmation.command.data.transfer_record.transferred_on}
                  </bdi>
                </p>
              )}
            </>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmation(null)}>
              {t('returnRequests.actions.cancel')}
            </Button>
            <Button disabled={blocked} onClick={() => void execute()}>
              {t(
                confirmation?.command.action === 'closeWithoutRefund'
                  ? 'returnRequests.refund.close'
                  : 'returnRequests.refund.confirm'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
