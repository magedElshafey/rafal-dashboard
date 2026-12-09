import type { Exclusion, StaffReturn, WarehouseReturn } from '../types/partial-return.types'
import { finalQuoteInputFor } from '../schemas/partial-return.validation'
export type RefundDetail = StaffReturn | WarehouseReturn
export type RefundDraft = {
  lines: Record<string, { buckets: Exclusion[] }>
  reference: string
  transferred_on: string
  transferConfirmed: boolean
}
export const receivedLines = (detail: RefundDetail) =>
  detail.lines.filter(
    (line) =>
      line.receipt &&
      line.receipt.sellable_quantity + line.receipt.damaged_quantity + line.receipt.nonmatching_quantity > 0
  )
export function refundDefaults(detail: RefundDetail): RefundDraft {
  return {
    reference: '',
    transferred_on: '',
    transferConfirmed: false,
    lines: Object.fromEntries(
      receivedLines(detail).map((line) => {
        const saved =
          detail.projection === 'staff'
            ? detail.lines.find((item) => item.order_line_id === line.order_line_id)?.exclusions
            : null
        const buckets: Exclusion[] = saved?.length
          ? structuredClone(saved)
          : line.receipt!.nonmatching_quantity
            ? [
                {
                  receipt_condition: 'nonmatching',
                  quantity: line.receipt!.nonmatching_quantity,
                  reason_code: 'nonmatching',
                  reason_text: null,
                },
              ]
            : []
        return [String(line.order_line_id), { buckets }]
      })
    ),
  }
}
export function refundQuoteInput(detail: RefundDetail, draft: RefundDraft) {
  return finalQuoteInputFor(detail).parse({
    stage: 'final',
    expected_order_version: detail.order_version,
    expected_return_version: detail.version,
    lines: receivedLines(detail).map((line) => ({
      order_line_id: line.order_line_id,
      exclusions: draft.lines[String(line.order_line_id)].buckets.map((bucket) => ({
        ...bucket,
        reason_text: bucket.reason_text?.trim() || null,
      })),
    })),
  })
}
export function allReceivedExcluded(detail: RefundDetail, lines: { order_line_id: number; exclusions: Exclusion[] }[]) {
  return receivedLines(detail).every((line) =>
    ['sellable', 'damaged', 'nonmatching'].every(
      (condition) =>
        lines
          .find((item) => item.order_line_id === line.order_line_id)
          ?.exclusions.filter((e) => e.receipt_condition === condition)
          .reduce((sum, e) => sum + e.quantity, 0) ===
        line.receipt![`${condition}_quantity` as keyof NonNullable<typeof line.receipt>]
    )
  )
}
export function currentTransferDate() {
  // Calendar date in the accepted SA operational timezone, never the workstation timezone.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}
