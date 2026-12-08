import { afterEach, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import { DashboardCountry } from './dashboard-country'
import type { Country } from './country-contract'
import { ContentCopyDialog } from './ContentCopyDialog'
import { contentCopyService } from './content-copy.service'
import { toast } from 'sonner'
const sa: Country = {
  code: 'SA',
  name: { ar: 'Saudi', en: 'Saudi' },
  currency: 'SAR',
  currency_decimals: 2,
  dial_code: '+966',
  status: 'live',
  is_main: true,
  vat_rate: 15,
  languages: ['ar', 'en'],
}
const ae: Country = { ...sa, code: 'AE', name: { ar: 'Emirates', en: 'Emirates' }, currency: 'AED', is_main: false }
it('keeps draft-copy warnings visible and prevents a second copy submission', async () => {
  await i18n.changeLanguage('en')
  Element.prototype.scrollIntoView = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  useAuth.setState({
    isAuthenticated: true,
    effectivePermissions: ['banners.create'],
    countryProfile: { country_access: { mode: 'all' }, assigned_countries: [sa, ae], default_country_code: 'SA' },
  })
  const copy = vi.spyOn(contentCopyService, 'copy').mockResolvedValue([
    {
      id: 19,
      country_code: 'AE',
      is_published: false,
      warnings: [{ record_id: 19, country_code: 'AE', code: 'linked_product_unavailable' }],
    },
  ])
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DashboardCountry.Provider value={sa}>
        <ContentCopyDialog type="banners" id={9} />
      </DashboardCountry.Provider>
    </QueryClientProvider>
  )
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: i18n.t('dashboard.content.copy') }))
  await user.click(screen.getByRole('button', { name: i18n.t('dashboard.content.targets') }))
  await user.click(screen.getByRole('option', { name: 'Emirates' }))
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('button', { name: i18n.t('dashboard.content.confirmCopy') }))
  expect(await screen.findByText(i18n.t('dashboard.completion.copyWarning', { country: 'Emirates' }))).toBeVisible()
  expect(screen.getByRole('dialog')).toBeVisible()
  expect(screen.getByRole('button', { name: i18n.t('dashboard.content.confirmCopy') })).toBeDisabled()
  expect(copy).toHaveBeenCalledOnce()
})
afterEach(() => {
  vi.restoreAllMocks()
  useAuth.setState({ isAuthenticated: false, countryProfile: null, effectivePermissions: null, verifiedRoles: null })
})
it('requires item permission, confirms assigned targets, and suppresses reconciliation after revocation', async () => {
  await i18n.changeLanguage('en')
  Element.prototype.scrollIntoView = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  const profile = { country_access: { mode: 'all' as const }, assigned_countries: [sa, ae], default_country_code: 'SA' }
  useAuth.setState({
    isAuthenticated: true,
    verifiedRoles: ['Super Admin'],
    effectivePermissions: ['translations.manage'],
    countryProfile: profile,
  })
  let finish!: (value: Awaited<ReturnType<typeof contentCopyService.copy>>) => void
  const copy = vi.spyOn(contentCopyService, 'copy').mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const client = new QueryClient()
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  render(
    <QueryClientProvider client={client}>
      <DashboardCountry.Provider value={sa}>
        <ContentCopyDialog type="banners" id={9} />
      </DashboardCountry.Provider>
    </QueryClientProvider>
  )
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  act(() => useAuth.setState({ effectivePermissions: ['banners.create'] }))
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: i18n.t('dashboard.content.copy') }))
  expect(copy).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: i18n.t('dashboard.content.targets') }))
  expect(screen.queryByRole('option', { name: 'Saudi' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('option', { name: 'Emirates' }))
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('button', { name: i18n.t('dashboard.content.confirmCopy') }))
  await waitFor(() => expect(copy).toHaveBeenCalledExactlyOnceWith('banners', 9, 'SA', ['AE']))
  await act(async () => {
    useAuth.setState({ countryProfile: { ...profile, assigned_countries: [sa] } })
    finish([{ id: 19, country_code: 'AE', is_published: false }])
  })
  expect(invalidate).not.toHaveBeenCalled()
})

it('suppresses copy success feedback when the session changes during target refresh', async () => {
  await i18n.changeLanguage('en')
  useAuth.setState({
    isAuthenticated: true,
    effectivePermissions: ['banners.create'],
    countryProfile: { country_access: { mode: 'all' }, assigned_countries: [sa, ae], default_country_code: 'SA' },
  })
  vi.spyOn(contentCopyService, 'copy').mockResolvedValue([{ id: 19, country_code: 'AE', is_published: false }])
  const success = vi.spyOn(toast, 'success')
  const client = new QueryClient()
  let finish!: () => void
  const invalidate = vi.spyOn(client, 'invalidateQueries').mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve
      })
  )
  render(
    <QueryClientProvider client={client}>
      <DashboardCountry.Provider value={sa}>
        <ContentCopyDialog type="banners" id={9} />
      </DashboardCountry.Provider>
    </QueryClientProvider>
  )
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: i18n.t('dashboard.content.copy') }))
  await user.click(screen.getByRole('button', { name: i18n.t('dashboard.content.targets') }))
  await user.click(screen.getByRole('option', { name: 'Emirates' }))
  await user.keyboard('{Escape}')
  await user.click(screen.getByRole('button', { name: i18n.t('dashboard.content.confirmCopy') }))
  await waitFor(() => expect(invalidate).toHaveBeenCalled())
  await act(async () => {
    useAuth.setState((state) => ({ sessionVersion: state.sessionVersion + 1 }))
    finish()
  })
  expect(success).not.toHaveBeenCalled()
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})
