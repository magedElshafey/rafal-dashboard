import { z } from 'zod'
import {
  closeInputSchema,
  receiptInputSchema,
  refundInputSchema,
  reviewInputSchema,
  quoteInputSchema,
} from './partial-return.commands'
import type { StaffReturn, WarehouseReturn } from '../types/partial-return.types'

function issue(ctx: z.RefinementCtx, path: (string | number)[], message: string) {
  ctx.addIssue({ code: 'custom', path, message })
}
function versions(
  value: { expected_order_version: number; expected_return_version: number },
  detail: StaffReturn | WarehouseReturn,
  ctx: z.RefinementCtx
) {
  if (value.expected_order_version !== detail.order_version || value.expected_return_version !== detail.version)
    issue(ctx, [], 'Stale resource version')
}
// Immediate form bounds only. The server still owns lifecycle and all monetary calculations.
export function reviewInputFor(detail: StaffReturn) {
  return reviewInputSchema.superRefine((value, ctx) => {
    versions(value, detail, ctx)
    if (value.lines.length !== detail.lines.length) issue(ctx, ['lines'], 'All requested lines required')
    value.lines.forEach((line, index) => {
      const original = detail.lines.find((item) => item.order_line_id === line.order_line_id)
      if (!original || line.approved_quantity > original.requested_quantity)
        issue(ctx, ['lines', index, 'approved_quantity'], 'Invalid approved quantity')
      if (original && line.approved_quantity < original.requested_quantity && !line.rejection_reason)
        issue(ctx, ['lines', index, 'rejection_reason'], 'Rejection reason required')
    })
  })
}
export function receiptInputFor(detail: StaffReturn | WarehouseReturn) {
  return receiptInputSchema.superRefine((value, ctx) => {
    versions(value, detail, ctx)
    const approved = detail.lines.filter((line) => (line.approved_quantity ?? 0) > 0)
    if (value.lines.length !== approved.length) issue(ctx, ['lines'], 'All approved lines required')
    value.lines.forEach((line, index) => {
      const original = approved.find((item) => item.order_line_id === line.order_line_id)
      if (
        !original ||
        line.sellable_quantity + line.damaged_quantity + line.nonmatching_quantity > (original.approved_quantity ?? 0)
      )
        issue(ctx, ['lines', index], 'Receipt exceeds approval')
    })
  })
}
function validateExclusions(
  value: Pick<z.infer<typeof closeInputSchema>, 'lines' | 'expected_order_version' | 'expected_return_version'>,
  detail: StaffReturn | WarehouseReturn,
  ctx: z.RefinementCtx,
  closing: boolean
) {
  versions(value, detail, ctx)
  const received = detail.lines.filter(
    (line) =>
      line.receipt &&
      line.receipt.sellable_quantity + line.receipt.damaged_quantity + line.receipt.nonmatching_quantity > 0
  )
  if (value.lines.length !== received.length) issue(ctx, ['lines'], 'All received lines required')
  value.lines.forEach((line, index) => {
    const receipt = received.find((item) => item.order_line_id === line.order_line_id)?.receipt
    if (!receipt) {
      issue(ctx, ['lines', index], 'Unknown received line')
      return
    }
    for (const condition of ['sellable', 'damaged', 'nonmatching'] as const) {
      const excluded = line.exclusions
        .filter((exclusion) => exclusion.receipt_condition === condition)
        .reduce((sum, exclusion) => sum + exclusion.quantity, 0)
      const quantity = receipt[`${condition}_quantity`]
      if (excluded > quantity || ((closing || condition === 'nonmatching') && excluded !== quantity))
        issue(ctx, ['lines', index, 'exclusions'], 'Invalid condition exclusion quantity')
    }
  })
}
export function refundInputFor(detail: StaffReturn) {
  return refundInputSchema.superRefine((value, ctx) => {
    validateExclusions(value, detail, ctx, false)
    if ((detail.method.kind === 'bank_transfer') !== (value.transfer_record !== null))
      issue(ctx, ['transfer_record'], 'Transfer record does not match payment method')
  })
}
export function finalQuoteInputFor(detail: StaffReturn | WarehouseReturn) {
  return quoteInputSchema.superRefine((value, ctx) => {
    if (value.stage !== 'final') issue(ctx, ['stage'], 'Final quote required')
    else validateExclusions(value, detail, ctx, false)
  })
}
export function closeInputFor(detail: StaffReturn) {
  return closeInputSchema.superRefine((value, ctx) => validateExclusions(value, detail, ctx, true))
}
