import type { TFunction } from 'i18next'
import type { ReviewInput, StaffReturn } from '../types/partial-return.types'
import { reviewInputFor } from '../schemas/partial-return.validation'

export type ReviewDraft = {
  lines: Record<string, { approved: number; reason: string; custom: string; fault: boolean }>
  instructions: string
}
export const faultReason = (reason: string) => ['damaged', 'not_as_described', 'engraving_error'].includes(reason)
export function reviewDefaults(detail: StaffReturn, t: TFunction): ReviewDraft {
  const faults = detail.lines.map((line) => faultReason(line.reason_code))
  return {
    lines: Object.fromEntries(
      detail.lines.map((line) => [
        String(line.order_line_id),
        { approved: line.requested_quantity, reason: '', custom: '', fault: faultReason(line.reason_code) },
      ])
    ),
    instructions:
      faults.some(Boolean) && !faults.every(Boolean)
        ? ''
        : t(
            `returnRequests.review.templates.${faults.every(Boolean) ? 'collection' : faults.some(Boolean) ? 'mixed' : 'customer'}`
          ),
  }
}
export function reviewPayload(detail: StaffReturn, draft: ReviewDraft, t: TFunction): ReviewInput {
  const lines = detail.lines.map((line) => {
    const value = draft.lines[String(line.order_line_id)]
    return {
      order_line_id: line.order_line_id,
      approved_quantity: Number(value.approved),
      rejection_reason:
        Number(value.approved) < line.requested_quantity
          ? value.reason === 'other'
            ? value.custom.trim()
            : value.reason
              ? t(`returnRequests.review.reasons.${value.reason}`)
              : ''
          : null,
      rafal_fault: Number(value.approved) > 0 ? value.fault : null,
    }
  })
  return reviewInputFor(detail).parse({
    expected_order_version: detail.order_version,
    expected_return_version: detail.version,
    lines,
    instructions: lines.some((line) => line.approved_quantity > 0) ? draft.instructions.trim() : null,
  })
}
