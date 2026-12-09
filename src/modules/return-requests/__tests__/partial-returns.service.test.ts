import { beforeEach, describe, expect, it, vi } from 'vitest'
import axios, { type InternalAxiosRequestConfig } from 'axios'
import { createHttpClient } from '@/utils/create-http-client'
import { partialReturnsService as service } from '../api/partial-returns.service'
import { returnRequestsService } from '../api/return-requests.service'
import fixtures from './partial-returns-contract.fixture.json'
import legacy from './return-request-show.fixture.json'
import * as command from '../schemas/partial-return.commands'
import { useAuth } from '@/store/auth'
import { partialReturnFeedback } from '../utils/return-request-errors'

const transport = vi.hoisted(() => ({ client: undefined as ReturnType<typeof createHttpClient> | undefined }))
vi.mock('@/utils/http', () => ({
  $http: {
    get: (...args: Parameters<ReturnType<typeof createHttpClient>['get']>) => transport.client!.get(...args),
    post: (...args: Parameters<ReturnType<typeof createHttpClient>['post']>) => transport.client!.post(...args),
    delete: (...args: Parameters<ReturnType<typeof createHttpClient>['delete']>) => transport.client!.delete(...args),
  },
}))
const context = { countryCode: 'SA' }
const key = '00000000-0000-4000-8000-000000000001'
let requests: InternalAxiosRequestConfig[]
let response: unknown
let status: number
const instance = axios.create({ baseURL: 'https://synthetic.invalid/api' })
beforeEach(() => {
  requests = []
  status = 200
  response = fixtures.S2[0]
  instance.defaults.adapter = async (config) => {
    requests.push(config)
    return { config, data: response, status, statusText: 'OK', headers: {} }
  }
  transport.client = createHttpClient(instance)
  useAuth.setState({
    isAuthenticated: true,
    admin: { id: 1, name: 'Synthetic', email: '', roles: [] },
    sessionVersion: 1,
    returnAuthorizationGeneration: 1,
    countryProfile: 'legacy',
  })
})

describe('RC.2 HTTP service boundary (isolated Axios adapter)', () => {
  it('decodes a JSON denial returned as binary without losing the stable code', async () => {
    const data = { ...fixtures.finalExamples[3], code: 'EVIDENCE_EXPIRED' }
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
    Object.defineProperty(blob, 'text', { value: async () => JSON.stringify(data) })
    instance.defaults.adapter = async (config) => {
      throw new axios.AxiosError('Expired', 'ERR_BAD_REQUEST', config, undefined, {
        config,
        data: blob,
        status: 410,
        statusText: 'Gone',
        headers: { 'retry-after': '5' },
      })
    }
    const error = await service.evidenceContent('RF-10517', 801, context).catch((error) => error)
    expect(partialReturnFeedback(error, 'Fallback')).toMatchObject({ code: 'EVIDENCE_EXPIRED', retryAfter: '5' })
  })
  it('negotiates only explicit readers and uses bracketed arrays, country and cancellation', async () => {
    response = fixtures.S1[0]
    const signal = new AbortController().signal
    expect(
      (await service.list({ status: ['requested', 'received'], page: 1 }, { ...context, signal })).items
    ).toHaveLength(1)
    expect(instance.getUri(requests[0])).toContain('status%5B%5D=requested&status%5B%5D=received')
    expect(requests[0].params.contract).toBe('partial_returns_v1')
    expect(requests[0].headers.get('X-Country-Code')).toBe('SA')
    expect(requests[0].signal).toBe(signal)
    response = legacy
    await returnRequestsService.show(legacy.data.id)
    expect(requests[1].params).toBeUndefined()
  })
  it('checks exact detail identity, country and invalid-row diagnostics', async () => {
    await expect(service.show(202, context)).rejects.toThrow('identity mismatch')
    await expect(service.show(201, { countryCode: 'AE' })).rejects.toThrow('identity mismatch')
    response = {
      ...fixtures.S1[0],
      data: [fixtures.S1[0].data[0], { contract_kind: 'unknown', private: 'do not echo' }],
    }
    expect((await service.list({}, context)).invalidRows[0]).toMatchObject({ row: 2 })
    expect(JSON.stringify((await service.list({}, context)).invalidRows)).not.toContain('do not echo')
  })
  it('forwards exact command paths, versions, bodies and idempotency without automatic retries', async () => {
    response = fixtures.S4[1]
    await service.review(201, command.reviewInputSchema.parse(fixtures.S4[0]), key, context)
    response = fixtures.S5[1]
    await service.receive(201, command.receiptInputSchema.parse(fixtures.S5[0]), key, context)
    response = fixtures.S6[1]
    await service.refund(201, command.refundInputSchema.parse(fixtures.S6[0]), key, context)
    response = fixtures.S7[1]
    await service.reconcile(201, 901, command.expectedVersionsSchema.parse(fixtures.S7[0]), key, context)
    response = fixtures.S8[1]
    await service.closeWithoutRefund(201, command.closeInputSchema.parse(fixtures.S8[0]), key, context)
    expect(requests.map((r) => r.url)).toEqual(
      ['review', 'receipt', 'refund', 'refund-attempts/901/reconcile', 'close-without-refund'].map(
        (p) => `/dashboard/return-requests/201/${p}`
      )
    )
    for (const request of requests) {
      expect(request.headers.get('Idempotency-Key')).toBe(key)
      expect(request.suppressForbiddenRedirect).toBe(true)
      expect(request.suppressErrorNotification).toBe(true)
    }
    expect(JSON.parse(requests[0].data)).toEqual(fixtures.S4[0])
    await expect(
      service.review(201, command.reviewInputSchema.parse(fixtures.S4[0]), 'invalid', context)
    ).rejects.toThrow()
    expect(requests).toHaveLength(5)
  })
  it('distinguishes 202 unresolved acknowledgements from settled refunds', async () => {
    response = { ...fixtures.S6[1], data: { ...fixtures.S6[1].data, status: 'received' } }
    status = 202
    expect(await service.refund(201, command.refundInputSchema.parse(fixtures.S6[0]), key, context)).toMatchObject({
      reconciliationRequired: true,
      result: { status: 'received' },
    })
    expect(requests).toHaveLength(1)
  })
  it('validates quote context and sends no idempotency key for calculations', async () => {
    response = fixtures.S3[1]
    await service.quote(201, command.quoteInputSchema.parse(fixtures.S3[0]), context)
    expect(requests[0].headers.has('Idempotency-Key')).toBe(false)
    await expect(
      service.quote(201, { ...command.quoteInputSchema.parse(fixtures.S3[0]), expected_order_version: 10 }, context)
    ).rejects.toThrow('Quote context mismatch')
  })
  it('uploads real multipart fields and reads binary evidence using image Accept', async () => {
    response = {
      ...fixtures.E1[1],
      data: { ...fixtures.E1[1].data, purpose: 'warehouse_receipt', return_id: 201, condition: 'damaged' },
    }
    await service.uploadEvidence(
      'RF/10517',
      { order_line_id: 102, purpose: 'warehouse_receipt', return_id: 201, condition: 'damaged' },
      new File(['png'], 'synthetic.png', { type: 'image/png' }),
      key,
      context
    )
    expect(requests[0].url).toBe('/orders/RF%2F10517/return-evidence')
    expect(requests[0].data).toBeInstanceOf(FormData)
    expect(requests[0].data.get('condition')).toBe('damaged')
    expect(requests[0].headers.get('Content-Type')).not.toBe('multipart/form-data')
    response = new Blob(['synthetic'], { type: 'image/png' })
    expect(await service.evidenceContent('RF-10517', 801, context)).toBe(response)
    expect(requests[1].responseType).toBe('blob')
    expect(requests[1].headers.get('Accept')).toContain('image/png')
  })
  it('reads/removes scoped evidence and appends only the specified parcel note', async () => {
    response = fixtures.E2[0]
    await service.evidence('RF-10517', 801, context)
    response = fixtures.E4[0]
    await service.removeEvidence('RF-10517', 801, key, context)
    response = fixtures.S9[1]
    await service.addParcelNote(10517, command.parcelNoteInputSchema.parse(fixtures.S9[0]), key, context)
    expect(requests[1].method).toBe('delete')
    expect(requests[1].headers.get('Idempotency-Key')).toBe(key)
    expect(requests[2].url).toBe('/dashboard/orders/10517/return-parcel-notes')
  })
  it('reads bank details imperatively and discards a late response after logout', async () => {
    response = fixtures.S10[0]
    expect((await service.bankDetails(202, context)).return_id).toBe(202)
    expect(requests[0].params).toEqual({ purpose: 'refund_transfer' })
    instance.defaults.adapter = async (config) => {
      useAuth.getState().logout()
      return { config, data: response, status: 200, statusText: 'OK', headers: {} }
    }
    await expect(service.bankDetails(202, context)).rejects.toThrow('scope changed')
  })
})

it('normalizes stable error codes, stable line identities, conflicts, attempts and Retry-After', () => {
  const data = {
    success: false,
    message: 'Localized safe message',
    data: null,
    code: 'STALE_QUOTE',
    errors: { 'lines.0.quantity': ['Changed'] },
    field_errors: [{ path: 'lines.0.quantity', code: 'INVALID_QUANTITY', order_line_id: 101 }],
    current: { order_version: 3, return_version: 2, return_id: 201, status: 'received' },
    attempt_id: 901,
  }
  const error = { isAxiosError: true, response: { data, headers: { 'retry-after': '5' } } }
  expect(partialReturnFeedback(error, 'Fallback')).toMatchObject({
    code: 'STALE_QUOTE',
    message: data.message,
    fieldErrors: [{ order_line_id: 101 }],
    current: data.current,
    attemptId: 901,
    retryAfter: '5',
    definitiveRefundFailure: false,
  })
  for (const code of [
    'FORBIDDEN',
    'WAREHOUSE_SCOPE_VIOLATION',
    'FINANCIAL_CAP_EXCEEDED',
    'ZERO_VALUE_SETTLEMENT_REQUIRES_REVIEW',
    'STALE_RESOURCE_VERSION',
    'INVALID_QUOTE',
  ])
    expect(partialReturnFeedback({ ...error, response: { data: { ...data, code } } }, '').code).toBe(code)
  expect(partialReturnFeedback(new Error('Network timeout'), 'Fallback')).toMatchObject({
    reconciliationRequired: true,
    definitiveRefundFailure: false,
    message: 'Fallback',
  })
  expect(
    partialReturnFeedback({ ...error, response: { data: { ...data, code: 'REFUND_FAILED' } } }, '')
      .definitiveRefundFailure
  ).toBe(true)
})
