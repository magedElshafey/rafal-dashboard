import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import AffiliatePayoutsPage from './AffiliatePayoutsPage'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
HTMLElement.prototype.hasPointerCapture = vi.fn(() => false)
HTMLElement.prototype.setPointerCapture = vi.fn()
HTMLElement.prototype.releasePointerCapture = vi.fn()
Element.prototype.scrollIntoView = vi.fn()
const row = (id: number, status = 'pending') => ({
  id,
  status,
  affiliate: { id: 801, name: `Synthetic ${id}`, code: 'SYN801' },
  currency: 'SAR',
  iban: 'SYNTHETIC',
  amount: '125.50',
  created_at: '2026-12-01',
})

it.each(['en', 'ar'])('renders nullable IBAN and masked display in %s', async (language) => {
  await i18n.changeLanguage(language)
  http.get.mockResolvedValue(
    envelope([
      { ...row(910), amount: '100', iban: null, iban_masked: 'SA••••1234' },
      { ...row(911), iban: null, iban_masked: null },
      row(912),
    ])
  )
  mount()
  expect((await screen.findAllByText('SA••••1234')).length).toBe(2)
  expect(screen.getAllByText(i18n.t('affiliates.summary.unavailable')).length).toBe(4)
  expect(screen.getAllByText('100 SAR')).toHaveLength(2)
  expect(screen.getAllByText('Synthetic 912')).toHaveLength(2)
  expect(screen.queryByText('SYNTHETIC')).not.toBeInTheDocument()
})

it('still rejects a payout missing a required status', async () => {
  http.get.mockResolvedValue(envelope([{ ...row(913), status: undefined }]))
  mount()
  expect(await screen.findByTestId('query-state-loading-error')).toBeInTheDocument()
})
const envelope = (items: unknown[] = [], page = 1, last = 1) => ({
  data: {
    success: true,
    message: 'ok',
    data: items,
    meta: { current_page: page, last_page: last, per_page: 25, total: last === 1 ? items.length : 26 },
  },
})
function Location() {
  const location = useLocation()
  const navigate = useNavigate()
  return (
    <>
      <output aria-label="location">
        {location.pathname}
        {location.search}
      </output>
      <button onClick={() => navigate(-1)}>History back</button>
    </>
  )
}
function mount(search = '') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  render(
    <MemoryRouter initialEntries={['/dashboard/affiliate-payouts' + search]}>
      <QueryClientProvider client={client}>
        <AffiliatePayoutsPage />
        <Location />
      </QueryClientProvider>
    </MemoryRouter>
  )
}
beforeEach(async () => {
  await i18n.changeLanguage('en')
  http.get.mockReset().mockResolvedValue(envelope())
  http.post.mockReset()
  useAuth.setState({
    token: 'synthetic',
    isAuthenticated: true,
    verifiedRoles: ['Super Admin'],
    effectivePermissions: [],
  })
})
afterEach(async () => {
  await i18n.changeLanguage('en')
})

it.each(['', '?status=all&page=8&keep=yes', '?status=invalid&page=2'])(
  'requests explicit pending and canonicalizes %s',
  async (search) => {
    mount(search)
    expect(await screen.findByText('No pending payout requests')).toBeInTheDocument()
    const filter = screen.getByRole('combobox', { name: 'Status' })
    expect(filter.tagName).toBe('BUTTON')
    expect(filter).toHaveTextContent('Pending')
    expect(screen.getByLabelText('location')).toHaveTextContent('status=pending')
    expect(screen.getByLabelText('location')).not.toHaveTextContent('page=')
    expect(http.get).toHaveBeenCalledOnce()
    expect(http.get).toHaveBeenCalledWith(
      expect.objectContaining({
        url: '/dashboard/affiliate-payouts',
        query: { page: 1, per_page: 25, status: 'pending' },
      })
    )
    await userEvent.click(filter)
    expect(screen.getAllByRole('option')).toHaveLength(3)
    expect(screen.queryByRole('option', { name: /all/i })).not.toBeInTheDocument()
  }
)

it('resets pagination, isolates status rows and preserves URL/history and detail links', async () => {
  http.get.mockImplementation(async ({ query }) =>
    envelope(
      [row(query.status === 'paid' ? 903 : query.page === 1 ? 901 : 902, query.status)],
      query.page,
      query.status === 'pending' ? 2 : 1
    )
  )
  const user = userEvent.setup()
  mount('?status=pending&page=8&keep=yes')
  await screen.findAllByText('Synthetic 901')
  expect(screen.getAllByRole('link', { name: 'Synthetic 901' })[0]).toHaveAttribute(
    'href',
    '/dashboard/affiliate-payouts/901'
  )
  await user.click(screen.getByRole('button', { name: 'Load more' }))
  await screen.findAllByText('Synthetic 902')
  await user.click(screen.getByRole('combobox'))
  await user.click(screen.getByRole('option', { name: 'Paid' }))
  await screen.findAllByText('Synthetic 903')
  expect(screen.queryByText('Synthetic 901')).not.toBeInTheDocument()
  expect(screen.getByLabelText('location')).toHaveTextContent('status=paid&keep=yes')
  expect(screen.getByLabelText('location')).not.toHaveTextContent('page=')
  expect(http.get).toHaveBeenLastCalledWith(
    expect.objectContaining({ query: { page: 1, per_page: 25, status: 'paid' } })
  )
  await user.click(screen.getByRole('combobox'))
  await user.click(screen.getByRole('option', { name: 'Pending' }))
  await screen.findAllByText('Synthetic 901')
  expect(screen.queryByText('Synthetic 902')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'History back' }))
  await screen.findAllByText('Synthetic 903')
  expect(screen.getByRole('combobox')).toHaveTextContent('Paid')
  expect(http.post).not.toHaveBeenCalled()
})

it.each(['en', 'ar'])('provides contextual empty states and keyboard focus in %s', async (language) => {
  await i18n.changeLanguage(language)
  mount()
  await screen.findByText(i18n.t('affiliates.payouts.emptyStatus.pending'))
  const filter = screen.getByRole('combobox', { name: i18n.t('affiliates.fields.status') })
  expect(filter).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr')
  expect(filter.parentElement).toHaveClass('w-full', 'sm:max-w-xs')
  for (const status of ['paid', 'rejected']) {
    filter.focus()
    await userEvent.keyboard('{Enter}{End}{Enter}')
    await screen.findByText(i18n.t('affiliates.payouts.emptyStatus.rejected'))
    expect(filter).toHaveFocus()
    if (status === 'paid') {
      await userEvent.click(filter)
      await userEvent.click(screen.getByRole('option', { name: i18n.t('affiliates.reviewStatus.paid') }))
    }
    expect(await screen.findByText(i18n.t('affiliates.payouts.emptyStatus.' + status))).toBeInTheDocument()
    expect(filter).toHaveTextContent(i18n.t('affiliates.reviewStatus.' + status))
  }
})

it('keeps loading and error states separate from contextual emptiness and supports retry', async () => {
  let fail!: (error: unknown) => void
  http.get.mockImplementationOnce(
    () =>
      new Promise((_resolve, reject) => {
        fail = reject
      })
  )
  mount('?status=paid')
  expect(screen.queryByText('No paid payout requests')).not.toBeInTheDocument()
  await act(async () => {
    fail(new Error('Synthetic network failure'))
  })
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  expect(screen.queryByText('No paid payout requests')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText('No paid payout requests')).toBeInTheDocument()
  expect(http.get).toHaveBeenCalledTimes(2)
})

it('denies protected requests and controls without payout permission', async () => {
  useAuth.setState({ verifiedRoles: ['Staff'], effectivePermissions: ['affiliates.view'] })
  mount()
  await waitFor(() => expect(screen.queryByRole('combobox')).not.toBeInTheDocument())
  expect(http.get).not.toHaveBeenCalled()
  expect(http.post).not.toHaveBeenCalled()
})
