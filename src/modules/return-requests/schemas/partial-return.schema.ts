import { z } from 'zod'
import {
  exclusionSchema,
  parcelNoteInputSchema,
  refundSelectionSchema,
  returnReasonSchema,
  returnStatusSchema,
  reviewLineSchema,
  transferRecordSchema,
  uniqueLines,
  wireCount,
  wireId,
  wireMoney,
  wireTimestamp,
} from './partial-return.commands'

const text = z.string().min(1)
const currency = z.enum(['SAR', 'AED'])
const country = z.enum(['SA', 'AE'])
// Retain future status text for readable history; access helpers require a known status.
const readableStatus = text
export const returnAccessSchema = z.object({
  read_scope: z.enum(['country', 'assigned_warehouses', 'none']),
  warehouse_ids: z.array(wireId),
})
export const returnAggregateSchema = z.object({
  order_version: wireId,
  label: z.enum(['none', 'processing', 'partial', 'full']),
  open_return_id: wireId.nullable(),
  refunded_total: wireMoney,
  currency,
  can_request_return: z.boolean(),
  window_closes_at: wireTimestamp.nullable(),
})
export const returnLineAggregateSchema = z.object({
  order_line_id: wireId,
  delivered_quantity: wireCount,
  received_quantity: wireCount,
  refunded_quantity: wireCount,
  refunded_amount: wireMoney,
})
export const methodSchema = z.object({
  kind: z.enum(['original_payment', 'bank_transfer']),
  provider_label: z.string().nullable(),
  masked_destination: z.string().nullable(),
})
const quoteLine = z.object({ order_line_id: wireId, quantity: wireCount, amount: wireMoney, vat: wireMoney })
const feeQuote = z.object({ code: z.enum(['shipping', 'gift_wrap']), amount: wireMoney, vat: wireMoney })
const quoteFields = {
  order_version: wireId,
  return_version: wireId.nullable(),
  quoted_at: wireTimestamp,
  currency,
  lines: z.array(quoteLine),
  fees: z.array(feeQuote),
  amount: wireMoney,
  vat: wireMoney,
  prior_refunded_total: wireMoney,
  remaining_paid: wireMoney,
  cap_passed: z.boolean(),
  fees_eligibility: z.enum(['confirmed', 'conditional', 'ineligible']),
  method: methodSchema,
}
const customerSelection = z.object({
  lines: uniqueLines(z.object({ order_line_id: wireId, quantity: wireId, reason_code: returnReasonSchema })),
})
const reviewSelection = z.object({ lines: uniqueLines(reviewLineSchema) })
const finalSelection = z.object({ lines: uniqueLines(refundSelectionSchema) })
export const quoteSnapshotSchema = z.discriminatedUnion('stage', [
  z.object({ ...quoteFields, stage: z.literal('customer'), selection: customerSelection }),
  z.object({ ...quoteFields, stage: z.literal('review'), return_version: wireId, selection: reviewSelection }),
  z.object({ ...quoteFields, stage: z.literal('final'), return_version: wireId, selection: finalSelection }),
])
export const quoteSchema = z.discriminatedUnion('stage', [
  z.object({
    ...quoteFields,
    stage: z.literal('review'),
    return_version: wireId,
    selection: reviewSelection,
    quote_token: z.null(),
  }),
  z.object({
    ...quoteFields,
    stage: z.literal('final'),
    return_version: wireId,
    selection: finalSelection,
    quote_token: text,
    account_holder_display: z.string().max(70).optional(),
  }),
])
export const commandResultSchema = z.object({
  operation_id: text,
  return_id: wireId,
  reference: text,
  status: returnStatusSchema,
  version: wireId,
  order_id: wireId,
  order_version: wireId,
  attempt_id: wireId.nullable(),
})
export const attemptSchema = z.object({
  id: wireId,
  status: z.enum(['processing', 'succeeded', 'failed', 'unknown']),
  created_at: wireTimestamp,
  completed_at: wireTimestamp.nullable(),
  amount: wireMoney,
  vat: wireMoney,
  safe_code: text.nullable(),
  reconciliation_required: z.boolean(),
  transfer_record: transferRecordSchema.nullable(),
})
export const evidenceMetadataSchema = z.object({
  id: wireId,
  order_id: wireId,
  order_line_id: wireId,
  return_id: wireId.nullable(),
  purpose: z.enum(['customer_request', 'warehouse_receipt']),
  condition: z.enum(['damaged', 'nonmatching']).nullable(),
  media_type: z.enum(['image/jpeg', 'image/png', 'image/heic']),
  size_bytes: wireId.max(5000000),
  state: z.enum(['uploaded', 'attached']),
  preview_supported: z.boolean(),
})
export const bankDetailsSchema = z.object({
  return_id: wireId,
  account_holder: text.max(70),
  iban: text,
  expires_at: wireTimestamp,
})
export const orderNoteSchema = parcelNoteInputSchema
  .extend({ id: wireId, order_id: wireId, created_at: wireTimestamp })
  .strip()
const receiptLine = z.object({
  sellable_quantity: wireCount,
  damaged_quantity: wireCount,
  nonmatching_quantity: wireCount,
  missing_quantity: wireCount,
})
const warehouseEvidence = z.object({
  order_line_id: wireId,
  condition: z.enum(['damaged', 'nonmatching']),
  evidence_ids: z.array(wireId),
  note: z.string().max(500),
})
const orderLineDisplay = z.object({
  order_line_id: wireId,
  name: z.string(),
  image_url: z.string().nullable(),
  variant: z.string().nullable(),
  engraving_text: z.string().nullable(),
  purchased_quantity: wireId,
})
// Unknown capability names or nonboolean values disable the whole action set.
// They never become truthy action permissions through coercion or passthrough.
function capabilities<T extends z.ZodRawShape>(shape: T) {
  const schema = z.object(shape).strict()
  const denied = Object.fromEntries(Object.keys(shape).map((key) => [key, false]))
  return z.unknown().transform((value) => schema.parse(schema.safeParse(value).success ? value : denied))
}
export const staffCapabilitiesSchema = capabilities({
  can_review: z.boolean(),
  can_receive: z.boolean(),
  can_quote_refund: z.boolean(),
  can_execute_refund: z.boolean(),
  can_reconcile: z.boolean(),
  can_close_without_refund: z.boolean(),
  can_view_bank_details: z.boolean(),
})
const warehouseCapabilities = capabilities({ can_receive: z.boolean(), can_quote_refund: z.boolean() })
const identity = {
  contract_kind: z.literal('partial_returns_v1'),
  id: wireId,
  reference: text,
  order_id: wireId,
  order_number: text,
  country_code: country,
  status: readableStatus,
  version: wireId,
  original_warehouse_id: wireId,
}
export const staffSummarySchema = z.object({
  ...identity,
  projection: z.literal('staff'),
  currency,
  created_at: wireTimestamp,
  requested_quantity: wireCount,
  approved_quantity: wireCount.nullable(),
  estimated_amount: wireMoney.nullable(),
  refunded_amount: wireMoney,
  customer_display_name: z.string(),
  approved_at: wireTimestamp.nullable(),
})
export const warehouseSummarySchema = z.object({
  ...identity,
  projection: z.literal('warehouse'),
  approved_quantity: wireCount.nullable(),
  approved_at: wireTimestamp.nullable(),
})
const legacyPerson = z.object({ id: wireId, name: z.string(), email: z.string() })
export const staffLegacyReturnSchema = z.object({
  contract_kind: z.literal('legacy_return_v0'),
  id: wireId,
  order: z.object({ id: wireId, order_number: text, status: text }),
  user: legacyPerson,
  status: text,
  reason: text,
  reason_label: z.string(),
  comment: z.string().nullable(),
  decision_note: z.string().nullable(),
  decided_by_admin: legacyPerson.nullable(),
  decided_at: wireTimestamp.nullable(),
  created_at: wireTimestamp,
  updated_at: wireTimestamp,
  workflow_available: z.literal(false),
  legacy_capabilities: capabilities({ can_approve: z.boolean(), can_reject: z.boolean() }),
})
const operationalFields = {
  order_version: wireId,
  order_lines: z.array(orderLineDisplay),
  instructions: z.string().max(500).nullable(),
  cancellation_reason: z.enum(['customer_cancelled', 'receipt_timeout']).nullable(),
  receipt_confirmed_at: wireTimestamp.nullable(),
  receipt_evidence: z.array(warehouseEvidence).nullable(),
  receipt_note: z.string().max(500).nullable(),
  parcel_notes: z.array(orderNoteSchema),
}
export const warehouseReturnSchema = z.object({
  ...identity,
  ...operationalFields,
  projection: z.literal('warehouse'),
  lines: uniqueLines(
    z.object({
      order_line_id: wireId,
      approved_quantity: wireCount.nullable(),
      receipt: receiptLine.nullable(),
      evidence_ids: z.array(wireId),
    })
  ),
  staff_capabilities: warehouseCapabilities,
})
export const staffReturnSchema = z.object({
  ...identity,
  ...operationalFields,
  projection: z.literal('staff'),
  currency,
  created_at: wireTimestamp,
  updated_at: wireTimestamp,
  lines: uniqueLines(
    z.object({
      id: wireId,
      order_line_id: wireId,
      requested_quantity: wireId,
      reason_code: returnReasonSchema,
      note: z.string().max(500).nullable(),
      evidence_ids: z.array(wireId),
      approved_quantity: wireCount.nullable(),
      rejected_quantity: wireCount.nullable(),
      rejection_reason: z.string().max(250).nullable(),
      rafal_fault: z.boolean().nullable(),
      receipt: receiptLine.nullable(),
      exclusions: z.array(exclusionSchema).nullable(),
      refunded_quantity: wireCount,
      refunded_amount: wireMoney,
      refunded_vat: wireMoney,
    })
  ),
  closure_reason: z.enum(['review_rejected', 'all_received_excluded']).nullable(),
  refund: z
    .object({
      amount: wireMoney,
      vat: wireMoney,
      refunded_at: wireTimestamp,
      method: methodSchema,
      lines: z.array(quoteLine),
      fees: z.array(feeQuote),
    })
    .nullable(),
  refund_progress: z.enum(['not_started', 'processing', 'complete']),
  method: methodSchema,
  history: z.array(z.object({ status: readableStatus, occurred_at: wireTimestamp })),
  capabilities: capabilities({ can_cancel: z.boolean(), can_view_evidence: z.boolean() }),
  submission_estimate: quoteSnapshotSchema,
  customer: z.object({ id: wireId.nullable(), display_name: z.string() }),
  review_estimate: quoteSnapshotSchema.nullable(),
  attempts: z.array(attemptSchema),
  audit: z.array(z.object({ action: z.string(), actor_id: wireId.nullable(), occurred_at: wireTimestamp })),
  staff_capabilities: staffCapabilitiesSchema,
})
export const negotiatedSummarySchema = z.union([
  staffLegacyReturnSchema,
  z.discriminatedUnion('projection', [staffSummarySchema, warehouseSummarySchema]),
])
export const negotiatedDetailSchema = z.union([
  staffLegacyReturnSchema,
  z.discriminatedUnion('projection', [staffReturnSchema, warehouseReturnSchema]),
])
export const successSchema = <T extends z.ZodTypeAny>(data: T) =>
  z.object({ success: z.literal(true), message: z.string(), data })
export const negotiatedListEnvelopeSchema = successSchema(z.array(z.unknown())).extend({
  meta: z.object({ current_page: wireId, per_page: wireId.max(100), last_page: wireId, total: wireCount }),
})
export const partialReturnErrorSchema = z.object({
  success: z.literal(false),
  message: z.string(),
  data: z.null(),
  code: text,
  errors: z.record(z.array(z.string())),
  field_errors: z.array(z.object({ path: text, code: text, order_line_id: wireId.nullable() })),
  current: z
    .object({
      order_version: wireId,
      return_version: wireId.nullable(),
      return_id: wireId.nullable(),
      status: readableStatus.nullable(),
    })
    .nullable(),
  attempt_id: wireId.nullable(),
})
