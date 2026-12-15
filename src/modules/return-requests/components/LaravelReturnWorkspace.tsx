import axios from 'axios'
import { Link } from 'react-router-dom'
import { Routes } from '@/routes/routes'
import { withCountry } from '@/modules/countries/dashboard-country'
import { DashboardPageHeader } from '@/components/shared/dashboard/atoms/DashboardPageHeader'
import { useState, useRef } from 'react'
import { useForm, FormProvider } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/store/auth'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { hasStaffPermission } from '@/modules/auth/utils/staff-authorization'
import { useLaravelCommand } from '../hooks/usePartialReturns'
import { returnScope, isReturnScopeCurrent, partialReturnsKeys } from '../queries/partial-returns.keys'
import {
  received,
  permitted,
  validItems,
  validReceiptItems,
  type ReturnCommand,
  type ReturnDetail,
} from '../api/laravel-returns.service'
import { ReviewFields } from './ReturnReviewForm'
import type { ReviewDraft } from '../utils/return-review-form'
import { ReturnRequestStatusBadge } from './ReturnRequestStatusBadge'
import { ReturnRequestBackLink } from './ReturnRequestWorkspace'
import { ReturnRequestDetailsSection as OrderDetailsSection } from './ReturnRequestDetailsSection'

import { ReceiptForm, qtyKeys, qtyLabels } from './LaravelReceiptForm'
import { LaravelRefundForm } from './LaravelRefundForm'
import type { PrepareReturnCommand as Prepare } from '../api/laravel-returns.service'
function Photos({ urls }: { urls?: string[] }) {
  const { t } = useTranslation()
  return urls
    ?.filter((url) => /^https?:\/\//i.test(url))
    .map((url, i) => (
      <a key={url} className="me-3 underline" href={url} target="_blank" rel="noreferrer">
        {t('returnRequests.review.evidence', { id: i + 1 })}
      </a>
    ))
}
function ReviewForm({ detail, prepare }: { detail: ReturnDetail; prepare: Prepare }) {
  const { t } = useTranslation()
  const methods = useForm<ReviewDraft>({
    defaultValues: {
      instructions: detail.instructions ?? '',
      lines: Object.fromEntries(
        detail.items.map((i) => [i.id, { approved: i.qty_requested, fault: i.rafal_fault, reason: '', custom: '' }])
      ),
    },
  })
  return (
    <FormProvider {...methods}>
      <form
        onSubmit={methods.handleSubmit((draft) => {
          const lines = detail.items.map((i) => {
            const v = draft.lines[i.id]
            return {
              return_item_id: i.id,
              qty_approved: v.approved,
              rafal_fault: !!v.fault,
              rejection_reason:
                v.approved < i.qty_requested
                  ? v.reason === 'other'
                    ? v.custom.trim()
                    : t('returnRequests.review.reasons.' + v.reason)
                  : null,
            }
          })
          prepare(
            { action: 'review', body: { lines, instructions: draft.instructions.trim() || null } },
            lines
              .map((v, index) =>
                [
                  detail.items[index].product_name,
                  v.qty_approved + '/' + detail.items[index].qty_requested,
                  v.rejection_reason,
                  t('returnRequests.review.fault') +
                    ' ' +
                    t(v.rafal_fault ? 'returnRequests.review.yes' : 'returnRequests.review.no'),
                ]
                  .filter(Boolean)
                  .join(' · ')
              )
              .concat(draft.instructions)
              .join('\n')
          )
        })}
      >
        <ReviewFields
          lines={detail.items.map((i) => ({ id: i.id, name: i.product_name, requested_quantity: i.qty_requested }))}
          disabled={false}
          onEdit={() => {}}
          templates={Object.values(detail.instruction_templates ?? {}).filter((x) => typeof x === 'string')}
        />
      </form>
    </FormProvider>
  )
}
export function LaravelReturnWorkspace({
  detail,
  country,
  disabled,
  warehouse = false,
}: {
  detail: ReturnDetail
  country: string
  disabled: boolean
  warehouse?: boolean
}) {
  const { t } = useTranslation(),
    actor = useAuth(),
    client = useQueryClient(),
    scope = returnScope(country),
    mutation = useLaravelCommand(country, detail, warehouse),
    lock = useRef(false)
  const [confirmation, setConfirmation] = useState<{ command: ReturnCommand; summary: string } | null>(null),
    [message, setMessage] = useState('')
  const key = [...partialReturnsKeys.scope(scope), 'refund-submitted', detail.id],
    locked = client.getQueryData(key) === true
  const allowed = (action: ReturnCommand['action']) =>
    permitted(actor, detail, action, warehouse) &&
    (action === 'receive' ? validReceiptItems(detail.items) : validItems(detail.items))
  const prepare: Prepare = (command, summary) => {
    if (!disabled && allowed(command.action)) setConfirmation({ command, summary })
  }
  const submit = async () => {
    if (
      !confirmation ||
      disabled ||
      lock.current ||
      !isReturnScopeCurrent(scope) ||
      !allowed(confirmation.command.action)
    )
      return
    const financial = confirmation.command.action === 'refund'
    if (financial && client.getQueryData(key)) return
    lock.current = true
    if (financial) client.setQueryData(key, true)
    try {
      await mutation.mutateAsync(confirmation.command)
      setMessage(t('returnRequests.laravel.submitted'))
    } catch (error) {
      const rejected = axios.isAxiosError(error) && error.response?.status === 422
      if (financial && rejected) client.removeQueries({ queryKey: key, exact: true })
      setMessage(
        t(
          rejected
            ? 'returnRequests.laravel.validation'
            : financial
              ? 'returnRequests.refund.unresolved'
              : 'returnRequests.review.failed'
        )
      )
    } finally {
      setConfirmation(null)
      lock.current = false
    }
  }
  const refund = detail.refund
  return (
    <article className="space-y-4" dir={t('returnRequests.direction')}>
      <DashboardPageHeader
        title={<bdi>{detail.reference}</bdi>}
        actions={warehouse ? undefined : <ReturnRequestBackLink />}
      />
      {detail.status && <ReturnRequestStatusBadge value={detail.status.value} label={detail.status.label} />}{' '}
      <bdi>{detail.order_number}</bdi> {detail.customer?.name?.trim()} {detail.warehouse?.name}{' '}
      {!warehouse && detail.order?.id && (
        <Link className="underline" to={Routes.orderDetailPath(detail.order.id) + withCountry('', country)}>
          {t('returnRequests.workspace.viewOrder')}
        </Link>
      )}
      <OrderDetailsSection title={t('returnRequests.review.submitted')}>
        {detail.items.map((i) => (
          <div key={i.id} className="space-y-1 border-b py-3">
            <h3 className="font-semibold">{i.product_name}</h3>
            <p>{i.engraving?.text}</p>
            <p>
              {t('returnRequests.review.requested')} {i.qty_requested}{' '}
              {i.qty_approved != null && (
                <>
                  {t('returnRequests.review.approved')} {i.qty_approved}
                </>
              )}
            </p>
            {i.purchased_qty != null && (
              <p>
                {t('returnRequests.review.purchased')} {i.purchased_qty}
              </p>
            )}
            {typeof i.rafal_fault === 'boolean' && (
              <p>
                {t('returnRequests.review.fault')} {t('returnRequests.review.' + (i.rafal_fault ? 'yes' : 'no'))}
              </p>
            )}
            <p>
              {i.reason?.label} {i.notes}
            </p>
            <Photos urls={i.photos} />
            <p>{i.rejection_reason}</p>
            {i.receipt && (
              <>
                <p>
                  {qtyKeys
                    .map((k, index) => t('returnRequests.receipt.' + qtyLabels[index]) + ' ' + i.receipt![k])
                    .join(' · ')}{' '}
                  {i.qty_approved != null &&
                    received(i) != null &&
                    t('returnRequests.receipt.missing') + ' ' + (i.qty_approved - received(i)!)}
                </p>
                <p>{i.receipt.notes}</p>
                <Photos urls={i.receipt.photos} />
              </>
            )}
            {Number(i.qty_excluded) > 0 && (
              <p>
                {t('returnRequests.refund.excluded')} {i.qty_excluded} {i.exclusion_reason}
              </p>
            )}
          </div>
        ))}
        <p>{detail.instructions}</p>
        <p>{detail.decision_note}</p>
      </OrderDetailsSection>
      {!!detail.earlier_returns?.length && (
        <OrderDetailsSection title={t('returnRequests.review.earlier')}>
          {detail.earlier_returns.map((row) => (
            <Link
              className="block underline"
              key={row.id}
              to={Routes.returnRequestDetailPath(row.id) + withCountry('', country)}
            >
              {row.reference}
            </Link>
          ))}
        </OrderDetailsSection>
      )}
      {!!detail.history?.length && (
        <OrderDetailsSection title={t('returnRequests.review.audit')}>
          {detail.history.map((h, i) => (
            <p key={i}>
              {h.created_at} {typeof h.to_status === 'string' ? h.to_status : h.to_status?.label} {h.note}
            </p>
          ))}
        </OrderDetailsSection>
      )}
      {refund && (
        <OrderDetailsSection title={t('returnRequests.refund.history')}>
          <p>
            {refund.total} {typeof refund.method === 'string' ? refund.method : refund.method?.label}{' '}
            {refund.provider_ref} {refund.refunded_at}{' '}
            {refund.vat != null && t('returnRequests.laravel.vat') + ' ' + refund.vat}{' '}
            {refund.points != null && t('returnRequests.laravel.points') + ' ' + refund.points}
          </p>
        </OrderDetailsSection>
      )}
      {(locked || detail.has_refund_error || refund?.failed_at || refund?.error) &&
        detail.status?.value === 'received' && <p role="status">{t('returnRequests.refund.unresolved')}</p>}
      <fieldset disabled={disabled || mutation.isPending} className="space-y-4">
        {!warehouse && allowed('review') && (
          <OrderDetailsSection title={t('returnRequests.workspace.reviewDecision')}>
            <ReviewForm detail={detail} prepare={prepare} />
          </OrderDetailsSection>
        )}
        {allowed('receive') && (
          <OrderDetailsSection title={t('returnRequests.receipt.title')}>
            <ReceiptForm detail={detail} prepare={prepare} />
          </OrderDetailsSection>
        )}
        {!warehouse && detail.status?.value === 'received' && hasStaffPermission(actor, 'returns.view') && (
          <OrderDetailsSection title={t('returnRequests.refund.title')}>
            <LaravelRefundForm
              detail={detail}
              country={country}
              allowed={!locked && allowed('refund')}
              prepare={prepare}
            />
          </OrderDetailsSection>
        )}
      </fieldset>
      {message && <p role="status">{message}</p>}
      <Dialog
        open={!!confirmation}
        onOpenChange={(open) => {
          if (!open && !lock.current) setConfirmation(null)
        }}
      >
        <DialogContent>
          <DialogTitle>
            {t(
              confirmation?.command.action === 'review'
                ? 'returnRequests.review.confirm'
                : confirmation?.command.action === 'receive'
                  ? 'returnRequests.receipt.confirm'
                  : 'returnRequests.refund.confirm'
            )}
          </DialogTitle>
          <DialogDescription className="whitespace-pre-line">{confirmation?.summary}</DialogDescription>
          <DialogFooter>
            <Button variant="outline" disabled={mutation.isPending} onClick={() => setConfirmation(null)}>
              {t('returnRequests.actions.cancel')}
            </Button>
            <Button disabled={disabled || mutation.isPending} onClick={() => void submit()}>
              {t('returnRequests.laravel.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  )
}
