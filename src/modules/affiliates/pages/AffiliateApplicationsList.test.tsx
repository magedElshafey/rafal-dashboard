import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import AffiliateApplicationsPage from './AffiliateApplicationsPage'
import AffiliateApplicationDetailPage from './AffiliateApplicationDetailPage'
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
vi.mock('../config/affiliate-feature', () => ({
  isAffiliateFeatureEnabled: true,
  isAffiliateQaReadOnly: true,
  isAffiliatePayoutFeatureEnabled: false,
  isAffiliatePayoutDecisionReady: false,
  isAffiliateSettingsWriteReady: false,
}))
HTMLElement.prototype.hasPointerCapture = vi.fn(() => false)
HTMLElement.prototype.setPointerCapture = vi.fn()
HTMLElement.prototype.releasePointerCapture = vi.fn()
Element.prototype.scrollIntoView = vi.fn()
const row = {
  id: 901,
  name: '',
  phone: 'synthetic',
  platform: 'instagram',
  followers_range: 'lt_1k',
  status: 'approved',
  created_at: '2026-12-01',
}
const envelope = (items: unknown[] = [], page = 1, total = items.length, last = 1, pending = 0) => ({
  data: {
    success: true,
    message: 'ok',
    data: items,
    meta: { current_page: page, last_page: last, per_page: 1, total, pending_count: pending },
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
function mount(path = '/dashboard/affiliate-applications', detail = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={client}>
        {detail ? (
          <Routes>
            <Route path="/dashboard/affiliate-applications/:id" element={<AffiliateApplicationDetailPage />} />
          </Routes>
        ) : (
          <AffiliateApplicationsPage />
        )}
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
it.each(['', '?status=all&page=4&keep=yes'])(
  'defaults %s to an explicit pending request and canonical URL',
  async (suffix) => {
    mount('/dashboard/affiliate-applications' + suffix)
    expect(await screen.findByText('No pending applications')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Pending')
    expect(screen.getByRole('combobox').tagName).toBe('BUTTON')
    expect(screen.getByLabelText('location')).toHaveTextContent('status=pending')
    expect(screen.getByLabelText('location')).not.toHaveTextContent('page=4')
    expect(http.get).toHaveBeenCalledTimes(1)
    expect(http.get).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/dashboard/affiliate-applications', query: { page: 1, status: 'pending' } })
    )
    await userEvent.click(screen.getByRole('combobox'))
    expect(screen.getAllByRole('option')).toHaveLength(3)
    expect(screen.queryByRole('option', { name: /all/i })).not.toBeInTheDocument()
  }
)
it('switches status with page-one requests, isolates rows, preserves URL state and keeps pending count separate', async () => {
  http.get.mockImplementation(async ({ query }) =>
    query.status === 'approved'
      ? envelope([{ ...row, id: query.page === 1 ? 901 : 902 }], query.page, 2, 2, 7)
      : query.status === 'rejected'
        ? envelope([{ ...row, id: 903, name: 'Synthetic rejected', status: 'rejected' }])
        : envelope()
  )
  const user = userEvent.setup()
  mount('/dashboard/affiliate-applications?status=pending&page=4&keep=yes')
  await screen.findByText('No pending applications')
  await user.click(screen.getByRole('combobox'))
  await user.click(screen.getByRole('option', { name: 'Approved' }))
  await screen.findAllByText('Unnamed application #901')
  expect(screen.getByText('Applications in selected status: 2')).toBeInTheDocument()
  expect(screen.getByText('Pending applications: 7')).toBeInTheDocument()
  expect(screen.getByLabelText('location')).toHaveTextContent('status=approved&keep=yes')
  await user.click(screen.getByRole('button', { name: 'Load more' }))
  await screen.findAllByText('Unnamed application #902')
  await user.click(screen.getByRole('combobox'))
  await user.click(screen.getByRole('option', { name: 'Rejected' }))
  await screen.findAllByText('Synthetic rejected')
  expect(screen.queryByText('Unnamed application #901')).not.toBeInTheDocument()
  expect(http.get).toHaveBeenLastCalledWith(expect.objectContaining({ query: { page: 1, status: 'rejected' } }))
  await user.click(screen.getByRole('combobox'))
  await user.click(screen.getByRole('option', { name: 'Approved' }))
  await screen.findAllByText('Unnamed application #901')
  expect(screen.queryByText('Unnamed application #902')).not.toBeInTheDocument()
  expect(http.get).toHaveBeenLastCalledWith(expect.objectContaining({ query: { page: 1, status: 'approved' } }))
  expect(http.post).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'History back' }))
  await waitFor(() => expect(screen.getByRole('combobox')).toHaveTextContent('Rejected'))
  expect(await screen.findAllByText('Synthetic rejected')).toHaveLength(2)
})
it('allows verified regular staff only with the view grant', async () => {
  useAuth.setState({ verifiedRoles: ['Staff'], effectivePermissions: ['affiliates.view'] })
  http.get.mockResolvedValue(envelope([{ ...row, status: 'pending' }]))
  mount()
  expect(await screen.findAllByRole('button', { name: 'View Details: Unnamed application #901' })).toHaveLength(2)
  expect(http.post).not.toHaveBeenCalled()
})
it.each(['en', 'ar'])('provides contextual empty states and keyboard selection in %s', async (locale) => {
  await i18n.changeLanguage(locale)
  mount()
  const user = userEvent.setup()
  await screen.findByText(i18n.t('affiliates.applications.emptyStatus.pending'))
  for (const status of ['approved', 'rejected']) {
    screen.getByRole('combobox').focus()
    await user.keyboard('{Enter}')
    await user.click(screen.getByRole('option', { name: i18n.t('affiliates.reviewStatus.' + status) }))
    expect(await screen.findByText(i18n.t('affiliates.applications.emptyStatus.' + status))).toBeInTheDocument()
  }
  expect(screen.getByRole('combobox')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr')
})
it('opens an unnamed application with the explicit keyboard View action and removes actions after revocation', async () => {
  http.get.mockResolvedValue(envelope([row]))
  mount('?status=approved')
  const actions = await screen.findAllByRole('button', { name: 'View Details: Unnamed application #901' })
  expect(actions).toHaveLength(2)
  actions[0].focus()
  await userEvent.keyboard('{Enter}')
  expect(screen.getByLabelText('location')).toHaveTextContent('/dashboard/affiliate-applications/901')
  await act(async () => useAuth.setState({ verifiedRoles: null }))
  expect(screen.queryByRole('button', { name: /View Details/ })).not.toBeInTheDocument()
  expect(http.post).not.toHaveBeenCalled()
})
it.each([null, ['Staff']])('denies list/detail navigation and requests without verified view access: %j', (roles) => {
  useAuth.setState({ verifiedRoles: roles, effectivePermissions: [] })
  mount('/dashboard/affiliate-applications/901', true)
  expect(http.get).not.toHaveBeenCalled()
  expect(screen.queryByRole('button', { name: /View Details/ })).not.toBeInTheDocument()
})
