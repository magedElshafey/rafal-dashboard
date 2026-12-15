import { afterEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import TranslationsPage, { translationEditLink } from './TranslationsPage'
import { translationsService } from './translations.service'
const report = {
  success: true as const,
  data: {
    counts: [{ type: 'products' as const, count: 34 }],
    records: [{ id: 4, type: 'products' as const, title: 'Product', country_code: null, missing_fields: ['name.en'] }],
  },
  meta: { current_page: 1, last_page: 4, total: 34 },
}
afterEach(() => {
  vi.restoreAllMocks()
  useAuth.setState({ isAuthenticated: false, effectivePermissions: null, verifiedRoles: null })
})
function mount() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <TranslationsPage />
      </MemoryRouter>
    </QueryClientProvider>
  )
}
it('does not grant a report read from a display role', async () => {
  await i18n.changeLanguage('en')
  useAuth.setState({ isAuthenticated: true, verifiedRoles: ['Super Admin'], effectivePermissions: [] })
  const read = vi.spyOn(translationsService, 'missing')
  mount()
  expect(screen.getByRole('alert')).toBeVisible()
  expect(read).not.toHaveBeenCalled()
})
it('renders server counts, edit links, feed exclusion and server pagination', async () => {
  await i18n.changeLanguage('en')
  useAuth.setState({ isAuthenticated: true, effectivePermissions: ['translations.manage'] })
  const read = vi.spyOn(translationsService, 'missing').mockResolvedValue(report)
  mount()
  expect(await screen.findByText('34')).toBeVisible()
  expect(screen.getByRole('link', { name: i18n.t('dashboard.content.edit') })).toHaveAttribute(
    'href',
    '/dashboard/products/4/edit'
  )
  expect(screen.getByText(i18n.t('dashboard.content.feedExcluded'))).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: i18n.t('dashboard.content.next') }))
  await waitFor(() => expect(read).toHaveBeenLastCalledWith(2, undefined, expect.any(AbortSignal)))
})
it.each([false, true])('keeps announcement rows and checks destination access (%s)', async (canEdit) => {
  useAuth.setState({
    isAuthenticated: true,
    effectivePermissions: canEdit ? ['translations.manage', 'announcements.manage'] : ['translations.manage'],
  })
  vi.spyOn(translationsService, 'missing').mockResolvedValue({
    ...report,
    data: { ...report.data, records: [{ ...report.data.records[0], type: 'announcements', title: 'Holiday notice' }] },
  })
  mount()
  expect(await screen.findByText('Holiday notice')).toBeVisible()
  const edit = screen.queryByRole('link', { name: i18n.t('dashboard.content.edit') })
  if (canEdit) expect(edit).toHaveAttribute('href', '/dashboard/content/announcement')
  else expect(edit).toBeNull()
})
it('keeps country in drawer edit links', () => {
  expect(translationEditLink({ ...report.data.records[0], type: 'coupons', country_code: 'AE' }, 'SA')).toBe(
    '/dashboard/coupons?edit=4&country=ae'
  )
})
