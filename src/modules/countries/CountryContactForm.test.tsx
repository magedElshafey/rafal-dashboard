import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import { CountryContactForm } from './CountryContactForm'
import { countryContactService, type CountryContact } from './country-contact.service'
import type { Country } from './country-contract'
const ae: Country = {
  code: 'AE',
  name: { ar: 'الإمارات', en: 'UAE' },
  currency: 'AED',
  currency_decimals: 2,
  dial_code: '+971',
  status: 'draft',
  is_main: false,
  vat_rate: 5,
  languages: ['ar', 'en'],
}
afterEach(() => {
  vi.restoreAllMocks()
  useAuth.setState({ isAuthenticated: false, countryProfile: null, effectivePermissions: null })
})
it('does not fetch for a display role without the exact permission', () => {
  useAuth.setState({ isAuthenticated: true, verifiedRoles: ['Super Admin'], effectivePermissions: [] })
  const get = vi.spyOn(countryContactService, 'get')
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CountryContactForm code="AE" />
    </QueryClientProvider>
  )
  expect(get).not.toHaveBeenCalled()
})
it('keeps the originating country and suppresses stale-session cache reconciliation', async () => {
  await i18n.changeLanguage('en')
  useAuth.setState({
    isAuthenticated: true,
    effectivePermissions: ['countries.manage'],
    countryProfile: { country_access: { mode: 'all' }, assigned_countries: [ae], default_country_code: 'AE' },
  })
  const initial = { email: 'help@example.test', phone: '+971501234567' }
  vi.spyOn(countryContactService, 'get').mockResolvedValue(initial)
  let finish!: (value: CountryContact) => void
  const update = vi.spyOn(countryContactService, 'update').mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  const origin = useAuth.getState().sessionVersion
  const view = render(
    <QueryClientProvider client={client}>
      <CountryContactForm code="AE" />
    </QueryClientProvider>
  )
  const email = await screen.findByRole('textbox', { name: /Contact email/ })
  const user = userEvent.setup()
  await user.clear(email)
  await user.type(email, 'new@example.test')
  await user.click(screen.getByRole('button', { name: i18n.t('dashboard.content.save') }))
  await waitFor(() => expect(update).toHaveBeenCalledWith('AE', { ...initial, email: 'new@example.test' }))
  view.unmount()
  await act(async () => {
    useAuth.setState({ sessionVersion: origin + 1 })
    finish({ ...initial, email: 'new@example.test' })
  })
  expect(client.getQueryData(['country-contact', 'country', 'AE', origin])).toEqual(initial)
  expect(invalidate).not.toHaveBeenCalled()
})
