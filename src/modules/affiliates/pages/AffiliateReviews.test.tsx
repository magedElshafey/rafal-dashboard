import { useAuth } from '@/store/auth'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { $http } from '@/utils/http'
import { AxiosHeaders } from 'axios'
import { affiliateApplicationsService, affiliatePayoutsService } from '../api/affiliate-review.service'
import AffiliateApplicationsPage from './AffiliateApplicationsPage'
import AffiliateApplicationDetailPage from './AffiliateApplicationDetailPage'
import AffiliatePayoutsPage from './AffiliatePayoutsPage'
import AffiliatePayoutDetailPage from './AffiliatePayoutDetailPage'
const state = vi.hoisted(() => ({ enabled: true, payout: true, success: vi.fn(), error: vi.fn(), warning: vi.fn() }))
vi.mock('../config/affiliate-feature', () => ({
  isAffiliatePayoutDecisionReady: false,
  get isAffiliateFeatureEnabled() {
    return state.enabled
  },
  get isAffiliatePayoutFeatureEnabled() {
    return state.payout
  },
}))
vi.mock('sonner', () => ({ toast: state }))
Element.prototype.scrollIntoView = vi.fn()
HTMLElement.prototype.hasPointerCapture = vi.fn(() => false)
HTMLElement.prototype.setPointerCapture = vi.fn()
HTMLElement.prototype.releasePointerCapture = vi.fn()
const row = {
  id: 1,
  name: 'Synthetic applicant',
  phone: '+966501112233',
  platform: 'instagram',
  followers_range: 'lt_1k',
  status: 'pending' as const,
  created_at: '2026-11-20',
}
const detail = {
  ...row,
  affiliate_id: null,
  decided_by: null,
  customer: {
    id: 8,
    name: 'Synthetic customer',
    phone: 'synthetic',
    account_email: null,
    customer_since: '2026-01-01',
    orders_count: 4,
  },
  proposed_code: 'CODE1',
  suggested_code_message: 'Choose an available code',
  suggested_code_unavailable: true,
}
const paginate = {
  current_page: 1,
  total_pages: 1,
  per_page: 25,
  total: 1,
  count: 1,
  next_page_url: null,
  prev_page_url: null,
}
function mount(
  path = '/apps/1',
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
) {
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/apps" element={<AffiliateApplicationsPage />} />
          <Route path="/apps/:id" element={<AffiliateApplicationDetailPage />} />
          <Route path="/payouts" element={<AffiliatePayoutsPage />} />
          <Route path="/payouts/:id" element={<AffiliatePayoutDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )
  return client
}
beforeEach(async () => {
  useAuth.setState({
    isAuthenticated: true,
    verifiedRoles: ['Staff'],
    token: 'synthetic-staff-token',
    effectivePermissions: [
      'affiliates.view',
      'affiliates.manage',
      'affiliates.settings.manage',
      'affiliates.payouts.process',
    ],
  })
  state.enabled = true
  state.payout = true
  state.success.mockReset()
  state.error.mockReset()
  state.warning.mockReset()
  await i18n.changeLanguage('en')
  vi.spyOn(affiliateApplicationsService, 'list').mockResolvedValue({
    items: [row],
    paginate,
    extra: { pendingCount: 19 },
  })
  vi.spyOn(affiliateApplicationsService, 'show').mockResolvedValue(detail)
  vi.spyOn(affiliateApplicationsService, 'approve').mockResolvedValue({
    affiliate: { id: 9 },
    sms_sent: false,
    sms_message: 'SMS unavailable',
    message: 'Affiliate application approved successfully',
  })
  vi.spyOn(affiliateApplicationsService, 'reject').mockResolvedValue('Rejected')
  vi.spyOn(affiliatePayoutsService, 'list').mockResolvedValue({
    items: [
      {
        id: 1,
        status: 'pending',
        affiliate: { id: 9, name: 'Synthetic payee', code: 'CODE9' },
        iban: 'SYNTHETIC-IBAN',
      },
    ],
    paginate,
    extra: null,
  })
  vi.spyOn(affiliatePayoutsService, 'show').mockResolvedValue({
    payout: { id: 1, status: 'pending', currency: 'KWD' },
    affiliate_available_balance: '-0.501',
    warning: 'Refund warning',
  })
})
afterEach(() => vi.restoreAllMocks())
describe('Affiliate application and payout UI', () => {
  it.each(['ar', 'en'])('opens a payout detail route with the flat API response in %s', async (language) => {
    await i18n.changeLanguage(language)
    vi.mocked(affiliatePayoutsService.show).mockRestore()
    const get = vi.spyOn($http, 'get').mockResolvedValue({
      data: { success: true, message: 'OK', data: { id: 1, status: 'pending', amount: '12.375', currency: 'KWD' } },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: { headers: new AxiosHeaders() },
    })
    mount('/payouts/1')
    expect(await screen.findByText('12.375 KWD')).toBeInTheDocument()
    expect(screen.getByText(i18n.t('affiliates.reviewStatus.pending'))).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith(expect.objectContaining({ url: '/dashboard/affiliate-payouts/1' }))
  })
  it('preserves English backend approval feedback in the Arabic dashboard', async () => {
    await i18n.changeLanguage('ar')
    vi.mocked(affiliateApplicationsService.approve).mockResolvedValue({
      affiliate: { id: 9 },
      sms_sent: true,
      sms_message: null,
      message: 'Affiliate application approved successfully',
    })
    mount()
    const label = i18n.t('affiliates.applications.approve')
    await userEvent.click(await screen.findByRole('button', { name: label }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: label }))
    await waitFor(() =>
      expect(state.success).toHaveBeenCalledExactlyOnceWith('Affiliate application approved successfully')
    )
    expect(state.warning).not.toHaveBeenCalled()
  })
  it.each(['en', 'ar'])('keeps shared decision spacing, direction and Escape cancellation in %s', async (language) => {
    await i18n.changeLanguage(language)
    const user = userEvent.setup()
    mount()
    for (const mode of ['approve', 'reject']) {
      const trigger = await screen.findByRole('button', { name: i18n.t('affiliates.applications.' + mode) })
      await user.click(trigger)
      const dialog = await screen.findByRole('alertdialog')
      expect(dialog).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr')
      expect(dialog.querySelector('form')).toHaveClass('space-y-4', 'min-w-0')
      const footer = dialog.querySelector('[data-slot="alert-dialog-footer"]')
      expect(footer).toHaveClass('flex-col-reverse', 'sm:flex-row')
      expect(footer?.children).toHaveLength(2)
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
      expect(trigger).toHaveFocus()
    }
    expect(affiliateApplicationsService.approve).not.toHaveBeenCalled()
    expect(affiliateApplicationsService.reject).not.toHaveBeenCalled()
  })
  it('submits rejection with Enter and shows one backend success', async () => {
    const user = userEvent.setup()
    mount()
    await user.click(await screen.findByRole('button', { name: 'Reject application' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.type(within(dialog).getByRole('textbox', { name: 'Reason' }), 'Synthetic rejection reason{Enter}')
    await waitFor(() => expect(state.success).toHaveBeenCalledExactlyOnceWith('Rejected'))
    expect(affiliateApplicationsService.reject).toHaveBeenCalledTimes(1)
    expect(state.warning).not.toHaveBeenCalled()
    expect(state.error).not.toHaveBeenCalled()
  })
  it('uses the localized success fallback when approval has no message', async () => {
    vi.mocked(affiliateApplicationsService.approve).mockResolvedValue({
      affiliate: { id: 9 },
      sms_sent: true,
      sms_message: null,
    })
    const user = userEvent.setup()
    mount()
    await user.click(await screen.findByRole('button', { name: 'Approve application' }))
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Approve application' })
    )
    await waitFor(() =>
      expect(state.success).toHaveBeenCalledExactlyOnceWith(i18n.t('affiliates.applications.completed'))
    )
    expect(state.warning).not.toHaveBeenCalled()
  })
  it('uses authoritative pending count, responsive list and URL status', async () => {
    mount('/apps?status=pending')
    expect(await screen.findAllByText('Synthetic applicant')).toHaveLength(2)
    expect(screen.getByText('Pending applications: 19')).toBeInTheDocument()
    expect(affiliateApplicationsService.list).toHaveBeenCalledWith(1, expect.any(AbortSignal), 'pending')
    await userEvent.click(screen.getByRole('combobox'))
    await userEvent.click(screen.getByRole('option', { name: 'Rejected' }))
    await waitFor(() =>
      expect(affiliateApplicationsService.list).toHaveBeenLastCalledWith(1, expect.any(AbortSignal), 'rejected')
    )
  })
  it('uses shared empty/error/retry states', async () => {
    vi.mocked(affiliateApplicationsService.list)
      .mockRejectedValueOnce(new Error('private'))
      .mockResolvedValue({ items: [], paginate: { ...paginate, total: 0, count: 0 }, extra: { pendingCount: 0 } })
    mount('/apps')
    expect(await screen.findByTestId('query-state-loading-error')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(await screen.findByText('No pending applications')).toBeInTheDocument()
    expect(screen.queryByText('private')).not.toBeInTheDocument()
  })
  it('approves the edited code once, shows SMS failure and links the returned Affiliate', async () => {
    const user = userEvent.setup()
    mount()
    expect(await screen.findByRole('heading', { name: 'Synthetic customer' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Approve application' }))
    const dialog = await screen.findByRole('alertdialog')
    const input = within(dialog).getByRole('textbox', { name: 'Affiliate code' })
    expect(input).toHaveValue('CODE1')
    await user.clear(input)
    await user.type(input, 'EDITED')
    await user.dblClick(within(dialog).getByRole('button', { name: 'Approve application' }))
    await waitFor(() => expect(affiliateApplicationsService.approve).toHaveBeenCalledTimes(1))
    expect(affiliateApplicationsService.approve).toHaveBeenCalledWith(1, 'EDITED')
    expect(await screen.findByRole('link', { name: 'Affiliate details' })).toHaveAttribute(
      'href',
      '/dashboard/affiliates/9'
    )
    expect(state.warning).toHaveBeenCalledWith('SMS unavailable')
    expect(state.success).toHaveBeenCalledExactlyOnceWith('Affiliate application approved successfully')
  })
  it('rejects with a validated reason and reconciles 409 without replay', async () => {
    vi.mocked(affiliateApplicationsService.reject).mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { message: 'Already decided' } },
    })
    const user = userEvent.setup()
    mount()
    await user.click(await screen.findByRole('button', { name: 'Reject application' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.type(within(dialog).getByRole('textbox', { name: 'Reason' }), 'short')
    await user.click(within(dialog).getByRole('button', { name: 'Reject application' }))
    expect(await screen.findByText('Enter a reason of 10–250 characters.')).toBeInTheDocument()
    expect(affiliateApplicationsService.reject).not.toHaveBeenCalled()
    await user.type(within(dialog).getByRole('textbox', { name: 'Reason' }), ' sufficient reason')
    await user.click(within(dialog).getByRole('button', { name: 'Reject application' }))
    await waitFor(() => expect(affiliateApplicationsService.show).toHaveBeenCalledTimes(2))
    expect(affiliateApplicationsService.reject).toHaveBeenCalledTimes(1)
    expect(state.error).toHaveBeenCalledWith('Already decided')
  })
  it('rereads an ambiguous approval, retains the draft and blocks another submit', async () => {
    vi.mocked(affiliateApplicationsService.approve).mockRejectedValue({ isAxiosError: true, response: { status: 500 } })
    const user = userEvent.setup()
    mount()
    await user.click(await screen.findByRole('button', { name: 'Approve application' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Approve application' }))
    await waitFor(() => expect(affiliateApplicationsService.show).toHaveBeenCalledTimes(2))
    expect(within(dialog).getByRole('button', { name: 'Approve application' })).toBeDisabled()
    expect(within(dialog).getByRole('textbox')).toHaveValue('CODE1')
    expect(within(dialog).getByRole('alert')).toHaveTextContent('application decision result is uncertain')
    expect(affiliateApplicationsService.approve).toHaveBeenCalledTimes(1)
  })
  it('hides decisions after a terminal result', async () => {
    vi.mocked(affiliateApplicationsService.show).mockResolvedValue({
      ...detail,
      status: 'rejected',
      rejection_reason: 'A valid reason',
      decided_at: '2026-11-26',
    })
    mount()
    expect(await screen.findByText('A valid reason')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve application' })).not.toBeInTheDocument()
  })
  it('rereads an ambiguous Reject and retains the locked draft', async () => {
    vi.mocked(affiliateApplicationsService.reject).mockRejectedValue(new Error('timeout'))
    const user = userEvent.setup()
    mount()
    await user.click(await screen.findByRole('button', { name: 'Reject application' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.type(within(dialog).getByRole('textbox'), 'Synthetic rejection reason')
    await user.click(within(dialog).getByRole('button', { name: 'Reject application' }))
    await waitFor(() => expect(affiliateApplicationsService.show).toHaveBeenCalledTimes(2))
    expect(within(dialog).getByRole('button', { name: 'Reject application' })).toBeDisabled()
    expect(within(dialog).getByRole('textbox')).toHaveValue('Synthetic rejection reason')
    expect(within(dialog).getByRole('alert')).toHaveTextContent('application decision result is uncertain')
    expect(affiliateApplicationsService.reject).toHaveBeenCalledTimes(1)
  })
  it('shows the payout warning and exact balance with no financial actions', async () => {
    mount('/payouts/1')
    expect(await screen.findByRole('alert')).toHaveTextContent('Refund warning')
    expect(screen.getByText('-0.501 KWD')).toBeInTheDocument()
    expect(screen.getByText('Payout decisions are currently unavailable.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /paid|reject/i })).not.toBeInTheDocument()
  })
  it('keeps full IBAN out of URLs and storage', async () => {
    const before = JSON.stringify(localStorage)
    mount('/payouts')
    expect(await screen.findAllByText('SYNTHETIC-IBAN')).toHaveLength(2)
    expect(JSON.stringify(localStorage)).toBe(before)
    screen.getAllByRole('link').forEach((link) => expect(link.getAttribute('href')).not.toContain('IBAN'))
  })
  it('suppresses payout fetches and cached banking data with unknown access', () => {
    state.payout = false
    const client = new QueryClient()
    client.setQueryData(['affiliates', 'payouts', ''], {
      pages: [{ items: [{ iban: 'SYNTHETIC-IBAN' }], paginate, extra: null }],
      pageParams: [1],
    })
    mount('/payouts', client)
    expect(affiliatePayoutsService.list).not.toHaveBeenCalled()
    expect(screen.queryByText('SYNTHETIC-IBAN')).not.toBeInTheDocument()
  })
  it('suppresses application queries for unknown access', () => {
    state.enabled = false
    mount('/apps')
    expect(affiliateApplicationsService.list).not.toHaveBeenCalled()
  })
  it('supports Arabic/RTL application reading', async () => {
    await i18n.changeLanguage('ar')
    mount('/apps')
    expect(await screen.findAllByText('Synthetic applicant')).toHaveLength(2)
    expect(document.documentElement).toHaveAttribute('dir', 'rtl')
  })
})
