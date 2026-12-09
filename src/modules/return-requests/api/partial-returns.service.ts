import { z } from 'zod'
import { isAxiosError } from 'axios'
import { $http } from '@/utils/http'
import * as input from '../schemas/partial-return.commands'
import * as dto from '../schemas/partial-return.schema'
import type * as Wire from '../types/partial-return.types'
import { PartialReturnRequestError } from '../utils/return-request-errors'
import { returnScope, isReturnScopeCurrent } from '../queries/partial-returns.keys'
import { quoteMatchesInput } from '../utils/return-quote-selection'

export type ReturnRequestContext = { countryCode: string; signal?: AbortSignal }
const base = '/dashboard/return-requests'
const path = (id: number) => `${base}/${input.wireId.parse(id)}`
const options = (context: ReturnRequestContext) => ({
  ...context,
  headers: { Accept: 'application/json' },
  suppressErrorNotification: true,
  suppressSuccessNotification: true,
  suppressForbiddenRedirect: true,
})
const commandHeaders = (key: string) => ({
  Accept: 'application/json',
  'Idempotency-Key': z.string().uuid().parse(key),
})
function parse<T extends z.ZodTypeAny>(schema: T, value: unknown): z.infer<T> {
  const failure = dto.partialReturnErrorSchema.safeParse(value)
  if (failure.success) throw new PartialReturnRequestError(failure.data)
  return dto.successSchema(schema).parse(value).data
}
async function command(id: number, suffix: string, data: object, key: string, context: ReturnRequestContext) {
  const response = await $http.post({
    ...options(context),
    url: `${path(id)}/${suffix}`,
    data,
    headers: commandHeaders(key),
  })
  const result = parse(dto.commandResultSchema, response.data)
  if (result.return_id !== id) throw new Error('Return acknowledgement identity mismatch')
  // 202 is accepted and unresolved, never successful financial settlement.
  if (response.status === 202 && (result.status !== 'received' || result.attempt_id === null))
    throw new Error('Invalid unresolved refund acknowledgement')
  return { result, reconciliationRequired: response.status === 202 }
}
const evidencePath = (orderNumber: string, evidenceId?: number) =>
  `/orders/${encodeURIComponent(z.string().min(1).parse(orderNumber))}/return-evidence${evidenceId === undefined ? '' : `/${input.wireId.parse(evidenceId)}`}`

// Explicit opt-in migration boundary. Existing returnRequestsService readers stay unnegotiated.
export const partialReturnsService = {
  async list(filters: Wire.PartialReturnFilters, context: ReturnRequestContext) {
    const query = input.partialReturnFiltersSchema.parse(filters)
    const response = await $http.get({
      ...options(context),
      url: base,
      query: { ...query, contract: 'partial_returns_v1' },
      paramsSerializer: { indexes: false },
    })
    const envelope = dto.negotiatedListEnvelopeSchema.parse(response.data)
    const items: Wire.NegotiatedSummary[] = []
    const invalidRows: { row: number; fields: string[] }[] = []
    envelope.data.forEach((value, index) => {
      const parsed = dto.negotiatedSummarySchema.safeParse(value)
      if (
        parsed.success &&
        parsed.data.contract_kind === 'partial_returns_v1' &&
        parsed.data.country_code !== context.countryCode
      )
        throw new Error('Return country mismatch')
      if (
        parsed.success &&
        (!query.view || (parsed.data.contract_kind === 'partial_returns_v1' && parsed.data.projection === 'warehouse'))
      )
        items.push(parsed.data)
      else
        invalidRows.push({
          row: index + 1,
          fields: parsed.success ? ['projection'] : parsed.error.issues.map((issue) => issue.path.join('.')),
        })
    })
    return { items, meta: envelope.meta, invalidRows }
  },
  async show(id: number, context: ReturnRequestContext) {
    const response = await $http.get({ ...options(context), url: path(id), query: { contract: 'partial_returns_v1' } })
    const result = parse(dto.negotiatedDetailSchema, response.data)
    if (
      result.id !== id ||
      (result.contract_kind === 'partial_returns_v1' && result.country_code !== context.countryCode)
    )
      throw new Error('Return identity mismatch')
    return result
  },
  async quote(id: number, data: Wire.QuoteInput, context: ReturnRequestContext) {
    const request = input.quoteInputSchema.parse(data)
    const response = await $http.post({ ...options(context), url: `${path(id)}/quote`, data: request })
    const quote = parse(dto.quoteSchema, response.data)
    if (!quoteMatchesInput(quote, request)) throw new Error('Quote context mismatch')
    return quote
  },
  review: (id: number, data: Wire.ReviewInput, key: string, context: ReturnRequestContext) =>
    command(id, 'review', input.reviewInputSchema.parse(data), key, context),
  receive: (id: number, data: Wire.ReceiptInput, key: string, context: ReturnRequestContext) =>
    command(id, 'receipt', input.receiptInputSchema.parse(data), key, context),
  refund: (id: number, data: Wire.RefundInput, key: string, context: ReturnRequestContext) =>
    command(id, 'refund', input.refundInputSchema.parse(data), key, context),
  reconcile: (id: number, attemptId: number, data: Wire.ExpectedVersions, key: string, context: ReturnRequestContext) =>
    command(
      id,
      `refund-attempts/${input.wireId.parse(attemptId)}/reconcile`,
      input.expectedVersionsSchema.parse(data),
      key,
      context
    ),
  closeWithoutRefund: (id: number, data: Wire.CloseInput, key: string, context: ReturnRequestContext) =>
    command(id, 'close-without-refund', input.closeInputSchema.parse(data), key, context),
  async addParcelNote(orderId: number, data: Wire.ParcelNoteInput, key: string, context: ReturnRequestContext) {
    const response = await $http.post({
      ...options(context),
      url: `/dashboard/orders/${input.wireId.parse(orderId)}/return-parcel-notes`,
      data: input.parcelNoteInputSchema.parse(data),
      headers: commandHeaders(key),
    })
    const note = parse(dto.orderNoteSchema, response.data)
    if (note.order_id !== orderId || note.return_id !== data.return_id) throw new Error('Parcel note identity mismatch')
    return note
  },
  // Imperative only: do not wrap in Query/useMutation or persist/log the response.
  async bankDetails(id: number, context: ReturnRequestContext) {
    const scope = returnScope(context.countryCode)
    if (!isReturnScopeCurrent(scope)) throw new Error('Return scope changed')
    const response = await $http.get({
      ...options(context),
      url: `${path(id)}/bank-details`,
      query: { purpose: 'refund_transfer' },
    })
    if (context.signal?.aborted || !isReturnScopeCurrent(scope)) throw new Error('Return scope changed')
    const result = parse(dto.bankDetailsSchema, response.data)
    if (result.return_id !== id) throw new Error('Bank details identity mismatch')
    return result
  },
  async uploadEvidence(
    orderNumber: string,
    data: Wire.EvidenceUploadInput,
    file: File,
    key: string,
    context: ReturnRequestContext
  ) {
    const fields = input.evidenceUploadInputSchema.parse(data)
    if (!['image/jpeg', 'image/png', 'image/heic'].includes(file.type) || file.size < 1 || file.size > 5000000)
      throw new Error('Invalid evidence file')
    const body = new FormData()
    Object.entries(fields).forEach(([name, value]) => body.append(name, String(value)))
    body.append('file', file)
    const response = await $http.post({
      ...options(context),
      url: evidencePath(orderNumber),
      data: body,
      isFormData: true,
      headers: commandHeaders(key),
    })
    const result = parse(dto.evidenceMetadataSchema, response.data)
    if (
      result.order_line_id !== fields.order_line_id ||
      result.return_id !== fields.return_id ||
      result.purpose !== fields.purpose ||
      result.condition !== fields.condition
    )
      throw new Error('Evidence binding mismatch')
    return result
  },
  async evidence(orderNumber: string, evidenceId: number, context: ReturnRequestContext) {
    const response = await $http.get({ ...options(context), url: evidencePath(orderNumber, evidenceId) })
    const result = parse(dto.evidenceMetadataSchema, response.data)
    if (result.id !== evidenceId) throw new Error('Evidence identity mismatch')
    return result
  },
  async evidenceContent(orderNumber: string, evidenceId: number, context: ReturnRequestContext) {
    const response = await $http
      .get<Blob>({
        ...options(context),
        url: `${evidencePath(orderNumber, evidenceId)}/content`,
        responseType: 'blob',
        headers: { Accept: 'image/jpeg, image/png, image/heic, application/json' },
      })
      .catch(async (error: unknown) => {
        // Axios returns JSON error bodies as Blobs when responseType is blob.
        // Preserve the feature error envelope without changing global interceptors.
        if (isAxiosError(error) && error.response?.data instanceof Blob && error.response.data.type.includes('json')) {
          let value: unknown
          try {
            value = JSON.parse(await error.response.data.text())
          } catch {
            throw error
          }
          const failure = dto.partialReturnErrorSchema.safeParse(value)
          if (failure.success)
            throw new PartialReturnRequestError(
              failure.data,
              error.response.status,
              error.response.headers['retry-after']
            )
        }
        throw error
      })
    if (!['image/jpeg', 'image/png', 'image/heic'].includes(response.data.type)) {
      if (response.data.type.includes('json')) parse(z.never(), JSON.parse(await response.data.text()))
      throw new Error('Invalid evidence content type')
    }
    return response.data
  },
  async removeEvidence(orderNumber: string, evidenceId: number, key: string, context: ReturnRequestContext) {
    const response = await $http.delete({
      ...options(context),
      url: evidencePath(orderNumber, evidenceId),
      headers: commandHeaders(key),
    })
    const result = parse(z.object({ evidence_id: z.literal(evidenceId), deleted: z.literal(true) }), response.data)
    return result
  },
}
