import { useEffect } from 'react'
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { currentTransferDate, receivedLines, type RefundDetail, type RefundDraft } from '../utils/return-refund-form'

function Line({ detail, id }: { detail: RefundDetail; id: number }) {
  const { t } = useTranslation(),
    { register, control } = useFormContext<RefundDraft>()
  const prefix = `lines.${id}.buckets` as const
  const { fields, append, remove } = useFieldArray({ control, name: prefix })
  const values = useWatch({ control, name: prefix })
  const line = detail.lines.find((line) => line.order_line_id === id)!
  return (
    <section className="space-y-3 rounded-md border p-3" aria-label={t('returnRequests.review.line', { id })}>
      <h3>{detail.order_lines.find((line) => line.order_line_id === id)?.name}</h3>
      {(['sellable', 'damaged', 'nonmatching'] as const).map((condition) => (
        <p key={condition}>
          {t(`returnRequests.receipt.${condition}`)}: {line.receipt![`${condition}_quantity`]} ·{' '}
          {t('returnRequests.refund.eligible')}:{' '}
          {Math.max(
            0,
            line.receipt![`${condition}_quantity`] -
              values
                .filter((e) => e.receipt_condition === condition)
                .reduce((sum, e) => sum + (Number(e.quantity) || 0), 0)
          )}
        </p>
      ))}
      {fields.map((field, index) => (
        <div key={field.id} className="grid gap-2 rounded-md border p-3 sm:grid-cols-2">
          <label>
            {t('returnRequests.refund.condition')}
            <select
              className="block w-full rounded-md border bg-background p-2"
              disabled={field.receipt_condition === 'nonmatching'}
              {...register(`${prefix}.${index}.receipt_condition`)}
            >
              {['sellable', 'damaged', ...(field.receipt_condition === 'nonmatching' ? ['nonmatching'] : [])].map(
                (condition) => (
                  <option key={condition} value={condition}>
                    {t(`returnRequests.receipt.${condition}`)}
                  </option>
                )
              )}
            </select>
          </label>
          <label>
            {t('returnRequests.refund.excluded')}
            <Input
              type="number"
              min={1}
              step={1}
              max={line.receipt![`${values[index]?.receipt_condition ?? 'sellable'}_quantity`]}
              readOnly={field.receipt_condition === 'nonmatching'}
              {...register(`${prefix}.${index}.quantity`, { valueAsNumber: true })}
            />
          </label>
          <label>
            {t('returnRequests.refund.reason')}
            <select
              className="block w-full rounded-md border bg-background p-2"
              disabled={field.receipt_condition === 'nonmatching'}
              {...register(`${prefix}.${index}.reason_code`)}
            >
              {['used', 'customer_damage', 'nonmatching', 'other'].map((reason) => (
                <option key={reason} value={reason}>
                  {t(`returnRequests.refund.reasons.${reason}`)}
                </option>
              ))}
            </select>
          </label>
          {values[index]?.reason_code === 'other' && (
            <label>
              {t('returnRequests.refund.reasonText')}
              <Input maxLength={250} {...register(`${prefix}.${index}.reason_text`)} />
            </label>
          )}
          {field.receipt_condition !== 'nonmatching' && (
            <Button type="button" variant="outline" onClick={() => remove(index)}>
              {t('returnRequests.refund.remove')}
            </Button>
          )}
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        onClick={() => append({ receipt_condition: 'sellable', quantity: 1, reason_code: 'used', reason_text: null })}
      >
        {t('returnRequests.refund.add')}
      </Button>
    </section>
  )
}
export function RefundFields({
  detail,
  disabled,
  editable,
  cod,
  onDraft,
}: {
  detail: RefundDetail
  disabled: boolean
  editable: boolean
  cod: boolean
  onDraft: (draft: RefundDraft) => void
}) {
  const { t } = useTranslation(),
    { register } = useFormContext<RefundDraft>()
  const values = useWatch<RefundDraft>(),
    snapshot = JSON.stringify(values)
  useEffect(() => {
    onDraft(JSON.parse(snapshot) as RefundDraft)
  }, [snapshot, onDraft])
  return (
    <>
      <fieldset disabled={disabled || !editable} className="space-y-3">
        <legend className="font-semibold">{t('returnRequests.refund.exclusions')}</legend>
        {receivedLines(detail).map((line) => (
          <Line key={line.order_line_id} id={line.order_line_id} detail={detail} />
        ))}
      </fieldset>
      {cod && editable && (
        <fieldset disabled={disabled} className="space-y-3">
          <legend>{t('returnRequests.refund.transfer')}</legend>
          <label className="block">
            {t('returnRequests.refund.reference')}
            <Input maxLength={100} {...register('reference')} />
          </label>
          <label className="block">
            {t('returnRequests.refund.date')}
            <Input type="date" max={currentTransferDate()} {...register('transferred_on')} />
          </label>
          <label className="flex gap-2">
            <input type="checkbox" {...register('transferConfirmed')} />
            {t('returnRequests.refund.transferConfirmed')}
          </label>
        </fieldset>
      )}
      {editable && (
        <Button type="submit" disabled={disabled}>
          {t('returnRequests.refund.prepare')}
        </Button>
      )}
    </>
  )
}
