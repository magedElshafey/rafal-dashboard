import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import { affiliatesIndexSchema } from '../schemas/affiliate-api.schema'
import { affiliatesKeys } from '../queries/affiliates.keys'
import AffiliatesPage from './AffiliatesPage'

const http = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
vi.mock('../config/affiliate-feature', () => ({
  isAffiliateFeatureEnabled: true,
  isAffiliateQaReadOnly: true,
  isAffiliateSettingsWriteReady: false,
  isAffiliatePayoutFeatureEnabled: false,
  isAffiliatePayoutDecisionReady: false,
}))

// Entirely synthetic records. Exercise the real service/parser/adapter/query/page chain.
const row = {
  id: 901,
  name: '',
  phone: 'synthetic-phone',
  email: 'synthetic.long.email.for.layout.verification@example.test',
  code: 'QA901',
  source: 'application',
  status: 'active',
  created_at: '2026-12-01T00:00:00Z',
  orders_count: 2,
  pending: '12345678901234567890.01',
  approved_unpaid: '-0.50',
  paid: '2.00',
}
const response = {
  success: true,
  message: 'ok',
  data: [
    row,
    { ...row, id: 902, code: 'QA902' },
    { ...row, id: 903, code: 'QA903', name: 'Synthetic staff affiliate', source: 'staff' },
  ],
  meta: {
    current_page: 1,
    last_page: 1,
    per_page: 25,
    total: 3,
    totals: {
      pending: '12345678901234567890.01',
      approved_unpaid: '-1.50',
      paid_this_month: '6.00',
      open_requests: { count: 2, amount: '350.00' },
    },
  },
}
beforeEach(() => {
  http.get.mockReset().mockResolvedValue({ data: response })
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
function Location() {
  const location = useLocation()
  return <output aria-label="location">{location.pathname}</output>
}

it.each(['en', 'ar'])(
  'renders three valid records through HTTP parsing and Query with localized empty-name links in %s',
  async (locale) => {
    await i18n.changeLanguage(locale)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
    render(
      <MemoryRouter>
        <QueryClientProvider client={client}>
          <AffiliatesPage />
          <Location />
        </QueryClientProvider>
      </MemoryRouter>
    )
    for (const id of [901, 902]) {
      const links = await screen.findAllByRole('link', { name: i18n.t('affiliates.unnamed', { id }) })
      expect(links).toHaveLength(2) // desktop and mobile share the same data
      links.forEach((link) => expect(link).toHaveAttribute('href', `/dashboard/affiliates/${id}`))
    }
    expect(screen.getAllByRole('link', { name: 'Synthetic staff affiliate' })).toHaveLength(2)
    expect(screen.queryByTestId('query-state-loading-error')).not.toBeInTheDocument()
    expect(screen.getAllByText('application')).toHaveLength(4)
    expect(screen.getAllByText('-0.50')).toHaveLength(6)
    expect(document.documentElement.dir).toBe(locale === 'ar' ? 'rtl' : 'ltr')
    expect(http.get).toHaveBeenCalledTimes(1)
    const contacts = screen.getAllByRole('link', { name: row.email })
    contacts.forEach((contact) => expect(contact).toHaveAttribute('dir', 'ltr'))
    const desktopEmail = contacts.find((contact) => contact.closest('td'))!
    expect(desktopEmail).toHaveAttribute('title', row.email)
    expect(desktopEmail).toHaveClass('break-all')
    expect(desktopEmail.parentElement).toHaveClass('flex', 'flex-col', 'items-start', 'gap-1')
    expect(desktopEmail.closest('td')).toHaveClass('whitespace-normal', 'align-middle')
    screen.getAllByRole('link', { name: row.phone }).forEach((contact) => expect(contact).toHaveAttribute('dir', 'ltr'))
    expect(client.getQueryData(affiliatesKeys.list())).toMatchObject({
      pages: [
        {
          items: [
            { id: 901, name: '', source: 'application', pending: row.pending, approvedUnpaid: '-0.50' },
            { id: 902, name: '', source: 'application' },
            { id: 903, name: 'Synthetic staff affiliate', source: 'staff' },
          ],
          paginate: { current_page: 1, total_pages: 1, per_page: 25, total: 3, count: 3, next_page_url: null },
          extra: response.meta.totals,
        },
      ],
    })
    const actions = screen.getAllByRole('button', {
      name: i18n.t('affiliates.actions.viewNamed', { name: i18n.t('affiliates.unnamed', { id: 901 }) }),
    })
    expect(actions).toHaveLength(2)
    expect(screen.queryByRole('button', { name: i18n.t('affiliates.actions.create') })).not.toBeInTheDocument()
    actions[0].focus()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByLabelText('location')).toHaveTextContent('/dashboard/affiliates/901')
    client.clear()
  }
)
it('hides list actions and suppresses requests for an unverified session', () => {
  useAuth.setState({ verifiedRoles: null })
  const client = new QueryClient()
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <AffiliatesPage />
      </QueryClientProvider>
    </MemoryRouter>
  )
  expect(http.get).not.toHaveBeenCalled()
  expect(screen.queryByRole('button', { name: /View Details/ })).not.toBeInTheDocument()
})

it('preserves populated response pagination and exact financial strings', () => {
  const parsed = affiliatesIndexSchema.parse({
    ...response,
    meta: { ...response.meta, current_page: 2, last_page: 3, total: 53 },
  })
  expect(parsed.data).toEqual(response.data)
  expect(parsed.meta).toEqual({ ...response.meta, current_page: 2, last_page: 3, total: 53 })
})

it.each([
  { ...response, data: null },
  { ...response, data: [{ ...row, name: null }] },
  { ...response, data: [{ ...row, name: undefined }] },
  { ...response, data: [{ ...row, pending: 10 }] },
  { ...response, meta: { ...response.meta, current_page: 0 } },
])('still rejects malformed required response structures ($data.length)', (invalid) => {
  expect(affiliatesIndexSchema.safeParse(invalid).success).toBe(false)
})
