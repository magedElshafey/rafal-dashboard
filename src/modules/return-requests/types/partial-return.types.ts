import type { z } from 'zod'
import type * as response from '../schemas/partial-return.schema'
import type * as command from '../schemas/partial-return.commands'

export type NegotiatedReturn = z.infer<typeof response.negotiatedDetailSchema>
export type NegotiatedSummary = z.infer<typeof response.negotiatedSummarySchema>
export type StaffSummary = z.infer<typeof response.staffSummarySchema>
export type WarehouseSummary = z.infer<typeof response.warehouseSummarySchema>
export type StaffReturn = z.infer<typeof response.staffReturnSchema>
export type WarehouseReturn = z.infer<typeof response.warehouseReturnSchema>
export type LegacyReturn = z.infer<typeof response.staffLegacyReturnSchema>
export type ReturnAccess = z.infer<typeof response.returnAccessSchema>
export type ReturnQuote = z.infer<typeof response.quoteSchema>
export type QuoteSnapshot = z.infer<typeof response.quoteSnapshotSchema>
export type CommandResult = z.infer<typeof response.commandResultSchema>
export type ReturnAttempt = z.infer<typeof response.attemptSchema>
export type EvidenceMetadata = z.infer<typeof response.evidenceMetadataSchema>
export type BankDetails = z.infer<typeof response.bankDetailsSchema>
export type ParcelNote = z.infer<typeof response.orderNoteSchema>
export type ReturnAggregate = z.infer<typeof response.returnAggregateSchema>
export type ReturnLineAggregate = z.infer<typeof response.returnLineAggregateSchema>
export type PartialReturnError = z.infer<typeof response.partialReturnErrorSchema>
export type PartialReturnFilters = z.infer<typeof command.partialReturnFiltersSchema>
export type QuoteInput = z.infer<typeof command.quoteInputSchema>
export type ReviewInput = z.infer<typeof command.reviewInputSchema>
export type ReceiptInput = z.infer<typeof command.receiptInputSchema>
export type RefundInput = z.infer<typeof command.refundInputSchema>
export type CloseInput = z.infer<typeof command.closeInputSchema>
export type ExpectedVersions = z.infer<typeof command.expectedVersionsSchema>
export type ParcelNoteInput = z.infer<typeof command.parcelNoteInputSchema>
export type EvidenceUploadInput = z.infer<typeof command.evidenceUploadInputSchema>
export type ReviewLine = z.infer<typeof command.reviewLineSchema>
export type ReceiptInputLine = z.infer<typeof command.receiptInputLineSchema>
export type RefundSelection = z.infer<typeof command.refundSelectionSchema>
export type Exclusion = z.infer<typeof command.exclusionSchema>
