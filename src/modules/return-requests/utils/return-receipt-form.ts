import type { ReceiptInput, StaffReturn, WarehouseReturn } from '../types/partial-return.types'
import { receiptInputFor } from '../schemas/partial-return.validation'

export const receiptConditions = ['sellable', 'damaged', 'nonmatching'] as const
export type EvidenceCondition = 'damaged' | 'nonmatching'
export type ReceiptDraft = {
  lines: Record<
    string,
    { sellable: number; damaged: number; nonmatching: number; damagedNote: string; nonmatchingNote: string }
  >
  note: string
}
export type ReceiptUpload = {
  key: string
  lineId: number
  condition: EvidenceCondition
  file: File
  status: 'pending' | 'uploaded' | 'failed' | 'removing' | 'remove_failed'
  id?: number
}
export function receiptDefaults(detail: StaffReturn | WarehouseReturn): ReceiptDraft {
  return {
    lines: Object.fromEntries(
      detail.lines
        .filter((l) => (l.approved_quantity ?? 0) > 0)
        .map((l) => [
          String(l.order_line_id),
          { sellable: 0, damaged: 0, nonmatching: 0, damagedNote: '', nonmatchingNote: '' },
        ])
    ),
    note: '',
  }
}
export function receiptPayload(
  detail: StaffReturn | WarehouseReturn,
  draft: ReceiptDraft,
  uploads: ReceiptUpload[]
): ReceiptInput {
  if (uploads.some((u) => u.status !== 'uploaded' || !u.id || !(draft.lines[String(u.lineId)]?.[u.condition] > 0)))
    throw new Error('Unresolved evidence')
  return receiptInputFor(detail).parse({
    expected_order_version: detail.order_version,
    expected_return_version: detail.version,
    note: draft.note.trim() || null,
    lines: detail.lines
      .filter((l) => (l.approved_quantity ?? 0) > 0)
      .map((l) => {
        const row = draft.lines[String(l.order_line_id)]
        return {
          order_line_id: l.order_line_id,
          sellable_quantity: row.sellable,
          damaged_quantity: row.damaged,
          nonmatching_quantity: row.nonmatching,
          evidence: (['damaged', 'nonmatching'] as const)
            .filter((c) => row[c] > 0)
            .map((condition) => ({
              condition,
              note: row[`${condition}Note`],
              evidence_ids: uploads
                .filter((u) => u.lineId === l.order_line_id && u.condition === condition)
                .map((u) => u.id!),
            })),
        }
      }),
  })
}
