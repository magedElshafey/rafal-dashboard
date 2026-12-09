import '@/config/i18'
import { useState } from 'react'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import { DashboardCountry } from '@/modules/countries/dashboard-country'
import { countrySchema } from '@/modules/countries/country-contract'
import { partialReturnsService as service } from '../api/partial-returns.service'
import { warehouseReturnSchema, commandResultSchema } from '../schemas/partial-return.schema'
import { receiptDefaults, receiptPayload, type ReceiptUpload } from '../utils/return-receipt-form'
import { ReturnReceiptForm } from '../components/ReturnReceiptForm'
import { ReturnParcelNotes } from '../components/ReturnParcelNotes'
import ExpectedReturnsPage from '../pages/ExpectedReturnsPage'
import NegotiatedReturnDetailPage from '../pages/NegotiatedReturnDetailPage'
import { installDomMocks, renderReturnRequests } from './test-utils'
import fixtures from './partial-returns-contract.fixture.json'
import { PartialReturnRequestError } from '../utils/return-request-errors'
import { canActOnReturn } from '../utils/partial-return-access'

const country = countrySchema.parse({
  code: 'SA',
  name: { en: 'Saudi Arabia', ar: 'السعودية' },
  currency: 'SAR',
  currency_decimals: 2,
  dial_code: '+966',
  status: 'live',
  is_main: true,
  vat_rate: 15,
  languages: ['en', 'ar'],
})
const detail = warehouseReturnSchema.parse({
  ...fixtures.S2[0].data,
  projection: 'warehouse',
  status: 'approved',
  version: 2,
  order_version: 3,
  staff_capabilities: { can_receive: true, can_quote_refund: false },
  lines: [
    { order_line_id: 101, approved_quantity: 3, receipt: null, evidence_ids: [] },
    { order_line_id: 102, approved_quantity: 1, receipt: null, evidence_ids: [] },
  ],
})
const file = () => new File(['synthetic'], 'receipt.png', { type: 'image/png' })
const receipt = () =>
  renderReturnRequests(
    <ReturnReceiptForm detail={structuredClone(detail)} countryCode="SA" disabled={false} onReload={vi.fn()} />
  )
const row = (id = 101) => within(screen.getByRole('region', { name: `Order line #${id}` }))
const fill = (name: string, value: string, id = 101) =>
  fireEvent.change(row(id).getByLabelText(name), { target: { value } })
beforeEach(async () => {
  installDomMocks()
  await i18n.changeLanguage('en')
  useAuth.setState({
    admin: { id: 6, name: 'Synthetic warehouse', email: '', roles: [] },
    isAuthenticated: true,
    token: 'synthetic',
    sessionVersion: 1,
    returnAuthorizationGeneration: 1,
    countryProfile: {
      country_access: { mode: 'specific', country_codes: ['SA'] },
      assigned_countries: [country],
      default_country_code: 'SA',
    },
    effectivePermissions: ['returns.receive'],
    verifiedRoles: [],
    returnAccess: { read_scope: 'assigned_warehouses', warehouse_ids: [1] },
  })
  vi.spyOn(service, 'receive').mockResolvedValue({
    result: { ...commandResultSchema.parse(fixtures.S4[1].data), status: 'received' },
    reconciliationRequired: false,
  })
  vi.spyOn(service, 'uploadEvidence').mockImplementation(async (_order, data, binary) => ({
    id: data.condition === 'damaged' ? 701 : 702,
    order_id: detail.order_id,
    ...data,
    media_type: 'image/png',
    size_bytes: binary.size,
    state: 'uploaded',
    preview_supported: true,
  }))
  vi.spyOn(service, 'removeEvidence').mockImplementation(async (_order, id) => ({ evidence_id: id, deleted: true }))
  vi.spyOn(service, 'list').mockResolvedValue({
    items: [],
    meta: { current_page: 1, per_page: 20, last_page: 1, total: 0 },
    invalidRows: [],
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('requires physical receipt, whole nonnegative counts and approved bounds without rejected lines', () => {
  const draft = receiptDefaults(detail)
  expect(() => receiptPayload(detail, draft, [])).toThrow()
  for (const quantity of [-1, 0.5, 4, NaN]) {
    draft.lines['101'].sellable = quantity
    expect(() => receiptPayload(detail, draft, [])).toThrow()
  }
  draft.lines['101'].sellable = 2
  const payload = receiptPayload(detail, draft, [])
  expect(payload.lines[0].sellable_quantity).toBe(2)
  expect(payload.lines).toHaveLength(2)
  expect(payload).toMatchObject({ expected_order_version: 3, expected_return_version: 2, note: null })
})
it('binds damaged/nonmatching notes and IDs and rejects unresolved or misplaced uploads', () => {
  const draft = receiptDefaults(detail)
  draft.lines['101'].damaged = 1
  draft.lines['101'].nonmatching = 1
  const uploads: ReceiptUpload[] = [
    { key: 'a', id: 701, file: file(), lineId: 101, condition: 'damaged', status: 'uploaded' },
    { key: 'b', id: 702, file: file(), lineId: 101, condition: 'nonmatching', status: 'uploaded' },
  ]
  expect(() => receiptPayload(detail, draft, uploads)).toThrow()
  draft.lines['101'].damagedNote = 'Cracked'
  draft.lines['101'].nonmatchingNote = 'Different item'
  expect(receiptPayload(detail, draft, uploads).lines[0].evidence).toEqual([
    { condition: 'damaged', note: 'Cracked', evidence_ids: [701] },
    { condition: 'nonmatching', note: 'Different item', evidence_ids: [702] },
  ])
  expect(() => receiptPayload(detail, draft, [{ ...uploads[0], status: 'pending' }, uploads[1]])).toThrow()
  expect(() => receiptPayload(detail, draft, [{ ...uploads[0], lineId: 102 }, uploads[1]])).toThrow()
})
it('blocks zero receipt and quantities whose combined sum exceeds approval', async () => {
  receipt()
  expect(screen.getByRole('button', { name: 'Review receipt' })).toBeDisabled()
  fill('Sellable', '2')
  fill('Damaged', '2')
  await userEvent.click(screen.getByRole('button', { name: 'Review receipt' }))
  expect(
    await screen.findByText('Enter nonnegative whole numbers. Total received cannot exceed approved units.')
  ).toBeVisible()
  expect(service.receive).not.toHaveBeenCalled()
})
it('confirms shortages with one command identity and reconciles return, expected-list and order caches', async () => {
  const { client } = receipt(),
    invalidate = vi.spyOn(client, 'invalidateQueries')
  fill('Sellable', '2')
  expect(row().getByText('Missing: 1')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Review receipt' }))
  const confirm = await screen.findByRole('button', { name: 'Confirm receipt' })
  fireEvent.click(confirm)
  fireEvent.click(confirm)
  await waitFor(() => expect(service.receive).toHaveBeenCalledTimes(1))
  expect(vi.mocked(service.receive).mock.calls[0][1].lines[0]).toMatchObject({
    sellable_quantity: 2,
    damaged_quantity: 0,
    nonmatching_quantity: 0,
    evidence: [],
  })
  expect(vi.mocked(service.receive).mock.calls[0][2]).toMatch(/^[a-f0-9-]{36}$/)
  expect(invalidate.mock.calls.some(([v]) => JSON.stringify(v?.queryKey)?.includes('list'))).toBe(true)
  expect(await screen.findByText('Receipt recorded. The authoritative detail has been refreshed.')).toBeVisible()
})
it('requires condition evidence and notes, retries the same upload then removes it through E4', async () => {
  vi.mocked(service.uploadEvidence).mockRejectedValueOnce(new Error('network'))
  receipt()
  fill('Damaged', '1')
  await userEvent.click(screen.getByRole('button', { name: 'Review receipt' }))
  expect(await screen.findByText('Add a photo and a note for each damaged or nonmatching condition.')).toBeVisible()
  fill('Damaged notes', 'Cracked item')
  fireEvent.change(row().getByLabelText('Damaged photos'), { target: { files: [file()] } })
  await screen.findByText('Upload failed')
  expect(screen.getByRole('button', { name: 'Review receipt' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: i18n.t('returnRequests.retry') }))
  await screen.findByText('Uploaded')
  const calls = vi.mocked(service.uploadEvidence).mock.calls
  expect(calls[0][3]).toBe(calls[1][3])
  expect(calls[1][1]).toMatchObject({
    return_id: detail.id,
    order_line_id: 101,
    condition: 'damaged',
    purpose: 'warehouse_receipt',
  })
  await userEvent.click(screen.getByRole('button', { name: 'Remove staged photo' }))
  await waitFor(() => expect(screen.queryByText('Uploaded')).not.toBeInTheDocument())
  expect(service.removeEvidence).toHaveBeenCalledTimes(1)
})
it('rejects unsupported files, oversize files and a fifth photo before HTTP', async () => {
  receipt()
  fill('Damaged', '1')
  const input = row().getByLabelText('Damaged photos')
  for (const files of [
    [new File(['svg'], 'x.svg', { type: 'image/svg+xml' })],
    Array.from({ length: 5 }, file),
    [new File([new Uint8Array(5000001)], 'big.png', { type: 'image/png' })],
  ])
    fireEvent.change(input, { target: { files } })
  expect(service.uploadEvidence).not.toHaveBeenCalled()
  expect(screen.getByRole('alert')).toHaveTextContent('Upload or removal failed')
})
it.each(['cancelled', 'received', 'approved'] as const)(
  'handles authoritative %s conflicts without retrying',
  async (status) => {
    vi.mocked(service.receive).mockRejectedValue(
      new PartialReturnRequestError(
        {
          success: false,
          message: 'Conflict',
          data: null,
          code: 'STALE_RESOURCE_VERSION',
          errors: {},
          field_errors: [],
          current: { order_version: 4, return_version: 3, return_id: detail.id, status },
          attempt_id: null,
        },
        409
      )
    )
    receipt()
    fill('Sellable', '1')
    await userEvent.click(screen.getByRole('button', { name: 'Review receipt' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm receipt' }))
    await waitFor(() => expect(screen.getByRole('alert')).toBeVisible())
    expect(service.receive).toHaveBeenCalledTimes(1)
    expect(row().getByLabelText('Sellable')).toHaveValue(1)
  }
)
it('locks an ambiguous receipt until authoritative reload', async () => {
  vi.mocked(service.receive).mockRejectedValue(new Error('connection lost'))
  receipt()
  fill('Sellable', '1')
  await userEvent.click(screen.getByRole('button', { name: 'Review receipt' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Confirm receipt' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Review receipt' })).toBeDisabled())
  expect(service.receive).toHaveBeenCalledTimes(1)
})
it.each([{ permissions: [] }, { permissions: ['returns.manage'] }, { permissions: ['orders.refund'] }])(
  'denies receipt without exact receive permission: %j',
  ({ permissions }) => {
    useAuth.setState({ effectivePermissions: permissions, verifiedRoles: ['Super Admin'] })
    expect(canActOnReturn(useAuth.getState(), detail, 'receive')).toBe(false)
    receipt()
    expect(screen.getByRole('button', { name: 'Review receipt' })).toBeDisabled()
  }
)
it('denies unassigned/wrong warehouse and revoked server capability', () => {
  useAuth.setState({ returnAccess: { read_scope: 'assigned_warehouses', warehouse_ids: [2] } })
  expect(canActOnReturn(useAuth.getState(), detail, 'receive')).toBe(false)
  useAuth.setState({ returnAccess: { read_scope: 'assigned_warehouses', warehouse_ids: [1] } })
  expect(
    canActOnReturn(
      useAuth.getState(),
      { ...detail, staff_capabilities: { ...detail.staff_capabilities, can_receive: false } },
      'receive'
    )
  ).toBe(false)
})
it('loads expected projection only under assigned warehouse and applies server search', async () => {
  renderReturnRequests(
    <DashboardCountry.Provider value={country}>
      <ExpectedReturnsPage />
    </DashboardCountry.Provider>,
    '/dashboard/warehouses/1/expected-returns?country=sa&q=RF-10517'
  )
  await waitFor(() => expect(service.list).toHaveBeenCalled())
  expect(vi.mocked(service.list).mock.calls[0][0]).toMatchObject({
    view: 'expected',
    warehouse_id: 1,
    q: 'RF-10517',
    page: 1,
  })
  expect(screen.getByRole('heading', { name: 'Expected Returns' })).toBeVisible()
})
it('does not request an expected list for a URL-selected unassigned warehouse', () => {
  renderReturnRequests(
    <DashboardCountry.Provider value={country}>
      <ExpectedReturnsPage />
    </DashboardCountry.Provider>,
    '/dashboard/warehouses/2/expected-returns'
  )
  expect(service.list).not.toHaveBeenCalled()
  expect(screen.getByRole('alert')).toBeVisible()
})

it('keeps expected search drafts unapplied, resets page on Apply and renders warehouse-only columns', async () => {
  vi.mocked(service.list).mockImplementation(async (filters) => ({
    items: [
      {
        contract_kind: 'partial_returns_v1',
        projection: 'warehouse',
        id: detail.id,
        reference: detail.reference,
        order_id: detail.order_id,
        order_number: detail.order_number,
        country_code: detail.country_code,
        status: 'approved',
        version: 2,
        original_warehouse_id: 1,
        approved_quantity: 4,
        approved_at: '2026-12-09T09:00:00Z',
      },
    ],
    meta: { current_page: filters.page ?? 1, per_page: 20, last_page: 2, total: 21 },
    invalidRows: [],
  }))
  renderReturnRequests(
    <DashboardCountry.Provider value={country}>
      <ExpectedReturnsPage />
    </DashboardCountry.Provider>,
    '/dashboard/warehouses/1/expected-returns?country=sa&page=2'
  )
  await screen.findByRole('columnheader', { name: 'Approved units' })
  expect(screen.queryByRole('columnheader', { name: 'Customer' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: i18n.t('button.filter') }))
  fireEvent.change(screen.getByLabelText('Return reference, order reference or customer mobile'), {
    target: { value: 'RF-10517' },
  })
  expect(vi.mocked(service.list).mock.calls.at(-1)?.[0]).toMatchObject({ page: 2 })
  expect(vi.mocked(service.list).mock.calls.at(-1)?.[0].q).toBeUndefined()
  await userEvent.click(screen.getByRole('button', { name: i18n.t('button.apply') }))
  await waitFor(() =>
    expect(vi.mocked(service.list).mock.calls.at(-1)?.[0]).toMatchObject({
      page: 1,
      q: 'RF-10517',
      view: 'expected',
      warehouse_id: 1,
    })
  )
})
it('renders restricted warehouse detail and discards drafts on session change', async () => {
  vi.spyOn(service, 'show').mockResolvedValue(detail)
  renderReturnRequests(
    <DashboardCountry.Provider value={country}>
      <NegotiatedReturnDetailPage />
    </DashboardCountry.Provider>,
    '/dashboard/return-requests/201'
  )
  await screen.findByRole('button', { name: 'Review receipt' })
  fill('Sellable', '1')
  expect(screen.queryByText('Synthetic buyer')).not.toBeInTheDocument()
  expect(screen.queryByText(/SAR/)).not.toBeInTheDocument()
  act(() => useAuth.setState({ isAuthenticated: false, sessionVersion: 2 }))
  expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument()
})
it('records late parcel notes without S5 or stock commands', async () => {
  const note = vi.spyOn(service, 'addParcelNote').mockResolvedValue({
    id: 1,
    order_id: detail.order_id,
    return_id: detail.id,
    kind: 'late_parcel',
    text: 'Late parcel',
    created_at: '2026-12-09T09:00:00Z',
  })
  renderReturnRequests(
    <ReturnParcelNotes detail={{ ...detail, status: 'cancelled' }} countryCode="SA" disabled={false} />
  )
  fireEvent.change(screen.getByLabelText('Parcel note'), { target: { value: 'Late parcel' } })
  await userEvent.click(screen.getByRole('button', { name: 'Record parcel note' }))
  await waitFor(() => expect(note).toHaveBeenCalledTimes(1))
  expect(note.mock.calls[0][1]).toEqual({ return_id: detail.id, kind: 'late_parcel', text: 'Late parcel' })
  expect(service.receive).not.toHaveBeenCalled()
})

it('invalidates prepared confirmation when warehouse authorization is revoked', async () => {
  receipt()
  fill('Sellable', '1')
  await userEvent.click(screen.getByRole('button', { name: 'Review receipt' }))
  await screen.findByRole('button', { name: 'Confirm receipt' })
  act(() =>
    useAuth.setState({
      returnAccess: { read_scope: 'assigned_warehouses', warehouse_ids: [] },
      returnAuthorizationGeneration: 2,
    })
  )
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.getByRole('button', { name: 'Review receipt' })).toBeDisabled()
  expect(service.receive).not.toHaveBeenCalled()
})
it('keeps confirmation disabled during pending uploads and ignores completion after logout', async () => {
  let finish!: (v: Awaited<ReturnType<typeof service.uploadEvidence>>) => void
  vi.mocked(service.uploadEvidence).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve
    })
  )
  receipt()
  fill('Damaged', '1')
  fill('Damaged notes', 'Cracked')
  fireEvent.change(row().getByLabelText('Damaged photos'), { target: { files: [file()] } })
  expect(screen.getByRole('button', { name: 'Review receipt' })).toBeDisabled()
  act(() => useAuth.setState({ isAuthenticated: false, sessionVersion: 2 }))
  await act(async () =>
    finish({
      id: 701,
      order_id: detail.order_id,
      order_line_id: 101,
      return_id: detail.id,
      purpose: 'warehouse_receipt',
      condition: 'damaged',
      media_type: 'image/png',
      size_bytes: 9,
      state: 'uploaded',
      preview_supported: true,
    })
  )
  expect(screen.queryByText('Uploaded')).not.toBeInTheDocument()
  expect(service.receive).not.toHaveBeenCalled()
})
it('uses the same append-only note identity after an unknown outcome', async () => {
  const note = vi.spyOn(service, 'addParcelNote').mockRejectedValueOnce(new Error('lost response')).mockResolvedValue({
    id: 1,
    order_id: detail.order_id,
    return_id: detail.id,
    kind: 'unapproved_parcel',
    text: 'Extra unit',
    created_at: '2026-12-09T09:00:00Z',
  })
  renderReturnRequests(<ReturnParcelNotes detail={detail} countryCode="SA" disabled={false} />)
  fireEvent.change(screen.getByLabelText('Parcel note'), { target: { value: 'Extra unit' } })
  await userEvent.click(screen.getByRole('button', { name: 'Record parcel note' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Retry the same note' }))
  await waitFor(() => expect(note).toHaveBeenCalledTimes(2))
  expect(note.mock.calls[0][2]).toBe(note.mock.calls[1][2])
  expect(note.mock.calls[0][1]).toEqual(note.mock.calls[1][1])
})

it('blocks receipt after a failed staged deletion until the same deletion is retried', async () => {
  vi.mocked(service.removeEvidence).mockRejectedValueOnce(new Error('lost deletion response'))
  receipt()
  fill('Damaged', '1')
  fill('Damaged notes', 'Cracked')
  fireEvent.change(row().getByLabelText('Damaged photos'), { target: { files: [file()] } })
  await screen.findByText('Uploaded')
  await userEvent.click(screen.getByRole('button', { name: 'Remove staged photo' }))
  await screen.findByText('Removal failed; retry removal before confirming')
  expect(screen.getByRole('button', { name: 'Review receipt' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: 'Remove staged photo' }))
  await waitFor(() => expect(service.removeEvidence).toHaveBeenCalledTimes(2))
  expect(vi.mocked(service.removeEvidence).mock.calls[0][2]).toBe(vi.mocked(service.removeEvidence).mock.calls[1][2])
})
it('closes protected evidence and revokes its object URL when country changes', async () => {
  vi.spyOn(service, 'show').mockResolvedValue({
    ...detail,
    lines: detail.lines.map((l) => ({ ...l, evidence_ids: l.order_line_id === 101 ? [701] : [] })),
  })
  vi.spyOn(service, 'evidence').mockResolvedValue({
    id: 701,
    order_id: detail.order_id,
    order_line_id: 101,
    return_id: detail.id,
    purpose: 'customer_request',
    condition: null,
    media_type: 'image/heic',
    size_bytes: 9,
    state: 'attached',
    preview_supported: false,
  })
  vi.spyOn(service, 'evidenceContent').mockResolvedValue(new Blob(['fixture'], { type: 'image/heic' }))
  const revoke = vi.fn()
  URL.createObjectURL = vi.fn(() => 'blob:private-fixture')
  URL.revokeObjectURL = revoke
  let change!: () => void
  function Harness() {
    const [active, setActive] = useState(country)
    change = () => setActive({ ...country, code: 'AE' })
    return (
      <DashboardCountry.Provider value={active}>
        <NegotiatedReturnDetailPage />
      </DashboardCountry.Provider>
    )
  }
  renderReturnRequests(<Harness />, '/dashboard/return-requests/201')
  await userEvent.click(await screen.findByRole('button', { name: /Evidence #701/ }))
  await screen.findByRole('link', { name: /Download/ })
  act(() => change())
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(revoke).toHaveBeenCalledWith('blob:private-fixture')
})
