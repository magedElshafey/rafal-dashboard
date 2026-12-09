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
import { returnRequestsService as legacyService } from '../api/return-requests.service'
import {
  staffReturnSchema,
  staffLegacyReturnSchema,
  quoteSchema,
  commandResultSchema,
} from '../schemas/partial-return.schema'
import { reviewDefaults, reviewPayload } from '../utils/return-review-form'
import { ReturnReviewForm } from '../components/ReturnReviewForm'
import { ReturnEvidenceGallery } from '../components/ReturnEvidenceGallery'
import NegotiatedReturnsPage from '../pages/NegotiatedReturnsPage'
import NegotiatedReturnDetailPage from '../pages/NegotiatedReturnDetailPage'
import { installDomMocks, renderReturnRequests } from './test-utils'
import fixtures from './partial-returns-contract.fixture.json'
import type { QuoteInput } from '../types/partial-return.types'
import { PartialReturnRequestError } from '../utils/return-request-errors'

const detail = staffReturnSchema.parse(fixtures.S2[0].data)
const legacy = staffLegacyReturnSchema.parse(fixtures.legacy.data)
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
const quoteFor = (input: QuoteInput) => ({
  ...quoteSchema.parse(fixtures.S3[1].data),
  stage: 'review' as const,
  quote_token: null,
  order_version: input.expected_order_version,
  return_version: input.expected_return_version,
  selection: { lines: input.stage === 'review' ? input.lines : [] },
})
const form = () =>
  renderReturnRequests(
    <ReturnReviewForm detail={structuredClone(detail)} countryCode="SA" disabled={false} onReload={vi.fn()} />
  )
beforeEach(async () => {
  installDomMocks()
  await i18n.changeLanguage('en')
  useAuth.setState({
    admin: { id: 5, name: 'Synthetic manager', email: '', roles: [] },
    isAuthenticated: true,
    token: 'synthetic',
    sessionVersion: 1,
    returnAuthorizationGeneration: 1,
    countryProfile: {
      country_access: { mode: 'specific', country_codes: ['SA'] },
      assigned_countries: [country],
      default_country_code: 'SA',
    },
    effectivePermissions: ['returns.manage'],
    verifiedRoles: [],
    returnAccess: { read_scope: 'country', warehouse_ids: [] },
  })
  vi.spyOn(service, 'quote').mockImplementation(async (_id, input) => quoteFor(input))
  vi.spyOn(service, 'review').mockResolvedValue({
    result: commandResultSchema.parse(fixtures.S4[1].data),
    reconciliationRequired: false,
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('defaults to requested units, preserves customer reason, sets canonical fault defaults and templates', () => {
  const draft = reviewDefaults(detail, i18n.t)
  expect(draft.lines['101'].approved).toBe(2)
  expect(draft.lines['101'].fault).toBe(false)
  expect(draft.instructions).toContain('at your expense')
  draft.lines['101'].fault = true
  expect(reviewPayload(detail, draft, i18n.t).lines[0].rafal_fault).toBe(true)
  expect(detail.lines[0].reason_code).toBe('no_longer_needed')
})
it('enforces line quantity, rejection and instructions; zero approval sends exact nulls', () => {
  const draft = reviewDefaults(detail, i18n.t)
  draft.lines['101'].approved = 3
  expect(() => reviewPayload(detail, draft, i18n.t)).toThrow()
  draft.lines['101'].approved = 1
  expect(() => reviewPayload(detail, draft, i18n.t)).toThrow()
  draft.lines['101'].reason = 'photos'
  draft.instructions = ''
  expect(() => reviewPayload(detail, draft, i18n.t)).toThrow()
  draft.lines['101'].approved = 0
  expect(reviewPayload(detail, draft, i18n.t)).toMatchObject({
    instructions: null,
    lines: [{ approved_quantity: 0, rafal_fault: null, rejection_reason: 'The photos do not show the defect' }],
  })
})
it('blocks invalid quantity and missing rejection reason in the rendered form', async () => {
  form()
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '3' } })
  await userEvent.click(screen.getByRole('button', { name: 'Review estimate and decision' }))
  expect(await screen.findByText('Enter a whole number from zero to the requested quantity.')).toBeVisible()
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '1' } })
  await userEvent.click(screen.getByRole('button', { name: 'Review estimate and decision' }))
  expect(await screen.findByText('Enter a rejection reason.')).toBeVisible()
  expect(service.review).not.toHaveBeenCalled()
})
it('shows an authoritative quote, confirms partial approval and prevents duplicate submission', async () => {
  form()
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '1' } })
  await userEvent.selectOptions(screen.getByLabelText('Rejection reason'), 'photos')
  await userEvent.click(screen.getByRole('button', { name: 'Review estimate and decision' }))
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).getByText(/Review estimate only/)).toBeVisible()
  const save = within(dialog).getByRole('button', { name: 'Save decision' })
  fireEvent.click(save)
  fireEvent.click(save)
  await waitFor(() => expect(service.review).toHaveBeenCalledTimes(1))
  expect(vi.mocked(service.review).mock.calls[0][1]).toMatchObject({
    expected_order_version: detail.order_version,
    expected_return_version: detail.version,
    lines: [
      {
        order_line_id: 101,
        approved_quantity: 1,
        rafal_fault: false,
        rejection_reason: 'The photos do not show the defect',
      },
    ],
  })
})
it('invalidates confirmation on edits and requires a new quote', async () => {
  form()
  await userEvent.click(screen.getByRole('button', { name: 'Review estimate and decision' }))
  await screen.findByRole('dialog')
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  fireEvent.change(screen.getByLabelText('Return instructions'), { target: { value: 'Updated instructions' } })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(service.review).not.toHaveBeenCalled()
})

it('does not retain rejection validation after reverting to full approval', async () => {
  form()
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '1' } })
  await userEvent.selectOptions(screen.getByLabelText('Rejection reason'), 'other')
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '2' } })
  await userEvent.click(screen.getByRole('button', { name: 'Review estimate and decision' }))
  expect(await screen.findByRole('dialog')).toBeVisible()
  expect(screen.queryByText('Enter a rejection reason.')).not.toBeInTheDocument()
})
it('discards a late quote after permission revocation', async () => {
  let finish!: (value: ReturnType<typeof quoteFor>) => void
  vi.mocked(service.quote).mockImplementation(
    (_id, input) =>
      new Promise((resolve) => {
        finish = () => resolve(quoteFor(input))
      })
  )
  form()
  await userEvent.click(screen.getByRole('button', { name: 'Review estimate and decision' }))
  await waitFor(() => expect(finish).toBeDefined())
  act(() => useAuth.setState({ effectivePermissions: [], returnAuthorizationGeneration: 2 }))
  await act(async () => finish(quoteFor(fixtures.S3[0] as QuoteInput)))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(service.review).not.toHaveBeenCalled()
})
it('retains but blocks a draft when the resource changes or is cancelled', async () => {
  let change!: (value: typeof detail) => void
  function Harness() {
    const [value, setValue] = useState(detail)
    change = setValue
    return <ReturnReviewForm detail={value} countryCode="SA" disabled={false} onReload={vi.fn()} />
  }
  renderReturnRequests(<Harness />)
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '1' } })
  act(() => change({ ...detail, version: detail.version + 1, status: 'cancelled' }))
  expect(screen.getByRole('spinbutton')).toHaveValue(1)
  expect(screen.getByRole('spinbutton')).toBeDisabled()
  expect(screen.getByText('The customer cancelled this return. This draft cannot be submitted.')).toBeVisible()
})
it('shows a mixed negotiated list with server pagination and URL filters', async () => {
  const list = vi.spyOn(service, 'list').mockResolvedValue({
    items: [
      legacy,
      {
        ...detail,
        requested_quantity: 2,
        approved_quantity: null,
        estimated_amount: '162.00',
        refunded_amount: '0.00',
        customer_display_name: 'Synthetic buyer',
        approved_at: null,
      },
    ],
    meta: { current_page: 1, per_page: 20, last_page: 2, total: 21 },
    invalidRows: [],
  })
  renderReturnRequests(
    <DashboardCountry.Provider value={country}>
      <NegotiatedReturnsPage />
    </DashboardCountry.Provider>
  )
  await screen.findAllByText(detail.reference)
  expect(screen.getAllByText(`Return Request #${legacy.id}`)).toHaveLength(2)
  expect(list.mock.calls[0][0]).toMatchObject({ page: 1, sort_by: 'created_at', sort_dir: 'asc' })
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  await waitFor(() => expect(list.mock.calls.at(-1)?.[0].page).toBe(2))
  await userEvent.click(screen.getByRole('button', { name: i18n.t('button.filter') }))
  await userEvent.selectOptions(screen.getByLabelText('Status'), 'requested')
  expect(list.mock.calls.at(-1)?.[0].page).toBe(2)
  await userEvent.click(screen.getByRole('button', { name: i18n.t('button.apply') }))
  await waitFor(() => expect(list.mock.calls.at(-1)?.[0]).toMatchObject({ page: 1, status: ['requested'] }))
})
it('renders historical context read-only for finance and removes it at an auth boundary', async () => {
  vi.spyOn(service, 'show').mockResolvedValue(detail)
  vi.spyOn(service, 'list').mockResolvedValue({
    items: [],
    meta: { current_page: 1, per_page: 10, last_page: 1, total: 0 },
    invalidRows: [],
  })
  useAuth.setState({ effectivePermissions: ['orders.refund'] })
  renderReturnRequests(
    <DashboardCountry.Provider value={country}>
      <NegotiatedReturnDetailPage />
    </DashboardCountry.Provider>,
    `/dashboard/return-requests/${detail.id}`
  )
  expect(await screen.findByText('Historical order items')).toBeVisible()
  expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument()
  act(() => useAuth.setState({ isAuthenticated: false, returnAuthorizationGeneration: 2 }))
  expect(screen.queryByText('Historical order items')).not.toBeInTheDocument()
})
it('negotiated legacy review still invokes only its original command', async () => {
  vi.spyOn(service, 'show').mockResolvedValue(legacy)
  const approve = vi.spyOn(legacyService, 'approve').mockResolvedValue({ detail: null })
  renderReturnRequests(
    <DashboardCountry.Provider value={country}>
      <NegotiatedReturnDetailPage />
    </DashboardCountry.Provider>,
    `/dashboard/return-requests/${legacy.id}`
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Approve' }))
  await userEvent.click(screen.getByRole('button', { name: 'Confirm Approval' }))
  await waitFor(() => expect(approve).toHaveBeenCalledTimes(1))
  expect(service.review).not.toHaveBeenCalled()
})
it('loads protected evidence on demand and revokes its object URL on close', async () => {
  const create = vi.fn(() => 'blob:synthetic'),
    revoke = vi.fn()
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL = create
      static revokeObjectURL = revoke
    }
  )
  const metadata = vi.spyOn(service, 'evidence').mockResolvedValue({
    id: 1,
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
  vi.spyOn(service, 'evidenceContent').mockResolvedValue(new Blob(['synthetic'], { type: 'image/heic' }))
  renderReturnRequests(<ReturnEvidenceGallery ids={[1]} countryCode="SA" orderNumber={detail.order_number} />)
  expect(metadata).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole('button', { name: 'Evidence #1' }))
  expect(await screen.findByRole('link', { name: 'Download evidence' })).toHaveAttribute('href', 'blob:synthetic')
  expect(screen.getByText(/Image preview is unavailable/)).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(revoke).toHaveBeenCalledWith('blob:synthetic'))
})

it('discards out-of-order live estimates after a draft edit', async () => {
  const pending: { input: QuoteInput; finish: (value: ReturnType<typeof quoteFor>) => void }[] = []
  vi.mocked(service.quote).mockImplementation((_id, input) => new Promise((finish) => pending.push({ input, finish })))
  form()
  await waitFor(() => expect(pending.length).toBe(1), { timeout: 2000 })
  await userEvent.click(screen.getByLabelText('Rafal fault'))
  await waitFor(() => expect(pending.length).toBe(2), { timeout: 2000 })
  await act(async () => pending[1].finish({ ...quoteFor(pending[1].input), amount: '222.00' }))
  expect(await screen.findByText('222.00 SAR')).toBeVisible()
  await act(async () => pending[0].finish({ ...quoteFor(pending[0].input), amount: '111.00' }))
  expect(screen.queryByText('111.00 SAR')).not.toBeInTheDocument()
})

it('requires instructions for positive approval but accepts complete rejection with null fault/instructions', async () => {
  form()
  fireEvent.change(screen.getByLabelText('Return instructions'), { target: { value: ' ' } })
  await userEvent.click(screen.getByRole('button', { name: 'Review estimate and decision' }))
  expect(await screen.findByText('Enter return instructions.')).toBeVisible()
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '0' } })
  await userEvent.selectOptions(screen.getByLabelText('Rejection reason'), 'photos')
  await userEvent.click(screen.getByRole('button', { name: 'Review estimate and decision' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Save decision' }))
  await waitFor(() => expect(service.review).toHaveBeenCalledTimes(1))
  expect(vi.mocked(service.review).mock.calls[0][1]).toMatchObject({
    instructions: null,
    lines: [{ approved_quantity: 0, rafal_fault: null }],
  })
})

it('reconciles a cancellation conflict without automatically resubmitting or losing draft input', async () => {
  vi.mocked(service.review).mockRejectedValue(
    new PartialReturnRequestError(
      {
        success: false,
        message: 'Synthetic conflict',
        data: null,
        code: 'STALE_RESOURCE_VERSION',
        errors: {},
        field_errors: [],
        current: { order_version: 8, return_version: 2, return_id: detail.id, status: 'cancelled' },
        attempt_id: null,
      },
      409
    )
  )
  const { client } = form()
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  await userEvent.click(screen.getByRole('button', { name: 'Review estimate and decision' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Save decision' }))
  expect(await screen.findByText('The customer cancelled this return. This draft cannot be submitted.')).toBeVisible()
  expect(screen.getByRole('spinbutton')).toHaveValue(2)
  expect(service.review).toHaveBeenCalledTimes(1)
  expect(invalidate).toHaveBeenCalled()
})

it('removes private context and drafts when country scope changes', async () => {
  vi.spyOn(service, 'show').mockResolvedValue(detail)
  vi.spyOn(service, 'list').mockResolvedValue({
    items: [],
    meta: { current_page: 1, per_page: 10, last_page: 1, total: 0 },
    invalidRows: [],
  })
  let change!: () => void
  function Harness() {
    const [current, setCurrent] = useState(country)
    change = () => setCurrent({ ...country, code: 'AE' })
    return (
      <DashboardCountry.Provider value={current}>
        <NegotiatedReturnDetailPage />
      </DashboardCountry.Provider>
    )
  }
  renderReturnRequests(<Harness />, `/dashboard/return-requests/${detail.id}`)
  await screen.findByRole('spinbutton')
  act(() => change())
  expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument()
  expect(screen.queryByText(detail.reference)).not.toBeInTheDocument()
  expect(screen.getByRole('alert')).toHaveTextContent('Return access is unavailable')
})

it('does not grant Super Admin an implicit review or read bypass', () => {
  const read = vi.spyOn(service, 'show')
  useAuth.setState({ effectivePermissions: [], verifiedRoles: ['Super Admin'] })
  renderReturnRequests(
    <DashboardCountry.Provider value={country}>
      <NegotiatedReturnDetailPage />
    </DashboardCountry.Provider>,
    `/dashboard/return-requests/${detail.id}`
  )
  expect(screen.getByRole('alert')).toHaveTextContent('Return access is unavailable')
  expect(read).not.toHaveBeenCalled()
})

it('reviews X3/Y2 by stable identities and displays the server Y1 estimate of 135 SAR', async () => {
  const multi = {
    ...detail,
    lines: [
      { ...detail.lines[0], requested_quantity: 3, reason_code: 'damaged' as const },
      {
        ...detail.lines[0],
        id: 502,
        order_line_id: 102,
        requested_quantity: 2,
        reason_code: 'engraving_error' as const,
      },
    ],
  }
  vi.mocked(service.quote).mockImplementation(async (_id, input) => ({
    ...quoteFor(input),
    amount: '378.00',
    vat: '49.31',
    lines: [
      { order_line_id: 101, quantity: 3, amount: '243.00', vat: '31.70' },
      { order_line_id: 102, quantity: 1, amount: '135.00', vat: '17.61' },
    ],
  }))
  renderReturnRequests(<ReturnReviewForm detail={multi} countryCode="SA" disabled={false} onReload={vi.fn()} />)
  fireEvent.change(screen.getAllByRole('spinbutton')[1], { target: { value: '1' } })
  await userEvent.selectOptions(screen.getByLabelText('Rejection reason'), 'photos')
  await userEvent.click(screen.getByRole('button', { name: 'Review estimate and decision' }))
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).getByText('Order line #102: 135.00 SAR')).toBeVisible()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Save decision' }))
  await waitFor(() => expect(service.review).toHaveBeenCalledTimes(1))
  expect(vi.mocked(service.review).mock.calls[0][1].lines).toEqual([
    { order_line_id: 101, approved_quantity: 3, rejection_reason: null, rafal_fault: true },
    {
      order_line_id: 102,
      approved_quantity: 1,
      rejection_reason: 'The photos do not show the defect',
      rafal_fault: true,
    },
  ])
})

it('shows missing or unauthorized evidence without rendering a guessed URL', async () => {
  vi.spyOn(service, 'evidence').mockRejectedValue(new Error('Unavailable'))
  const content = vi.spyOn(service, 'evidenceContent')
  renderReturnRequests(<ReturnEvidenceGallery ids={[1]} countryCode="SA" orderNumber={detail.order_number} />)
  await userEvent.click(screen.getByRole('button', { name: 'Evidence #1' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Evidence is missing or access was denied.')
  expect(screen.queryByRole('link', { name: 'Download evidence' })).not.toBeInTheDocument()
  expect(content).not.toHaveBeenCalled()
})
