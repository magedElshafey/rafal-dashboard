import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { formatDateTime } from '@/utils/date/date.helpers'
import { useAuth } from '@/store/auth'
import AffiliateApplicationDetailPage from './AffiliateApplicationDetailPage'
import { affiliateApplicationsService } from '../api/affiliate-review.service'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
vi.mock('../config/affiliate-feature', () => ({
  isAffiliateFeatureEnabled: true,
  isAffiliatePayoutFeatureEnabled: false,
  isAffiliatePayoutDecisionReady: false,
  isAffiliateSettingsWriteReady: false,
}))
const fixtures = [901, 902, 903].map((id) => ({
  id,
  status: id === 903 ? 'rejected' : 'approved',
  platform: 'instagram',
  followers_range: '1k_10k',
  created_at: '2026-12-01T10:00:00Z',
  customer: {
    id: id + 100,
    name: '',
    phone: 'synthetic',
    account_email: null,
    customer_since: '2026-01-01',
    orders_count: 0,
  },
  email: 'submission@example.invalid',
  account_handle: '@synthetic',
  promotion_plan: 'Synthetic plan',
  other_accounts: [],
  proposed_code: null,
  suggested_code_unavailable: false,
  suggested_code_message: null,
  rejection_reason: id === 903 ? 'Synthetic rejection reason' : null,
  decided_by: 'Synthetic reviewer',
  decided_at: '2026-12-01T11:00:00Z',
  affiliate_id: id === 903 ? null : id + 200,
}))
function respond(data: unknown) {
  http.get.mockResolvedValue({ data: { success: true, message: 'ok', data } })
}
function mount(id = 901) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/dashboard/affiliate-applications/${id}`]}>
        <Routes>
          <Route path="/dashboard/affiliate-applications/:id" element={<AffiliateApplicationDetailPage />} />
          <Route path="/dashboard/affiliates/:id" element={<p>Linked affiliate destination</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )
}
beforeEach(async () => {
  await i18n.changeLanguage('en')
  http.get.mockReset()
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
it.each(fixtures)('parses the detail contract for application $id without list-only fields', async (fixture) => {
  respond(fixture)
  const result = await affiliateApplicationsService.show(fixture.id)
  expect(result).toMatchObject({
    customer: fixture.customer,
    affiliate_id: fixture.affiliate_id,
    decided_by: fixture.decided_by,
    proposed_code: null,
  })
  expect(result).not.toHaveProperty('name')
  expect(result).not.toHaveProperty('phone')
})
it.each(fixtures.flatMap((fixture) => ['en', 'ar'].map((language) => ({ fixture, language }))))(
  'renders $fixture.status application $fixture.id in $language through the HTTP parser',
  async ({ fixture, language }) => {
    await i18n.changeLanguage(language)
    respond(fixture)
    mount(fixture.id)
    expect(
      await screen.findByRole('heading', {
        name: i18n.t('affiliates.applications.unnamedCustomer', { id: fixture.customer.id }),
      })
    ).toBeInTheDocument()
    expect(screen.getByText(i18n.t('affiliates.reviewStatus.' + fixture.status))).toBeInTheDocument()
    expect(screen.getByText(fixture.decided_by)).toBeInTheDocument()
    expect(screen.getByText(formatDateTime(fixture.decided_at))).toBeInTheDocument()
    expect(screen.queryByText(fixture.decided_at)).not.toBeInTheDocument()
    const accountEmail = screen.getByText(i18n.t('affiliates.applications.account_email')).parentElement!
    expect(within(accountEmail).getByText('—')).toBeInTheDocument()
    expect(within(accountEmail).queryByText(fixture.email)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: i18n.t('affiliates.applications.approve') })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: i18n.t('affiliates.applications.reject') })).not.toBeInTheDocument()
    const link = screen.queryByRole('link', { name: i18n.t('affiliates.detail.title') })
    if (fixture.affiliate_id) {
      expect(screen.getByText(String(fixture.affiliate_id))).toBeInTheDocument()
      expect(link).toHaveAttribute('href', `/dashboard/affiliates/${fixture.affiliate_id}`)
      await userEvent.click(link!)
      expect(screen.getByText('Linked affiliate destination')).toBeInTheDocument()
    } else {
      expect(link).not.toBeInTheDocument()
      expect(screen.getByText(fixture.rejection_reason!)).toBeInTheDocument()
    }
    expect(http.get).toHaveBeenCalledTimes(1)
    expect(http.post).not.toHaveBeenCalled()
  }
)
it.each([{ customer: null }, { affiliate_id: '1101' }, { decided_by: 42 }, { status: 'invalid' }])(
  'keeps malformed detail responses as errors: %j',
  async (invalid) => {
    respond({ ...fixtures[0], ...invalid })
    mount()
    expect(await screen.findByRole('button', { name: i18n.t('queryState.actions.retry') })).toBeInTheDocument()
    expect(screen.queryByText('Synthetic reviewer')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: i18n.t('affiliates.detail.title') })).not.toBeInTheDocument()
  }
)
it('keeps pending decisions disabled for view-only staff, including service calls', async () => {
  useAuth.setState({ verifiedRoles: ['Staff'], effectivePermissions: ['affiliates.view'] })
  respond({ ...fixtures[0], status: 'pending', affiliate_id: null, decided_at: null, decided_by: null })
  mount()
  expect(await screen.findByText('Pending')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Approve application' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Reject application' })).not.toBeInTheDocument()
  await expect(affiliateApplicationsService.approve(901, 'CODE1')).rejects.toThrow()
  await expect(affiliateApplicationsService.reject(901, 'Synthetic reason')).rejects.toThrow()
  expect(http.post).not.toHaveBeenCalled()
})
it.each([null, ['Staff']])('denies unverified or unpermitted sessions: %j', async (roles) => {
  useAuth.setState({ verifiedRoles: roles, effectivePermissions: [] })
  mount()
  await expect(affiliateApplicationsService.show(901)).rejects.toThrow()
  expect(http.get).not.toHaveBeenCalled()
  expect(screen.queryByRole('heading')).not.toBeInTheDocument()
})
