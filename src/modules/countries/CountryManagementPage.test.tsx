import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import { canManageCountries } from './country-management-access'
import CountryManagementPage from './CountryManagementPage'
import { dashboardCountryRecordsKey } from './useDashboardCountryRecord'
import { laravelCountriesService as service, type LaravelCountry } from './laravel-countries.service'

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', ResizeObserverMock)

const sa: LaravelCountry = {
  id: 1,
  code: 'SA',
  name: { ar: 'السعودية', en: 'Saudi Arabia' },
  currency_code: 'SAR',
  currency: { code: 'SAR', symbol: 'SAR', decimals: 2 },
  dial_code: '966',
  timezone: 'Asia/Riyadh',
  default_locale: 'ar',
  vat_rate: 15,
  free_shipping_enabled: true,
  cod_enabled: false,
  cod_fee: '0.00',
  cod_max_order_amount: null,
  free_shipping_threshold: '300.00',
  gift_wrap_enabled: true,
  gift_wrap_fee: '15.00',
  affiliate_min_payout: '100.00',
  is_active: true,
  is_default: true,
  sort_order: 0,
}
const ae: LaravelCountry = {
  ...sa,
  id: 2,
  code: 'AE',
  name: { ar: 'الإمارات', en: 'UAE' },
  currency_code: 'AED',
  currency: { code: 'AED', symbol: 'AED', decimals: 2 },
  dial_code: '971',
  timezone: 'Asia/Dubai',
  vat_rate: 5,
  is_default: false,
  sort_order: 1,
}

function mount(path = '/dashboard/settings/countries', permissions = ['countries.view'], roles = ['Staff']) {
  useAuth.setState({ isAuthenticated: true, verifiedRoles: roles, effectivePermissions: permissions })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false } } })
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/dashboard/settings/countries" element={<CountryManagementPage />} />
            <Route path="/dashboard/settings/countries/:code" element={<CountryManagementPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    ),
  }
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  vi.spyOn(service, 'list').mockResolvedValue([sa])
  vi.spyOn(service, 'detail').mockResolvedValue(sa)
})
afterEach(() => {
  vi.restoreAllMocks()
  useAuth.setState({ isAuthenticated: false, verifiedRoles: null, effectivePermissions: null })
})

it('requires countries.view before fetching the directory', () => {
  mount(undefined, ['countries.create'])
  expect(screen.getByRole('alert')).toHaveTextContent('You do not have permission')
  expect(service.list).not.toHaveBeenCalled()
})

it('grants verified Super Admin access without explicit country permissions', async () => {
  expect(
    canManageCountries({
      ...useAuth.getState(),
      isAuthenticated: true,
      verifiedRoles: ['Super Admin'],
      effectivePermissions: [],
    })
  ).toBe(true)
  mount(undefined, [], ['Super Admin'])
  expect(await screen.findByText(sa.name.ar)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add country' })).toBeInTheDocument()
})

it('allows Super Admin updates and deletes without explicit country permissions', async () => {
  vi.mocked(service.detail).mockResolvedValue(ae)
  const update = vi.spyOn(service, 'update').mockResolvedValue({ ...ae, is_active: false })
  const remove = vi.spyOn(service, 'delete').mockResolvedValue()
  const user = userEvent.setup()
  mount('/dashboard/settings/countries/2', [], ['Super Admin'])
  await user.click(await screen.findByRole('checkbox', { name: 'Active' }))
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  await waitFor(() => expect(update).toHaveBeenCalledWith(2, expect.objectContaining({ is_active: false }), ae))
  await user.click(screen.getByRole('button', { name: 'Delete country' }))
  await user.click(screen.getAllByRole('button', { name: 'Delete country' }).at(-1)!)
  await waitFor(() => expect(remove).toHaveBeenCalledWith(2))
})

it('clears a persisted COD maximum while retaining the fee when COD is disabled', async () => {
  const configured = { ...ae, cod_enabled: true, cod_fee: '10.00', cod_max_order_amount: '500.00' }
  vi.mocked(service.detail).mockResolvedValue(configured)
  const update = vi
    .spyOn(service, 'update')
    .mockResolvedValue({ ...configured, cod_enabled: false, cod_max_order_amount: null })
  const user = userEvent.setup()
  mount('/dashboard/settings/countries/2', ['countries.view', 'countries.update'])
  expect(await screen.findByRole('checkbox', { name: 'Cash on delivery enabled' })).toBeChecked()
  const maximum = screen.getByRole('textbox', { name: 'Maximum order amount for cash on delivery' })
  expect(maximum).toHaveValue('500.00')
  await user.click(screen.getByRole('checkbox', { name: 'Cash on delivery enabled' }))
  await user.clear(maximum)
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  await waitFor(() =>
    expect(update).toHaveBeenCalledWith(
      2,
      expect.objectContaining({ cod_enabled: false, cod_fee: '10.00', cod_max_order_amount: null }),
      configured
    )
  )
})

it('keeps unrelated country edits available without submitting unavailable COD configuration', async () => {
  const { cod_enabled: _enabled, cod_fee: _fee, cod_max_order_amount: _maximum, ...withoutCod } = ae
  vi.mocked(service.detail).mockResolvedValue(withoutCod)
  const update = vi.spyOn(service, 'update').mockResolvedValue(withoutCod)
  const user = userEvent.setup()
  mount('/dashboard/settings/countries/2', ['countries.view', 'countries.update'])
  expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('dashboard.countryManagement.codUnavailable'))
  expect(screen.queryByRole('checkbox', { name: 'Cash on delivery enabled' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('checkbox', { name: 'Free shipping enabled' }))
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  await waitFor(() => expect(update).toHaveBeenCalledTimes(1))
  const payload = vi.mocked(update).mock.calls[0][1]
  expect(payload.free_shipping_enabled).toBe(false)
  expect(payload).not.toHaveProperty('cod_enabled')
  expect(payload).not.toHaveProperty('cod_fee')
  expect(payload).not.toHaveProperty('cod_max_order_amount')
})

it.each(['en', 'ar'])('provides localized COD labels and monetary help in %s', async (language) => {
  await i18n.changeLanguage(language)
  vi.mocked(service.detail).mockResolvedValue(ae)
  mount('/dashboard/settings/countries/2', ['countries.view', 'countries.update'])
  expect(await screen.findByRole('textbox', { name: i18n.t('dashboard.countryManagement.codFee') })).toBeInTheDocument()
  expect(screen.getByText(i18n.t('dashboard.countryManagement.codFeeHelp'))).toBeInTheDocument()
  expect(screen.getByText(i18n.t('dashboard.countryManagement.codMaximumHelp'))).toBeInTheDocument()
})

it('lists Laravel countries and only offers create with countries.create', async () => {
  mount()
  expect(await screen.findByText('السعودية')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Add country' })).not.toBeInTheDocument()
})

it('uses numeric detail IDs and protects the default country from deletion', async () => {
  mount('/dashboard/settings/countries/1', ['countries.view', 'countries.update', 'countries.delete'])
  await waitFor(() => expect(service.detail).toHaveBeenCalledWith(1, expect.anything()))
  expect(await screen.findByText('السعودية')).toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: /Currency/ })).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Delete country' })).not.toBeInTheDocument()
})

it('saves an activation change through numeric country update', async () => {
  vi.mocked(service.detail).mockResolvedValue(ae)
  const update = vi.spyOn(service, 'update').mockResolvedValue({ ...ae, is_active: false })
  const user = userEvent.setup()
  mount('/dashboard/settings/countries/2', ['countries.view', 'countries.update'])
  const active = await screen.findByRole('checkbox', { name: 'Active' })
  await user.click(active)
  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  await waitFor(() => expect(update).toHaveBeenCalledWith(2, expect.objectContaining({ is_active: false }), ae))
})

it('offers delete only with countries.delete for a non-default country', async () => {
  vi.mocked(service.detail).mockResolvedValue(ae)
  const remove = vi.spyOn(service, 'delete').mockResolvedValue()
  const user = userEvent.setup()
  mount('/dashboard/settings/countries/2', ['countries.view', 'countries.delete'])
  await user.click(await screen.findByRole('button', { name: 'Delete country' }))
  await user.click(screen.getAllByRole('button', { name: 'Delete country' }).at(-1)!)
  await waitFor(() => expect(remove).toHaveBeenCalledWith(2))
})

it('removes the confirmed deletion from the cached list even when an older read finishes later', async () => {
  vi.mocked(service.list).mockResolvedValueOnce([sa, ae])
  vi.mocked(service.detail).mockResolvedValue(ae)
  const remove = vi.spyOn(service, 'delete').mockResolvedValue()
  const user = userEvent.setup()
  const { client } = mount(undefined, ['countries.view', 'countries.delete'])
  const row = await screen.findByRole('row', { name: new RegExp(ae.name.ar) })
  await user.click(within(row).getByRole('button'))
  await user.click(await screen.findByRole('button', { name: 'Delete country' }))

  let finishRead!: (rows: LaravelCountry[]) => void
  vi.mocked(service.list).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishRead = resolve
      })
  )
  const staleRead = client.refetchQueries({ queryKey: dashboardCountryRecordsKey })
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete country' }))
  expect(remove).toHaveBeenCalledWith(ae.id)
  await screen.findByText(sa.name.ar)
  finishRead([sa, ae])
  await staleRead
  expect(client.getQueryData(dashboardCountryRecordsKey)).toEqual([sa])
  expect(screen.queryByText(ae.name.ar)).not.toBeInTheDocument()
})
