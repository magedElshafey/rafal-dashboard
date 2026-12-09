import '@/config/i18'
import { useState } from 'react'
import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import { DashboardCountry } from '@/modules/countries/dashboard-country'
import { countrySchema } from '@/modules/countries/country-contract'
import { partialReturnsService as service } from '../api/partial-returns.service'
import { staffReturnSchema, quoteSchema, commandResultSchema } from '../schemas/partial-return.schema'
import { refundDefaults, refundQuoteInput, allReceivedExcluded } from '../utils/return-refund-form'
import { currentTransferDate } from '../utils/return-refund-form'
import { OrderReturnsSection } from '@/modules/orders/components/OrderReturnsSection'
import { RefundQuoteSummary } from '../components/RefundQuoteSummary'
import type { OrderDetail } from '@/modules/orders/types/order.types'
import { ReturnRefundWorkspace } from '../components/ReturnRefundWorkspace'
import { ProtectedBankReveal } from '../components/ProtectedBankReveal'
import { canActOnReturn } from '../utils/partial-return-access'
import { installDomMocks, renderReturnRequests } from './test-utils'
import fixtures from './partial-returns-contract.fixture.json'
import type { QuoteInput, StaffReturn, ReturnQuote } from '../types/partial-return.types'
import { PartialReturnRequestError } from '../utils/return-request-errors'
import NegotiatedReturnDetailPage from '../pages/NegotiatedReturnDetailPage'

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
const detail = staffReturnSchema.parse({
  ...fixtures.S2[0].data,
  status: 'received',
  version: 3,
  order_version: 4,
  staff_capabilities: {
    ...fixtures.S2[0].data.staff_capabilities,
    can_quote_refund: true,
    can_execute_refund: true,
    can_close_without_refund: true,
  },
  lines: fixtures.S2[0].data.lines.map((line) => ({
    ...line,
    approved_quantity: 2,
    receipt: { sellable_quantity: 2, damaged_quantity: 0, nonmatching_quantity: 0, missing_quantity: 0 },
  })),
})
const cod = (): StaffReturn => ({
  ...structuredClone(detail),
  method: { kind: 'bank_transfer', provider_label: 'Synthetic bank', masked_destination: '•••• 0000' },
  staff_capabilities: { ...detail.staff_capabilities, can_view_bank_details: true },
})
const result = { ...commandResultSchema.parse(fixtures.S4[1].data), status: 'refunded' as const }
const finalQuote = (input: QuoteInput): ReturnQuote => ({
  ...quoteSchema.parse(fixtures.S3[1].data),
  stage: 'final',
  return_version: input.expected_return_version,
  order_version: input.expected_order_version,
  quote_token: 'synthetic-final-token',
  selection: { lines: input.stage === 'final' ? input.lines : [] },
  amount: '162.00',
  cap_passed: true,
  lines: [{ order_line_id: 101, quantity: 2, amount: '162.00', vat: '21.13' }],
})
const failure = (code: string, status = 'received') =>
  new PartialReturnRequestError({
    success: false,
    message: 'Synthetic safe failure',
    data: null,
    code,
    errors: {},
    field_errors: [],
    current: { order_version: 5, return_version: 4, return_id: detail.id, status },
    attempt_id: null,
  })
const renderForm = (value = detail) =>
  renderReturnRequests(
    <ReturnRefundWorkspace
      detail={value}
      countryCode="SA"
      disabled={false}
      onReload={vi.fn()}
      onRefresh={vi.fn().mockResolvedValue(undefined)}
    />
  )
const prepare = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Review refund' }))
  return screen.findByRole('dialog')
}
const confirm = async () => {
  await prepare()
  const button = screen.getByRole('button', { name: 'Confirm refund' })
  fireEvent.click(button)
  return button
}
beforeEach(async () => {
  installDomMocks()
  await i18n.changeLanguage('en')
  useAuth.setState({
    admin: { id: 7, name: 'Synthetic finance', email: '', roles: [] },
    isAuthenticated: true,
    token: 'synthetic',
    sessionVersion: 1,
    returnAuthorizationGeneration: 1,
    countryProfile: {
      country_access: { mode: 'specific', country_codes: ['SA'] },
      assigned_countries: [country],
      default_country_code: 'SA',
    },
    effectivePermissions: ['orders.refund'],
    verifiedRoles: [],
    returnAccess: { read_scope: 'country', warehouse_ids: [] },
  })
  vi.spyOn(service, 'quote').mockImplementation(async (_id, input) => finalQuote(input))
  vi.spyOn(service, 'refund').mockResolvedValue({ result, reconciliationRequired: false })
  vi.spyOn(service, 'closeWithoutRefund').mockResolvedValue({
    result: { ...result, status: 'rejected' },
    reconciliationRequired: false,
  })
  vi.spyOn(service, 'reconcile').mockResolvedValue({ result, reconciliationRequired: false })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('keeps mandatory nonmatching exclusions and validates each physical condition, reason and duplicate bucket', () => {
  const value = structuredClone(detail)
  value.lines[0].receipt = { sellable_quantity: 1, damaged_quantity: 1, nonmatching_quantity: 1, missing_quantity: 1 }
  const draft = refundDefaults(value)
  expect(draft.lines['101'].buckets).toEqual([
    { receipt_condition: 'nonmatching', quantity: 1, reason_code: 'nonmatching', reason_text: null },
  ])
  expect(refundQuoteInput(value, draft).stage).toBe('final')
  for (const quantity of [0, -1, 1.5, 2]) {
    draft.lines['101'].buckets.push({ receipt_condition: 'sellable', quantity, reason_code: 'used', reason_text: null })
    expect(() => refundQuoteInput(value, draft)).toThrow()
    draft.lines['101'].buckets.pop()
  }
  draft.lines['101'].buckets = []
  expect(() => refundQuoteInput(value, draft)).toThrow()
})
it('requires other reason text and excludes missing/rejected units from final selection', () => {
  const draft = refundDefaults(detail)
  draft.lines['101'].buckets = [{ receipt_condition: 'sellable', quantity: 1, reason_code: 'other', reason_text: null }]
  expect(() => refundQuoteInput(detail, draft)).toThrow()
  draft.lines['101'].buckets[0].reason_text = 'Used beyond return policy'
  expect(refundQuoteInput(detail, draft).lines).toHaveLength(1)
  draft.lines['101'].buckets.push({ ...draft.lines['101'].buckets[0] })
  expect(() => refundQuoteInput(detail, draft)).toThrow()
})
it('loads a live authoritative final quote without a mutation', async () => {
  renderForm()
  expect(await screen.findByRole('region', { name: 'Final refund quote' })).toHaveTextContent('162.00')
  expect(service.refund).not.toHaveBeenCalled()
})
it('confirms one original-payment command with null transfer and scoped reconciliation', async () => {
  const { client } = renderForm(),
    invalidate = vi.spyOn(client, 'invalidateQueries')
  const button = await confirm()
  fireEvent.click(button)
  await waitFor(() => expect(service.refund).toHaveBeenCalledTimes(1))
  expect(vi.mocked(service.refund).mock.calls[0][1]).toMatchObject({
    expected_order_version: 4,
    expected_return_version: 3,
    quote_token: 'synthetic-final-token',
    transfer_record: null,
    lines: [{ order_line_id: 101, exclusions: [] }],
  })
  expect(invalidate).toHaveBeenCalled()
  expect(await screen.findByText('Refund settled')).toBeVisible()
})
it('invalidates confirmation on selection edits and rejects stale quote responses', async () => {
  const resolvers: ((quote: ReturnQuote) => void)[] = []
  vi.mocked(service.quote).mockImplementation(() => new Promise((resolve) => resolvers.push(resolve)))
  renderForm()
  await waitFor(() => expect(resolvers).toHaveLength(1))
  await userEvent.click(screen.getByRole('button', { name: 'Add exclusion' }))
  await waitFor(() => expect(resolvers).toHaveLength(2))
  const newer = vi.mocked(service.quote).mock.calls[1][1],
    older = vi.mocked(service.quote).mock.calls[0][1]
  await act(async () => resolvers[1]({ ...finalQuote(newer), amount: '81.00' }))
  await act(async () => resolvers[0](finalQuote(older)))
  expect(screen.getByRole('region', { name: 'Final refund quote' })).toHaveTextContent('81.00')
})
it.each([{ permission: 'returns.manage' }, { permission: 'returns.receive' }, { permission: '' }])(
  'does not grant financial execution for $permission or Super Admin',
  async ({ permission }) => {
    useAuth.setState({
      effectivePermissions: permission ? [permission] : [],
      verifiedRoles: ['Super Admin'],
      returnAccess: {
        read_scope: permission === 'returns.receive' ? 'assigned_warehouses' : 'country',
        warehouse_ids: [1],
      },
    })
    renderForm()
    expect(screen.queryByRole('button', { name: 'Review refund' })).not.toBeInTheDocument()
    expect(canActOnReturn(useAuth.getState(), detail, 'execute_refund')).toBe(false)
  }
)
it('requires current Received status and server capability', () => {
  expect(canActOnReturn(useAuth.getState(), { ...detail, status: 'approved' }, 'execute_refund')).toBe(false)
  expect(
    canActOnReturn(
      useAuth.getState(),
      { ...detail, staff_capabilities: { ...detail.staff_capabilities, can_execute_refund: false } },
      'execute_refund'
    )
  ).toBe(false)
})
it('blocks authoritative cap failure without clamping or creating an attempt', async () => {
  vi.mocked(service.quote).mockImplementation(async (_id, input) => ({ ...finalQuote(input), cap_passed: false }))
  renderForm()
  await userEvent.click(screen.getByRole('button', { name: 'Review refund' }))
  await waitFor(() => expect(screen.getAllByText(/FINANCIAL_CAP_EXCEEDED/).length).toBeGreaterThan(0))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(service.refund).not.toHaveBeenCalled()
})
it('keeps zero-value eligible units Received and never chooses all-excluded closure', async () => {
  vi.mocked(service.quote).mockImplementation(async (_id, input) => ({ ...finalQuote(input), amount: '0.00' }))
  renderForm()
  await userEvent.click(screen.getByRole('button', { name: 'Review refund' }))
  await screen.findAllByText(/ZERO_VALUE_SETTLEMENT_REQUIRES_REVIEW/)
  expect(service.refund).not.toHaveBeenCalled()
  expect(service.closeWithoutRefund).not.toHaveBeenCalled()
})
it('uses S8 only when all received units are excluded and the authoritative quote is zero', async () => {
  vi.mocked(service.quote).mockImplementation(async (_id, input) => ({
    ...finalQuote(input),
    amount: '0.00',
    lines: [{ order_line_id: 101, quantity: 0, amount: '0.00', vat: '0.00' }],
  }))
  renderForm()
  await userEvent.click(screen.getByRole('button', { name: 'Add exclusion' }))
  fireEvent.change(screen.getByLabelText('Excluded units'), { target: { value: '2' } })
  await prepare()
  await userEvent.click(screen.getByRole('button', { name: 'Close without refund' }))
  await waitFor(() => expect(service.closeWithoutRefund).toHaveBeenCalledTimes(1))
  expect(service.refund).not.toHaveBeenCalled()
  const input = vi.mocked(service.closeWithoutRefund).mock.calls[0][1]
  expect(allReceivedExcluded(detail, input.lines)).toBe(true)
})
it.each(['REFUND_FAILED', 'STALE_QUOTE', 'INVALID_QUOTE', 'FINANCIAL_CAP_EXCEEDED'])(
  'handles %s without an automatic retry',
  async (code) => {
    vi.mocked(service.refund).mockRejectedValue(failure(code))
    renderForm()
    await confirm()
    await screen.findByText(i18n.t(`returnRequests.refund.errors.${code}`))
    expect(service.refund).toHaveBeenCalledTimes(1)
  }
)
it('replays exactly the frozen original command after an ambiguous network response', async () => {
  vi.mocked(service.refund).mockRejectedValueOnce(new Error('lost response'))
  renderForm()
  await confirm()
  await userEvent.click(await screen.findByRole('button', { name: 'Replay unchanged command' }))
  await waitFor(() => expect(service.refund).toHaveBeenCalledTimes(2))
  const calls = vi.mocked(service.refund).mock.calls
  expect(calls[0][1]).toEqual(calls[1][1])
  expect(calls[0][2]).toBe(calls[1][2])
})
it('uses the refreshed unresolved attempt after a lost response instead of replaying S6', async () => {
  vi.mocked(service.refund).mockRejectedValueOnce(new Error('lost response'))
  let refresh!: () => void
  function Harness() {
    const [value, setValue] = useState(detail)
    refresh = () =>
      setValue({
        ...detail,
        version: 4,
        order_version: 5,
        staff_capabilities: { ...detail.staff_capabilities, can_execute_refund: false, can_reconcile: true },
        attempts: [
          {
            id: 31,
            status: 'unknown',
            created_at: '2026-12-09T09:00:00Z',
            completed_at: null,
            amount: '162.00',
            vat: '21.13',
            safe_code: 'REFUND_OUTCOME_UNKNOWN',
            reconciliation_required: true,
            transfer_record: null,
          },
        ],
      })
    return (
      <ReturnRefundWorkspace detail={value} countryCode="SA" disabled={false} onReload={vi.fn()} onRefresh={vi.fn()} />
    )
  }
  renderReturnRequests(<Harness />)
  await confirm()
  await screen.findByRole('button', { name: 'Replay unchanged command' })
  act(() => refresh())
  expect(screen.queryByRole('button', { name: 'Replay unchanged command' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Reconcile existing attempt' }))
  await waitFor(() => expect(service.reconcile).toHaveBeenCalledTimes(1))
  expect(vi.mocked(service.reconcile).mock.calls[0][2]).toEqual({
    expected_order_version: 5,
    expected_return_version: 4,
  })
  expect(service.refund).toHaveBeenCalledTimes(1)
})
it('cannot replay a frozen command after finance permission is revoked', async () => {
  vi.mocked(service.refund).mockRejectedValueOnce(new Error('lost response'))
  renderForm()
  await confirm()
  const replay = await screen.findByRole('button', { name: 'Replay unchanged command' })
  act(() => useAuth.setState({ effectivePermissions: [], returnAuthorizationGeneration: 2 }))
  fireEvent.click(replay)
  expect(service.refund).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('button', { name: 'Review refund' })).not.toBeInTheDocument()
})
it.each(['unknown', 'processing'] as const)(
  'shows %s attempts as unsettled and sends only trusted S7 versions',
  async (status) => {
    const value: StaffReturn = {
      ...detail,
      attempts: [
        {
          id: 31,
          status,
          created_at: '2026-12-09T09:00:00Z',
          completed_at: null,
          amount: '162.00',
          vat: '21.13',
          safe_code: 'REFUND_OUTCOME_UNKNOWN',
          reconciliation_required: true,
          transfer_record: null,
        },
      ],
      staff_capabilities: { ...detail.staff_capabilities, can_execute_refund: false, can_reconcile: true },
    }
    renderForm(value)
    expect(screen.queryByRole('button', { name: 'Review refund' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Reconcile existing attempt' }))
    await waitFor(() => expect(service.reconcile).toHaveBeenCalledTimes(1))
    expect(vi.mocked(service.reconcile).mock.calls[0][2]).toEqual({
      expected_order_version: 4,
      expected_return_version: 3,
    })
    expect(service.refund).not.toHaveBeenCalled()
  }
)
it('does not present HTTP 202 as a successful settlement', async () => {
  vi.mocked(service.refund).mockResolvedValue({
    result: { ...result, status: 'received', attempt_id: 31 },
    reconciliationRequired: true,
  })
  renderForm()
  await confirm()
  await screen.findByText('The payment outcome is unresolved. No additional refund can be started.')
  expect(screen.queryByText('Refund settled')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Review refund' })).toBeDisabled()
})
it('reveals banking imperatively, clears on dismissal and never populates Query/Mutation caches', async () => {
  vi.spyOn(service, 'bankDetails').mockResolvedValue({
    return_id: detail.id,
    account_holder: 'SYNTHETIC PRIVATE HOLDER',
    iban: 'SYNTHETIC-PRIVATE-DESTINATION',
    expires_at: new Date(Date.now() + 60000).toISOString(),
  })
  const authorized = vi.fn(),
    { client } = renderReturnRequests(
      <ProtectedBankReveal detail={cod()} countryCode="SA" disabled={false} onAuthorized={authorized} />
    )
  await userEvent.click(screen.getByRole('button', { name: 'Reveal protected bank details' }))
  await screen.findByText('SYNTHETIC-PRIVATE-DESTINATION')
  expect(JSON.stringify(client.getQueryCache().getAll())).not.toContain('SYNTHETIC-PRIVATE')
  expect(client.getMutationCache().getAll()).toHaveLength(0)
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByText('SYNTHETIC-PRIVATE-DESTINATION')).not.toBeInTheDocument()
  expect(authorized).toHaveBeenCalledWith(expect.any(Number))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Reveal protected bank details' })).toHaveFocus())
})
it('denies S10 without exact finance capability', () => {
  const reveal = vi.spyOn(service, 'bankDetails')
  const value = cod()
  value.staff_capabilities.can_view_bank_details = false
  renderReturnRequests(<ProtectedBankReveal detail={value} countryCode="SA" disabled={false} onAuthorized={vi.fn()} />)
  expect(screen.getByRole('button', { name: 'Reveal protected bank details' })).toBeDisabled()
  expect(reveal).not.toHaveBeenCalled()
})
it('expires protected values using the server deadline', async () => {
  vi.useFakeTimers()
  vi.spyOn(service, 'bankDetails').mockResolvedValue({
    return_id: detail.id,
    account_holder: 'SYNTHETIC PRIVATE HOLDER',
    iban: 'SYNTHETIC-PRIVATE-DESTINATION',
    expires_at: new Date(Date.now() + 1000).toISOString(),
  })
  renderReturnRequests(<ProtectedBankReveal detail={cod()} countryCode="SA" disabled={false} onAuthorized={vi.fn()} />)
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Reveal protected bank details' })))
  expect(screen.getByText('SYNTHETIC-PRIVATE-DESTINATION')).toBeVisible()
  await act(async () => vi.advanceTimersByTime(1001))
  expect(screen.queryByText('SYNTHETIC-PRIVATE-DESTINATION')).not.toBeInTheDocument()
})
it('discards a late reveal after session revocation', async () => {
  let finish!: (v: Awaited<ReturnType<typeof service.bankDetails>>) => void
  vi.spyOn(service, 'bankDetails').mockReturnValue(
    new Promise((resolve) => {
      finish = resolve
    })
  )
  renderReturnRequests(<ProtectedBankReveal detail={cod()} countryCode="SA" disabled={false} onAuthorized={vi.fn()} />)
  await userEvent.click(screen.getByRole('button', { name: 'Reveal protected bank details' }))
  act(() => useAuth.setState({ isAuthenticated: false, sessionVersion: 2 }))
  await act(async () =>
    finish({
      return_id: detail.id,
      account_holder: 'SYNTHETIC PRIVATE HOLDER',
      iban: 'SYNTHETIC-PRIVATE-DESTINATION',
      expires_at: new Date(Date.now() + 60000).toISOString(),
    })
  )
  expect(screen.queryByText('SYNTHETIC-PRIVATE-DESTINATION')).not.toBeInTheDocument()
})
it('blocks COD without a current reveal and explicit transfer record', async () => {
  renderForm(cod())
  await userEvent.click(screen.getByRole('button', { name: 'Review refund' }))
  await screen.findByText(i18n.t('returnRequests.refund.transferRequired'))
  expect(service.refund).not.toHaveBeenCalled()
})
it('settles COD with an explicit transfer record while keeping protected values out of confirmation and caches', async () => {
  vi.spyOn(service, 'bankDetails').mockResolvedValue({
    return_id: detail.id,
    account_holder: 'SYNTHETIC PRIVATE HOLDER',
    iban: 'SYNTHETIC-PRIVATE-DESTINATION',
    expires_at: new Date(Date.now() + 60000).toISOString(),
  })
  const { client } = renderForm(cod())
  await userEvent.click(screen.getByRole('button', { name: 'Reveal protected bank details' }))
  await screen.findByText('SYNTHETIC-PRIVATE-DESTINATION')
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  fireEvent.change(screen.getByLabelText('Transfer reference'), { target: { value: 'SYNTHETIC-TRANSFER' } })
  fireEvent.change(screen.getByLabelText('Transfer date'), { target: { value: currentTransferDate() } })
  await userEvent.click(screen.getByRole('checkbox'))
  const dialog = await prepare()
  expect(dialog).not.toHaveTextContent('SYNTHETIC-PRIVATE')
  expect(dialog).toHaveTextContent('SYNTHETIC-TRANSFER')
  await userEvent.click(screen.getByRole('button', { name: 'Confirm refund' }))
  await waitFor(() => expect(service.refund).toHaveBeenCalledTimes(1))
  expect(vi.mocked(service.refund).mock.calls[0][1].transfer_record).toEqual({
    reference: 'SYNTHETIC-TRANSFER',
    transferred_on: currentTransferDate(),
  })
  expect(
    JSON.stringify(
      client
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data)
    )
  ).not.toContain('SYNTHETIC-PRIVATE')
  expect(
    JSON.stringify(
      client
        .getMutationCache()
        .getAll()
        .map((m) => m.state)
    )
  ).not.toContain('SYNTHETIC-PRIVATE')
})
it('clears an already displayed reveal when finance authorization is revoked', async () => {
  vi.spyOn(service, 'bankDetails').mockResolvedValue({
    return_id: detail.id,
    account_holder: 'SYNTHETIC PRIVATE HOLDER',
    iban: 'SYNTHETIC-PRIVATE-DESTINATION',
    expires_at: new Date(Date.now() + 60000).toISOString(),
  })
  renderReturnRequests(<ProtectedBankReveal detail={cod()} countryCode="SA" disabled={false} onAuthorized={vi.fn()} />)
  await userEvent.click(screen.getByRole('button', { name: 'Reveal protected bank details' }))
  await screen.findByText('SYNTHETIC-PRIVATE-DESTINATION')
  act(() => useAuth.setState({ effectivePermissions: [], returnAuthorizationGeneration: 2 }))
  expect(screen.queryByText('SYNTHETIC-PRIVATE-DESTINATION')).not.toBeInTheDocument()
})
it('discards a prepared confirmation when exclusions change', async () => {
  renderForm()
  await prepare()
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  await userEvent.click(screen.getByRole('button', { name: 'Add exclusion' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await confirm()
  await waitFor(() => expect(service.refund).toHaveBeenCalledTimes(1))
  expect(vi.mocked(service.refund).mock.calls[0][1].lines[0].exclusions).toEqual([
    { receipt_condition: 'sellable', quantity: 1, reason_code: 'used', reason_text: null },
  ])
})
it('renders only the canonical order return summary and hides navigation without return access', () => {
  const order = {
    id: 10517,
    returnSummary: { label: 'partial', refunded_total: '81.00', currency: 'SAR', open_return_id: 201 },
    returnLines: [{ order_line_id: 101, received_quantity: 2, refunded_quantity: 1, refunded_amount: '81.00' }],
  } as OrderDetail
  useAuth.setState({ effectivePermissions: [] })
  renderReturnRequests(
    <DashboardCountry.Provider value={country}>
      <OrderReturnsSection order={order} />
    </DashboardCountry.Provider>
  )
  expect(screen.getByText('Previously refunded:').parentElement).toHaveTextContent('81.00 SAR')
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
})
it('does not add a return section to legacy orders without the extension', () => {
  renderReturnRequests(<OrderReturnsSection order={{ id: 10517 } as OrderDetail} />)
  expect(screen.queryByText('Previously refunded:')).not.toBeInTheDocument()
})
it('rejects final quote responses bound to stale versions', async () => {
  vi.mocked(service.quote).mockImplementation(async (_id, input) => ({ ...finalQuote(input), return_version: 2 }))
  renderForm()
  await userEvent.click(screen.getByRole('button', { name: 'Review refund' }))
  await waitFor(() => expect(service.quote).toHaveBeenCalled())
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(service.refund).not.toHaveBeenCalled()
})
it('starts a fresh failed-attempt retry only after canonical versions are refreshed, using a new key', async () => {
  vi.mocked(service.refund).mockRejectedValueOnce(failure('REFUND_FAILED'))
  let refresh!: () => void
  function Harness() {
    const [value, setValue] = useState(detail),
      [revision, setRevision] = useState(0)
    refresh = () =>
      setValue({
        ...detail,
        version: 4,
        order_version: 5,
        attempts: [
          {
            id: 31,
            status: 'failed',
            created_at: '2026-12-09T09:00:00Z',
            completed_at: '2026-12-09T09:00:01Z',
            amount: '162.00',
            vat: '21.13',
            safe_code: 'REFUND_FAILED',
            reconciliation_required: false,
            transfer_record: null,
          },
        ],
      })
    return (
      <ReturnRefundWorkspace
        key={revision}
        detail={value}
        countryCode="SA"
        disabled={false}
        onRefresh={vi.fn()}
        onReload={() => setRevision((v) => v + 1)}
      />
    )
  }
  renderReturnRequests(<Harness />)
  await confirm()
  await screen.findByText(i18n.t('returnRequests.refund.errors.REFUND_FAILED'))
  act(() => refresh())
  expect(screen.getByRole('button', { name: 'Review refund' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: 'Start a fresh refund draft' }))
  await confirm()
  await waitFor(() => expect(service.refund).toHaveBeenCalledTimes(2))
  const calls = vi.mocked(service.refund).mock.calls
  expect(calls[1][1]).toMatchObject({ expected_return_version: 4, expected_order_version: 5 })
  expect(calls[1][2]).not.toBe(calls[0][2])
})
it('renders server-approved shipping and total without adding COD fees or recalculating money', () => {
  const quote = {
    ...finalQuote(refundQuoteInput(detail, refundDefaults(detail))),
    amount: '175.00',
    fees_eligibility: 'confirmed' as const,
    fees: [{ code: 'shipping' as const, amount: '25.00', vat: '3.26' }],
  }
  renderReturnRequests(<RefundQuoteSummary quote={quote} />)
  expect(screen.getByRole('region', { name: 'Final refund quote' })).toHaveTextContent('175.00 SAR')
  expect(screen.getByRole('region', { name: 'Final refund quote' })).toHaveTextContent('25.00 SAR')
  expect(screen.getByRole('region', { name: 'Final refund quote' })).not.toHaveTextContent('10.00')
})
it('clears the private refund workspace at a country boundary', async () => {
  vi.spyOn(service, 'show').mockResolvedValue(detail)
  vi.spyOn(service, 'list').mockResolvedValue({
    items: [],
    invalidRows: [],
    meta: { current_page: 1, last_page: 1, per_page: 20, total: 0 },
  })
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
  await screen.findByRole('button', { name: 'Review refund' })
  act(() => change())
  expect(screen.queryByRole('button', { name: 'Review refund' })).not.toBeInTheDocument()
})
