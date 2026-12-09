import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
// Bootstrap through the application's service boundary before inspecting Axios.
import '@/utils/http'
import { z } from 'zod'
import axiosInstance from '@/config/axios'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import { queryClient } from '@/lib/react-query/query-client'
import { ordersService } from '@/modules/orders/api/orders.service'
import { ordersKeys } from '@/modules/orders/queries/orders.keys'
import { emptyOrdersFilters } from '@/modules/orders/utils/order-filters'
import { observer } from '@/utils/observer'
import { partialReturnsService as returns } from '../api/partial-returns.service'
import { returnRequestsService as legacy } from '../api/return-requests.service'
import { canActOnReturn } from '../utils/partial-return-access'
import {
  returnScope,
  isReturnScopeCurrent,
  partialReturnsKeys,
  invalidateReturnCommand,
} from '../queries/partial-returns.keys'
import {
  enabled,
  startSimulator,
  simulatorFingerprint,
  context,
  key,
  versions,
  must,
  outcome,
  login,
  syncProfile,
  raw,
  rawData,
  readContext,
  createReturn,
  staffDetail,
  warehouseDetail,
  reviewBody,
  receiveAll,
  finalInput,
  prepareReceived,
  png,
  type Simulator,
} from './shared-http.helpers'

// Explicit opt-in. Every case launches/stops its own ephemeral-port Storefront process.
// No adapter mocks, simulator imports, second ledger, or production endpoint.
describe.skipIf(!enabled)('Phase 02-E actual Dashboard → Storefront HTTP', () => {
  const originalBaseURL = axiosInstance.defaults.baseURL
  let sim: Simulator | undefined
  let traceId: number | undefined
  let wireRequests: {
    url: string
    country: unknown
    language: unknown
    locale: unknown
    accept: unknown
    authenticated: boolean
    idempotent: boolean
  }[] = []
  const start = async (settings?: Record<string, string>) => {
    sim = await startSimulator(settings)
    return sim
  }
  beforeEach(async () => {
    wireRequests = []
    traceId = axiosInstance.interceptors.response.use((response) => {
      const h = response.config.headers
      wireRequests.push({
        url: axiosInstance.getUri(response.config),
        country: h.get('X-Country-Code'),
        language: h.get('Accept-Language'),
        locale: h.get('X-Locale'),
        accept: h.get('Accept'),
        authenticated: Boolean(h.get('Authorization')),
        idempotent: Boolean(h.get('Idempotency-Key')),
      })
      return response
    })
    useAuth.getState().logout()
    queryClient.clear()
    await i18n.changeLanguage('en')
    // jsdom lacks Blob.text; FileReader is its browser-compatible equivalent.
    if (!Blob.prototype.text)
      Object.defineProperty(Blob.prototype, 'text', {
        configurable: true,
        value(this: Blob) {
          return new Promise<string>((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(String(reader.result))
            reader.onerror = () => reject(new Error('Blob read failed'))
            reader.readAsText(this)
          })
        },
      })
  })
  afterEach(async () => {
    axiosInstance.defaults.baseURL = originalBaseURL
    await i18n.changeLanguage('en')
    if (traceId !== undefined) axiosInstance.interceptors.response.eject(traceId)
    vi.restoreAllMocks()
    observer.unsubscribe('notify')
    useAuth.getState().logout()
    queryClient.clear()
    if (sim) {
      const launched = sim
      sim = undefined
      await launched.stop()
      expect(simulatorFingerprint(), 'Simulator source changed during this case; restart and rerun').toBe(
        launched.fingerprint
      )
    }
  })

  it('P1 accepts the real extended staff profile without weakening country or return-access schemas', async () => {
    await start()
    await login('warehouse')
    const profile = await must('P1 strict profile', syncProfile)
    expect(profile.permissions).toEqual(['returns.receive'])
    expect(profile.return_access?.read_scope).toBe('assigned_warehouses')
    expect(profile.return_access?.warehouse_ids).toHaveLength(1)
    expect(useAuth.getState().returnAccess).toEqual(profile.return_access)
    expect(useAuth.getState().effectivePermissions).toEqual(profile.permissions)
    expect(useAuth.getState().countryProfile).toMatchObject({ assigned_countries: profile.assigned_countries })
    expect(isReturnScopeCurrent(returnScope('SA'))).toBe(true)
    expect(isReturnScopeCurrent(returnScope('AE'))).toBe(false)
  })

  it('runs R1/R2/R3 through real role logins, partial approval, receipt, refund and shared order/customer reads', async () => {
    const s = await start()
    const c = await readContext(s)
    const [x, y] = c.lines
    const scenarios = [
      {
        selection: [{ order_line_id: x.order_line_id, quantity: 3, reason_code: 'no_longer_needed' }],
        approved: [2],
        amount: '162.00',
        vat: '21.13',
        fault: false,
      },
      {
        selection: [
          { order_line_id: x.order_line_id, quantity: 3, reason_code: 'damaged' },
          { order_line_id: y.order_line_id, quantity: 2, reason_code: 'engraving_error' },
        ],
        approved: [3, 1],
        amount: '378.00',
        vat: '49.31',
        fault: true,
      },
      {
        selection: [{ order_line_id: y.order_line_id, quantity: 1, reason_code: 'engraving_error' }],
        approved: [1],
        amount: '135.00',
        vat: '17.61',
        fault: true,
      },
    ]
    for (const scenario of scenarios) {
      const created = await createReturn(s, scenario.selection)
      await login('manager')
      let r = await staffDetail(created.return_id)
      expect(r.order_lines).toHaveLength(c.lines.length)
      const list = await must('S1 negotiated list', () =>
        returns.list({ order_id: c.order_id, status: ['requested', 'received'], per_page: 1, page: 1 }, context)
      )
      expect(list.invalidRows).toEqual([])
      expect(list.items[0]?.id).toBe(r.id)
      expect(list.meta.per_page).toBe(1)
      const listRequest = wireRequests.at(-1)!
      expect(new URL(listRequest.url).searchParams.getAll('status[]')).toEqual(['requested', 'received'])
      expect(new URL(listRequest.url).searchParams.get('contract')).toBe('partial_returns_v1')
      expect(listRequest).toMatchObject({ country: 'SA', language: 'en', locale: 'en', authenticated: true })
      const nextPage = await must('S1 pagination', () =>
        returns.list({ order_id: c.order_id, status: ['requested', 'received'], per_page: 1, page: 2 }, context)
      )
      expect(nextPage.items).toHaveLength(0)
      expect(nextPage.meta.current_page).toBe(2)
      const review = reviewBody(r, scenario.approved, scenario.fault)
      const quote = await must('S3 review quote', () =>
        returns.quote(r.id, { ...versions(r), stage: 'review', lines: review.lines }, context)
      )
      expect(quote.amount).toBe(scenario.amount)
      await must('S4 partial review', () => returns.review(r.id, review, key(), context))
      await login('warehouse')
      const w = await warehouseDetail(r.id)
      expect(w.order_lines.map((l) => l.order_line_id)).toEqual(w.lines.map((l) => l.order_line_id))
      const expected = await must('S1 expected', () =>
        returns.list(
          { view: 'expected', warehouse_id: w.original_warehouse_id, status: ['approved', 'partially_approved'] },
          context
        )
      )
      expect(expected.items.some((item) => item.id === w.id)).toBe(true)
      expect(expected.invalidRows).toEqual([])
      const wire = await rawData(
        z.record(z.unknown()),
        raw(s, `/dashboard/return-requests/${w.id}?contract=partial_returns_v1`, { staff: true })
      )
      for (const forbidden of [
        'customer',
        'bank_details',
        'iban',
        'account_holder',
        'attempts',
        'audit',
        'submission_estimate',
        'review_estimate',
        'method',
        'currency',
      ])
        expect(Object.prototype.hasOwnProperty.call(wire, forbidden), `Warehouse disclosed ${forbidden}`).toBe(false)
      await receiveAll(w)
      await login('finance')
      r = await staffDetail(r.id)
      const input = await finalInput(r)
      const final = await must('S3 final quote', () =>
        returns.quote(r.id, { ...versions(r), stage: 'final', lines: input.lines }, context)
      )
      expect(final.amount).toBe(scenario.amount)
      expect(final.vat).toBe(scenario.vat)
      expect(final.fees).toEqual([])
      const result = await must('S6 refund', () => returns.refund(r.id, input, key(), context))
      expect(result.reconciliationRequired).toBe(false)
      expect(result.result.status).toBe('refunded')
      expect(wireRequests.at(-1)?.idempotent).toBe(true)
      r = await staffDetail(r.id)
      expect(r.refund?.amount).toBe(scenario.amount)
      const customer = await rawData(
        z.object({ id: z.number(), status: z.string(), refund: z.object({ amount: z.string(), vat: z.string() }) }),
        raw(s, `/orders/RF-10517/returns/${r.id}`)
      )
      expect(customer.id).toBe(r.id)
      expect(customer.status).toBe('refunded')
      expect(customer.refund.amount).toBe(scenario.amount)
    }
    const order = await must('O1 detail', () => ordersService.show(c.order_id, undefined, 'SA'))
    expect(order.money.total).toBe('700.00')
    expect(order.returnSummary?.refunded_total).toBe('675.00')
    expect(order.returnSummary?.label).toBe('full')
    const orders = await must('O1 list', () => ordersService.list(emptyOrdersFilters, 1, undefined, 'SA'))
    expect(orders.items.find((item) => item.id === c.order_id)?.returnSummary?.refunded_total).toBe('675.00')
  }, 30000)

  it('enforces exact permissions, assignment, country, no Super Admin bypass and expected-error suppression', async () => {
    const s = await start()
    const c = await readContext(s)
    const created = await createReturn(s, [
      { order_line_id: c.lines[0].order_line_id, quantity: 2, reason_code: 'no_longer_needed' },
    ])
    await login('manager')
    const r = await staffDetail(created.return_id)
    const body = reviewBody(r, [2])
    const notifications = vi.fn()
    observer.subscribe('notify', notifications)
    await login('superAdmin')
    expect(useAuth.getState().verifiedRoles).toContain('Super Admin')
    expect(await outcome(() => returns.review(r.id, body, key(), context))).toMatchObject({
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
    })
    await login('finance')
    expect(await outcome(() => returns.review(r.id, body, key(), context))).toMatchObject({
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
    })
    await login('manager')
    await must('Review', () => returns.review(r.id, body, key(), context))
    expect(await outcome(() => returns.show(r.id, { countryCode: 'AE' }))).toMatchObject({ ok: false, status: 403 })
    await login('unassigned')
    expect(await outcome(() => returns.show(r.id, context))).toMatchObject({
      ok: false,
      status: 403,
      code: 'WAREHOUSE_SCOPE_VIOLATION',
    })
    expect(
      await outcome(() => returns.list({ view: 'expected', warehouse_id: c.original_warehouse_id }, context))
    ).toMatchObject({ ok: false, status: 403, code: 'WAREHOUSE_SCOPE_VIOLATION' })
    await login('warehouse')
    const w = await warehouseDetail(r.id)
    await login('manager')
    const receipt = {
      ...versions(w),
      lines: [
        {
          order_line_id: w.lines[0].order_line_id,
          sellable_quantity: 2,
          damaged_quantity: 0,
          nonmatching_quantity: 0,
          evidence: [],
        },
      ],
      note: null,
    }
    expect(await outcome(() => returns.receive(r.id, receipt, key(), context))).toMatchObject({
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
    })
    await login('warehouse')
    await receiveAll(w)
    await login('manager')
    const received = await staffDetail(r.id)
    const input = await finalInput(received)
    expect(await outcome(() => returns.refund(r.id, input, key(), context))).toMatchObject({
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
    })
    expect(notifications).not.toHaveBeenCalled()
  }, 30000)

  it('preserves real JSON/version/idempotency semantics and never retries financial commands automatically', async () => {
    const s = await start()
    const c = await readContext(s)
    const created = await createReturn(s, [
      { order_line_id: c.lines[0].order_line_id, quantity: 2, reason_code: 'no_longer_needed' },
    ])
    await login('manager')
    const r = await staffDetail(created.return_id)
    const body = reviewBody(r, [2])
    const reviewKey = key()
    expect(
      await outcome(() =>
        returns.review(r.id, { ...body, expected_order_version: body.expected_order_version + 1 }, key(), context)
      )
    ).toMatchObject({ ok: false, code: 'STALE_RESOURCE_VERSION' })
    const first = await must('Review', () => returns.review(r.id, body, reviewKey, context))
    const replay = await must('Review replay', () => returns.review(r.id, body, reviewKey, context))
    expect(replay.result.operation_id).toBe(first.result.operation_id)
    expect(
      await outcome(() => returns.review(r.id, { ...body, instructions: 'Different instructions' }, reviewKey, context))
    ).toMatchObject({ ok: false, code: 'IDEMPOTENCY_CONFLICT' })
    await login('warehouse')
    const w = await warehouseDetail(r.id)
    await receiveAll(w)
    const receivedWarehouse = await warehouseDetail(r.id)
    expect(
      await outcome(() =>
        returns.receive(
          w.id,
          {
            ...versions(receivedWarehouse),
            lines: [
              {
                order_line_id: w.lines[0].order_line_id,
                sellable_quantity: 2,
                damaged_quantity: 0,
                nonmatching_quantity: 0,
                evidence: [],
              },
            ],
            note: null,
          },
          key(),
          context
        )
      )
    ).toMatchObject({ ok: false, code: 'INVALID_TRANSITION' })
    await login('finance')
    const received = await staffDetail(r.id)
    const input = await finalInput(received)
    expect(
      await outcome(() => returns.refund(r.id, { ...input, quote_token: 'invalid-synthetic-token' }, key(), context))
    ).toMatchObject({ ok: false, code: 'INVALID_QUOTE' })
    let refundRequests = 0
    const interceptor = axiosInstance.interceptors.request.use((config) => {
      if (config.url?.endsWith('/refund')) refundRequests++
      return config
    })
    try {
      const refundKey = key()
      const result = await must('Refund', () => returns.refund(r.id, input, refundKey, context))
      expect(refundRequests).toBe(1)
      const replayed = await must('Refund replay', () => returns.refund(r.id, input, refundKey, context))
      expect(replayed.result.operation_id).toBe(result.result.operation_id)
      expect(
        await outcome(() =>
          returns.refund(
            r.id,
            { ...input, transfer_record: { reference: 'CHANGED', transferred_on: '2026-12-01' } },
            refundKey,
            context
          )
        )
      ).toMatchObject({ ok: false, code: 'IDEMPOTENCY_CONFLICT' })
      const settled = await staffDetail(r.id)
      const duplicate = await outcome(() => returns.refund(r.id, { ...input, ...versions(settled) }, key(), context))
      expect(duplicate).toMatchObject({
        ok: false,
        status: 409,
      })
      if (!duplicate.ok) expect(['INVALID_TRANSITION', 'REFUND_RECONCILIATION_REQUIRED']).toContain(duplicate.code)
      expect((await staffDetail(r.id)).attempts.filter((a) => a.status === 'succeeded')).toHaveLength(1)
    } finally {
      axiosInstance.interceptors.request.eject(interceptor)
    }
  }, 30000)

  it.each(['failed', 'unknown', 'processing'])(
    'handles startup-only %s payment outcomes and authoritative reconciliation',
    async (payment) => {
      const s = await start({ RAFAL_RETURN_PAYMENT_OUTCOME: payment })
      let r = await prepareReceived(s)
      const input = await finalInput(r)
      const result = await outcome(() => returns.refund(r.id, input, key(), context))
      r = await staffDetail(r.id)
      expect(r.status).toBe('received')
      expect(r.refund).toBeNull()
      expect(r.attempts).toHaveLength(1)
      if (payment === 'failed') {
        expect(result).toMatchObject({ ok: false, status: 502, code: 'REFUND_FAILED' })
        expect(r.attempts[0].status).toBe('failed')
        expect(r.staff_capabilities.can_execute_refund).toBe(true)
        expect(await outcome(() => returns.refund(r.id, { ...input, ...versions(r) }, key(), context))).toMatchObject({
          ok: false,
          code: 'STALE_QUOTE',
        })
        const fresh = await finalInput(r)
        await must('Explicit retry', () => returns.refund(r.id, fresh, key(), context))
      } else {
        expect(result.ok && result.value.reconciliationRequired).toBe(true)
        expect(r.attempts[0].reconciliation_required).toBe(true)
        expect(r.staff_capabilities.can_execute_refund).toBe(false)
        const fresh = await finalInput(r)
        expect(await outcome(() => returns.refund(r.id, fresh, key(), context))).toMatchObject({
          ok: false,
          code: 'REFUND_RECONCILIATION_REQUIRED',
        })
        await must('S7 reconcile', () => returns.reconcile(r.id, r.attempts[0].id, versions(r), key(), context))
      }
      const settled = await staffDetail(r.id)
      expect(settled.status).toBe('refunded')
      expect(settled.refund?.amount).toBe('162.00')
    },
    30000
  )

  it('uses real multipart and binary evidence, enforces ownership/limits, and decodes JSON download denials', async () => {
    const s = await start()
    const c = await readContext(s)
    const lineId = c.lines[0].order_line_id
    const created = await createReturn(s, [{ order_line_id: lineId, quantity: 2, reason_code: 'no_longer_needed' }])
    await login('manager')
    const r = await staffDetail(created.return_id)
    await must('Review', () => returns.review(r.id, reviewBody(r, [2]), key(), context))
    await login('warehouse')
    const w = await warehouseDetail(r.id)
    const upload = {
      order_line_id: lineId,
      return_id: r.id,
      purpose: 'warehouse_receipt' as const,
      condition: 'damaged' as const,
    }
    const staged = await must('E1 upload', () => returns.uploadEvidence('RF-10517', upload, png(), key(), context))
    const metadata = await must('E2 metadata', () => returns.evidence('RF-10517', staged.id, context))
    expect(metadata.state).toBe('uploaded')
    const content = await must('E3 binary', () => returns.evidenceContent('RF-10517', staged.id, context))
    expect(content.type).toBe('image/png')
    expect(content.size).toBe(9)
    expect(String(wireRequests.at(-1)?.accept)).toContain('image/png')
    await i18n.changeLanguage('ar')
    await must('Arabic metadata', () => returns.evidence('RF-10517', staged.id, context))
    expect(wireRequests.at(-1)).toMatchObject({ language: 'ar', locale: 'ar' })
    await i18n.changeLanguage('en')
    await login('manager')
    expect(await outcome(() => returns.evidence('RF-10517', staged.id, context))).toMatchObject({
      ok: false,
      status: 404,
    })
    const denied = await outcome(() => returns.evidenceContent('RF-10517', staged.id, context))
    expect(denied).toMatchObject({ ok: false, code: 'EVIDENCE_NOT_FOUND' })
    await login('warehouse')
    await must('E4 removal', () => returns.removeEvidence('RF-10517', staged.id, key(), context))
    const removed = await outcome(() => returns.evidence('RF-10517', staged.id, context))
    expect(removed.ok).toBe(false)
    // This simulator retains a deletion tombstone for replay and returns 410.
    if (!removed.ok) expect([404, 410]).toContain(removed.status)
    const photos: Awaited<ReturnType<typeof returns.uploadEvidence>>[] = []
    expect(
      await outcome(() =>
        returns.uploadEvidence(
          'RF-10517',
          upload,
          new File(['not-an-image'], 'synthetic.png', { type: 'image/png' }),
          key(),
          context
        )
      )
    ).toMatchObject({ ok: false, status: 415, code: 'UNSUPPORTED_MEDIA_TYPE' })
    const beforeOversized = wireRequests.length
    expect(
      (
        await outcome(() =>
          returns.uploadEvidence(
            'RF-10517',
            upload,
            new File([new Uint8Array(5000001)], 'synthetic.png', { type: 'image/png' }),
            key(),
            context
          )
        )
      ).ok
    ).toBe(false)
    expect(wireRequests).toHaveLength(beforeOversized)
    for (let i = 0; i < 4; i++)
      photos.push(await must('Bounded upload', () => returns.uploadEvidence('RF-10517', upload, png(), key(), context)))
    expect(await outcome(() => returns.uploadEvidence('RF-10517', upload, png(), key(), context))).toMatchObject({
      ok: false,
      status: 422,
    })
    await must('Damaged receipt', () =>
      returns.receive(
        r.id,
        {
          ...versions(w),
          lines: [
            {
              order_line_id: lineId,
              sellable_quantity: 1,
              damaged_quantity: 1,
              nonmatching_quantity: 0,
              evidence: [{ condition: 'damaged', evidence_ids: [photos[0].id], note: 'Synthetic damage' }],
            },
          ],
          note: null,
        },
        key(),
        context
      )
    )
    expect(await outcome(() => returns.removeEvidence('RF-10517', photos[0].id, key(), context))).toMatchObject({
      ok: false,
      code: 'EVIDENCE_ALREADY_ATTACHED',
    })
    await login('manager')
    expect(
      (await must('Attached evidence read', () => returns.evidence('RF-10517', photos[0].id, context))).state
    ).toBe('attached')
    const note = await must('S9 parcel note', () =>
      returns.addParcelNote(
        c.order_id,
        { return_id: r.id, kind: 'unapproved_parcel', text: 'Synthetic extra item' },
        key(),
        context
      )
    )
    expect((await staffDetail(r.id)).parcel_notes.some((n) => n.id === note.id)).toBe(true)
  }, 30000)

  it.each(['approve', 'reject'] as const)(
    'preserves legacy reads and pending %s, rejects cross-workflow mutations',
    async (action) => {
      const s = await start()
      await login('manager')
      const list = await must('Legacy list', () => legacy.list(undefined, 1, undefined, 'SA'))
      const id = list.items[0].id
      expect(list.invalidRows).toEqual([])
      expect((await must('Legacy detail', () => legacy.show(id, undefined, 'SA'))).status).toBe('pending')
      const negotiated = await must('Negotiated legacy', () => returns.show(id, context))
      expect(negotiated.contract_kind).toBe('legacy_return_v0')
      expect(
        await outcome(() =>
          returns.reconcile(id, 1, { expected_order_version: 1, expected_return_version: 1 }, key(), context)
        )
      ).toMatchObject({ ok: false, code: 'LEGACY_WORKFLOW_UNSUPPORTED' })
      await must(`Legacy ${action}`, () => legacy[action](id, 'Synthetic decision', 'SA'))
      expect((await must('Legacy refetch', () => legacy.show(id, undefined, 'SA'))).status).toBe(
        action === 'approve' ? 'approved' : 'rejected'
      )
      const c = await readContext(s)
      const created = await createReturn(s, [
        { order_line_id: c.lines[0].order_line_id, quantity: 1, reason_code: 'no_longer_needed' },
      ])
      expect(await outcome(() => legacy.approve(created.return_id, '', 'SA'))).toMatchObject({
        ok: false,
        code: 'LEGACY_WORKFLOW_UNSUPPORTED',
      })
    },
    30000
  )

  it('closes an all-excluded receipt through S8 with an authoritative zero quote', async () => {
    const s = await start()
    const r = await prepareReceived(s)
    const lines = r.lines.map((line) => ({
      order_line_id: line.order_line_id,
      exclusions: [
        {
          receipt_condition: 'sellable' as const,
          quantity: line.receipt!.sellable_quantity,
          reason_code: 'used' as const,
          reason_text: null,
        },
      ],
    }))
    const quote = await must('All-excluded quote', () =>
      returns.quote(r.id, { ...versions(r), stage: 'final', lines }, context)
    )
    if (quote.stage !== 'final') throw new Error('Incorrect final quote stage')
    expect(quote.amount).toBe('0.00')
    await must('S8 closure', () =>
      returns.closeWithoutRefund(r.id, { ...versions(r), quote_token: quote.quote_token, lines }, key(), context)
    )
    const closed = await staffDetail(r.id)
    expect(closed.status).toBe('rejected')
    expect(closed.closure_reason).toBe('all_received_excluded')
    expect(closed.refund).toBeNull()
    expect(closed.attempts).toHaveLength(0)
  }, 30000)

  it('protects synthetic COD reveal and keeps raw bank details out of normal DTOs and caches', async () => {
    const s = await start({ RAFAL_RETURN_TENDER: 'cod' })
    let r = await prepareReceived(s, true)
    const input = {
      ...(await finalInput(r)),
      transfer_record: { reference: 'SYNTHETIC-TRANSFER', transferred_on: new Date().toISOString().slice(0, 10) },
    }
    expect(await outcome(() => returns.refund(r.id, input, key(), context))).toMatchObject({
      ok: false,
      code: 'BANK_DETAILS_ACCESS_DENIED',
    })
    expect(r.staff_capabilities.can_view_bank_details).toBe(true)
    const wire = await rawData(
      z.record(z.unknown()),
      raw(s, `/dashboard/return-requests/${r.id}?contract=partial_returns_v1`, { staff: true })
    )
    expect(JSON.stringify(wire).includes('SA5300000000000000000000')).toBe(false)
    for (const field of ['iban', 'account_holder', 'bank_details'])
      expect(Object.prototype.hasOwnProperty.call(wire, field)).toBe(false)
    await must('P1 before protected S10', syncProfile)
    const scope = returnScope('SA')
    expect(isReturnScopeCurrent(scope)).toBe(true)
    queryClient.setQueryData(partialReturnsKeys.detail(scope, r.id), r)
    const orderKey = ordersKeys.detail(r.order_id, 'SA')
    await must('COD order before settlement', () =>
      queryClient.fetchQuery({ queryKey: orderKey, queryFn: () => ordersService.show(r.order_id, undefined, 'SA') })
    )
    expect(canActOnReturn(useAuth.getState(), r, 'view_bank_details')).toBe(true)
    const bank = await must('S10 reveal', () => returns.bankDetails(r.id, context))
    expect(bank.return_id).toBe(r.id)
    expect(bank.iban.startsWith('SA')).toBe(true)
    expect(Date.parse(bank.expires_at) > Date.now()).toBe(true)
    expect(
      JSON.stringify(
        queryClient
          .getQueryCache()
          .getAll()
          .map((q) => q.state.data)
      ).includes(bank.iban)
    ).toBe(false)
    await must('COD record', () => returns.refund(r.id, input, key(), context))
    await invalidateReturnCommand(queryClient, scope, r.id, r.order_id)
    expect(queryClient.getQueryState(partialReturnsKeys.detail(scope, r.id))?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(orderKey)?.isInvalidated).toBe(true)
    r = await queryClient.fetchQuery({
      queryKey: partialReturnsKeys.detail(scope, r.id),
      queryFn: () => staffDetail(r.id),
    })
    expect(r.status).toBe('refunded')
    expect(r.refund?.amount).toBe('162.00')
    const settledOrder = await must('COD authoritative order reconciliation', () =>
      queryClient.fetchQuery({ queryKey: orderKey, queryFn: () => ordersService.show(r.order_id, undefined, 'SA') })
    )
    expect(settledOrder.returnSummary?.refunded_total).toBe('162.00')
    expect(
      JSON.stringify(
        queryClient
          .getQueryCache()
          .getAll()
          .map((q) => q.state.data)
      ).includes(bank.iban)
    ).toBe(false)
    expect(await outcome(() => returns.bankDetails(r.id, context))).toMatchObject({
      ok: false,
      code: 'INVALID_TRANSITION',
    })
  }, 30000)
})
