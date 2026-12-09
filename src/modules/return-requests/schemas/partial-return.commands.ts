import { z } from 'zod'

export const wireId = z.number().int().positive().safe()
export const wireCount = z.number().int().nonnegative().safe()
export const wireMoney = z.string().regex(/^\d+\.\d{2}$/)
export const wireTimestamp = z.string().datetime()
export const wireDate = z.string().date()
export const returnStatusSchema = z.enum([
  'requested',
  'approved',
  'partially_approved',
  'received',
  'refunded',
  'rejected',
  'cancelled',
])
export const returnReasonSchema = z.enum([
  'damaged',
  'not_as_described',
  'engraving_error',
  'no_longer_needed',
  'other',
])
export const expectedVersionsSchema = z
  .object({ expected_order_version: wireId, expected_return_version: wireId })
  .strict()

export function uniqueLines<T extends z.ZodType<{ order_line_id: number }>>(schema: T) {
  return z
    .array(schema)
    .min(1)
    .refine((lines) => new Set(lines.map((line) => line.order_line_id)).size === lines.length, 'Duplicate order line')
}

export const reviewLineSchema = z
  .object({
    order_line_id: wireId,
    approved_quantity: wireCount,
    rejection_reason: z.string().trim().min(1).max(250).nullable(),
    rafal_fault: z.boolean().nullable(),
  })
  .strict()
  .refine(
    (line) =>
      line.approved_quantity === 0
        ? line.rafal_fault === null && line.rejection_reason !== null
        : line.rafal_fault !== null,
    'Invalid review decision'
  )

export const exclusionSchema = z
  .object({
    receipt_condition: z.enum(['sellable', 'damaged', 'nonmatching']),
    quantity: wireId,
    reason_code: z.enum(['used', 'customer_damage', 'nonmatching', 'other']),
    reason_text: z.string().trim().min(1).max(250).nullable(),
  })
  .strict()
  .refine((value) => value.reason_code !== 'other' || value.reason_text !== null, 'Exclusion reason required')
  .refine(
    (value) => value.receipt_condition !== 'nonmatching' || value.reason_code === 'nonmatching',
    'Nonmatching exclusion required'
  )

export const refundSelectionSchema = z
  .object({
    order_line_id: wireId,
    exclusions: z
      .array(exclusionSchema)
      .refine(
        (values) =>
          new Set(values.map((v) => JSON.stringify([v.receipt_condition, v.reason_code, v.reason_text]))).size ===
          values.length,
        'Duplicate exclusion bucket'
      ),
  })
  .strict()
export const quoteInputSchema = z.discriminatedUnion('stage', [
  expectedVersionsSchema.extend({ stage: z.literal('review'), lines: uniqueLines(reviewLineSchema) }),
  expectedVersionsSchema.extend({ stage: z.literal('final'), lines: uniqueLines(refundSelectionSchema) }),
])
export const reviewInputSchema = expectedVersionsSchema
  .extend({ lines: uniqueLines(reviewLineSchema), instructions: z.string().trim().min(1).max(500).nullable() })
  .refine(
    (value) =>
      value.lines.some((line) => line.approved_quantity > 0)
        ? value.instructions !== null
        : value.instructions === null,
    'Invalid return instructions'
  )

const receiptEvidenceInputSchema = z
  .object({
    condition: z.enum(['damaged', 'nonmatching']),
    evidence_ids: z.array(wireId).min(1).max(4),
    note: z.string().trim().min(1).max(500),
  })
  .strict()
export const receiptInputLineSchema = z
  .object({
    order_line_id: wireId,
    sellable_quantity: wireCount,
    damaged_quantity: wireCount,
    nonmatching_quantity: wireCount,
    evidence: z.array(receiptEvidenceInputSchema),
  })
  .strict()
  .superRefine((line, ctx) => {
    const ids = line.evidence.flatMap((e) => e.evidence_ids)
    if (
      ids.length > 4 ||
      new Set(ids).size !== ids.length ||
      new Set(line.evidence.map((e) => e.condition)).size !== line.evidence.length
    )
      ctx.addIssue({ code: 'custom', path: ['evidence'], message: 'Invalid evidence allocation' })
    for (const condition of ['damaged', 'nonmatching'] as const) {
      if (line[`${condition}_quantity`] > 0 && !line.evidence.some((e) => e.condition === condition))
        ctx.addIssue({ code: 'custom', path: ['evidence'], message: 'Condition evidence required' })
    }
  })
export const receiptInputSchema = expectedVersionsSchema
  .extend({ lines: uniqueLines(receiptInputLineSchema), note: z.string().max(500).nullable() })
  .refine(
    (value) =>
      value.lines.some((line) => line.sellable_quantity + line.damaged_quantity + line.nonmatching_quantity > 0),
    'Receipt must contain units'
  )
export const transferRecordSchema = z
  .object({ reference: z.string().trim().min(1).max(100), transferred_on: wireDate })
  .strict()
export const closeInputSchema = expectedVersionsSchema.extend({
  quote_token: z.string().min(1),
  lines: uniqueLines(refundSelectionSchema),
})
export const refundInputSchema = closeInputSchema.extend({ transfer_record: transferRecordSchema.nullable() })
export const parcelNoteInputSchema = z
  .object({
    return_id: wireId,
    kind: z.enum(['unapproved_parcel', 'late_parcel']),
    text: z.string().trim().min(1).max(500),
  })
  .strict()
export const evidenceUploadInputSchema = z
  .object({
    order_line_id: wireId,
    purpose: z.literal('warehouse_receipt'),
    return_id: wireId,
    condition: z.enum(['damaged', 'nonmatching']),
  })
  .strict()
export const partialReturnFiltersSchema = z
  .object({
    page: wireId.optional(),
    per_page: wireId.max(100).optional(),
    status: z.array(returnStatusSchema).optional(),
    order_id: wireId.optional(),
    warehouse_id: wireId.optional(),
    date_from: wireDate.optional(),
    date_to: wireDate.optional(),
    sort_by: z.enum(['created_at', 'status']).optional(),
    sort_dir: z.enum(['asc', 'desc']).optional(),
    view: z.literal('expected').optional(),
    q: z.string().max(100).optional(),
  })
  .strict()
  .refine((v) => !v.view || v.warehouse_id !== undefined, 'Expected returns requires warehouse')
  .refine((v) => v.q === undefined || v.view === 'expected', 'Search requires expected view')
  .refine((v) => !v.date_from || !v.date_to || v.date_from <= v.date_to, 'Invalid date range')
