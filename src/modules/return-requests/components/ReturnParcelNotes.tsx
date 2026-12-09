import { useRef, useState } from 'react'
import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/store/auth'
import { FormWrapper } from '@/components/core/FormWrapper'
import { Button } from '@/components/ui/button'
import { useReturnParcelNote } from '../hooks/usePartialReturns'
import { canAddParcelNote } from '../utils/partial-return-access'
import { isReturnScopeCurrent, returnScope } from '../queries/partial-returns.keys'
import { partialReturnFeedback } from '../utils/return-request-errors'
import type { StaffReturn, WarehouseReturn } from '../types/partial-return.types'
import { ReturnRequestDetailsSection } from './ReturnRequestDetailsSection'

type Draft = { text: string; kind: 'unapproved_parcel' | 'late_parcel' }
function Fields({ cancelled, disabled }: { cancelled: boolean; disabled: boolean }) {
  const {
    register,
    formState: { errors },
  } = useFormContext<Draft>()
  const { t } = useTranslation()
  return (
    <fieldset disabled={disabled} className="space-y-3">
      <label className="block">
        {t('returnRequests.receipt.parcelKind')}
        <select className="block w-full rounded-md border bg-background p-2" {...register('kind')}>
          <option value="unapproved_parcel">{t('returnRequests.receipt.unapproved_parcel')}</option>
          {cancelled && <option value="late_parcel">{t('returnRequests.receipt.late_parcel')}</option>}
        </select>
      </label>
      <label className="block">
        {t('returnRequests.receipt.parcelText')}
        <textarea
          className="block min-h-20 w-full rounded-md border bg-background p-2"
          maxLength={500}
          aria-invalid={!!errors.text}
          {...register('text', {
            validate: (value) => Boolean(value.trim()) || t('returnRequests.receipt.noteRequired'),
            maxLength: 500,
          })}
        />
      </label>
      {errors.text && <p role="alert">{errors.text.message}</p>}
      <Button type="submit">{t('returnRequests.receipt.saveNote')}</Button>
    </fieldset>
  )
}
export function ReturnParcelNotes({
  detail,
  countryCode,
  disabled,
}: {
  detail: StaffReturn | WarehouseReturn
  countryCode: string
  disabled: boolean
}) {
  const { t } = useTranslation()
  const actor = useAuth(),
    mutation = useReturnParcelNote(countryCode, detail)
  const [scope] = useState(() => returnScope(countryCode))
  const [message, setMessage] = useState('')
  const lock = useRef(false)
  const pending = useRef<{ data: Draft & { return_id: number }; key: string } | null>(null)
  const [uncertain, setUncertain] = useState(false)
  const allowed = canAddParcelNote(actor, detail) && isReturnScopeCurrent(scope)
  const execute = async (command: NonNullable<typeof pending.current>) => {
    if (disabled || !allowed || lock.current) return
    lock.current = true
    try {
      await mutation.mutateAsync(command)
      if (isReturnScopeCurrent(scope)) {
        pending.current = null
        setUncertain(false)
        setMessage(t('returnRequests.receipt.noteSaved'))
      }
    } catch (error) {
      if (isReturnScopeCurrent(scope)) {
        const feedback = partialReturnFeedback(error, t('returnRequests.receipt.failed'))
        setUncertain(feedback.code === 'UNKNOWN_OUTCOME')
        setMessage(feedback.code === 'UNKNOWN_OUTCOME' ? t('returnRequests.receipt.noteUncertain') : feedback.message)
      }
    } finally {
      lock.current = false
    }
  }
  return (
    <ReturnRequestDetailsSection title={t('returnRequests.receipt.parcels')}>
      <p>{t('returnRequests.receipt.parcelHelp')}</p>
      <ul className="space-y-2">
        {detail.parcel_notes.map((note) => (
          <li key={note.id}>
            <strong>{t(`returnRequests.receipt.${note.kind}`)}</strong>
            <p className="whitespace-pre-wrap">
              <bdi>{note.text}</bdi>
            </p>
          </li>
        ))}
      </ul>
      {allowed && (
        <FormWrapper<Draft>
          defaultValues={{ text: '', kind: detail.status === 'cancelled' ? 'late_parcel' : 'unapproved_parcel' }}
          submissionDisabled={disabled || mutation.isPending || uncertain}
          onSubmit={async (data, methods) => {
            if (lock.current || uncertain) return
            const command = {
              data: { ...data, text: data.text.trim(), return_id: detail.id },
              key: crypto.randomUUID(),
            }
            pending.current = command
            await execute(command)
            if (!pending.current && isReturnScopeCurrent(scope)) methods.reset()
          }}
        >
          <Fields cancelled={detail.status === 'cancelled'} disabled={disabled || mutation.isPending || uncertain} />
        </FormWrapper>
      )}
      {uncertain && allowed && pending.current && (
        <Button disabled={disabled || mutation.isPending} onClick={() => void execute(pending.current!)}>
          {t('returnRequests.receipt.retryNote')}
        </Button>
      )}
      {message && <p role="status">{message}</p>}
    </ReturnRequestDetailsSection>
  )
}
