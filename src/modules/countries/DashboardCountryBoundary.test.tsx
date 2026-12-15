import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from '@/store/auth'
import '@/config/i18'
import { DashboardCountryBoundary } from './DashboardCountryBoundary'
import { DashboardTopbar } from '@/modules/dashboard/layout/DashboardTopbar'
import { ThemeProvider } from '@/components/theme/ThemeProvider'
import i18n from '@/config/i18'
import { useCountryLink, useDashboardCountry } from './dashboard-country'
import type { Country, CountryProfile } from './country-contract'
import { rememberCountry } from './country-preference'

const listSelectableCountries = vi.hoisted(() => vi.fn())
vi.mock('./countries.service', () => ({ listSelectableCountries }))

const sa: Country = {
  code: 'SA',
  name: { ar: 'السعودية', en: 'Saudi Arabia' },
  currency: 'SAR',
  currency_decimals: 2,
  dial_code: '+966',
  status: 'live',
  is_main: true,
  vat_rate: null,
  languages: ['ar', 'en'],
}
const ae: Country = {
  ...sa,
  code: 'AE',
  name: { ar: 'الإمارات', en: 'UAE' },
  currency: 'AED',
  status: 'paused',
  is_main: false,
}

function LocationView() {
  const country = useDashboardCountry()
  const { search } = useLocation()
  const link = useCountryLink('/dashboard/roles')
  return (
    <>
      <output>{country?.code}</output>
      <output>{search}</output>
      <a href={link}>Roles</a>
    </>
  )
}

function Workspace() {
  const navigate = useNavigate()
  return (
    <>
      <button onClick={() => navigate(-1)}>Back</button>
      <button onClick={() => navigate(1)}>Forward</button>
      <button onClick={() => navigate('/dashboard/roles')}>Open roles</button>
      <ThemeProvider>
        <DashboardTopbar onOpenNavigation={() => {}} />
      </ThemeProvider>
      <DashboardCountryBoundary>
        <LocationView />
      </DashboardCountryBoundary>
    </>
  )
}

function mount(url: string, profile: CountryProfile) {
  useAuth.setState({ countryProfile: profile, admin: { id: 1, name: 'Staff', email: 'staff@example.test', roles: [] } })
  const client = new QueryClient()
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Workspace />
      </MemoryRouter>
    </QueryClientProvider>
  )
}

const profile: CountryProfile = {
  country_access: { mode: 'all' },
  assigned_countries: [sa, ae],
  default_country_code: 'SA',
}
const scrollIntoView = Element.prototype.scrollIntoView
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
  listSelectableCountries.mockResolvedValue([sa, ae])
})
afterEach(() => {
  Element.prototype.scrollIntoView = scrollIntoView
  useAuth.setState({ countryProfile: null, admin: null })
  sessionStorage.clear()
  localStorage.clear()
})

describe('dashboard country selection', () => {
  it('shows a single market as text and omits the inert notification action', async () => {
    listSelectableCountries.mockResolvedValue([sa])
    mount('/dashboard/orders?country=sa', profile)
    await screen.findByText('SAR')
    expect(screen.getByRole('banner').querySelector('bdi')).toHaveTextContent(/^SA$/)
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.queryByRole('button', { name: i18n.t('dashboard.topbar.notifications') })).toBeNull()
  })
  it('drops the previous warehouse city and page while retaining independent filters', async () => {
    mount('/dashboard/warehouses?country=sa&city_id=9&page=3&sort_dir=asc', profile)
    fireEvent.keyDown(await screen.findByRole('combobox'), { key: 'ArrowDown' })
    const target = await screen.findByRole('option', { name: /AED/ })
    target.focus()
    fireEvent.keyDown(target, { key: 'Enter' })
    expect(await screen.findByText('?country=ae&sort_dir=asc')).toBeInTheDocument()
  })
  it.each(['/dashboard/banners', '/dashboard/coupons', '/dashboard/shipping-methods'])(
    'clears the selected edit record on country switch in %s',
    async (path) => {
      mount(`${path}?country=sa&edit=9&is_active=1`, profile)
      fireEvent.keyDown(await screen.findByRole('combobox'), { key: 'ArrowDown' })
      const target = await screen.findByRole('option', { name: /AED/ })
      target.focus()
      fireEvent.keyDown(target, { key: 'Enter' })
      expect(await screen.findByText('?country=ae&is_active=1')).toBeInTheDocument()
    }
  )
  it('resets operational form values and resource selections on a country switch', async () => {
    useAuth.setState({ countryProfile: profile })
    function Form() {
      const [value, setValue] = useState('')
      const navigate = useNavigate()
      return (
        <>
          <input aria-label="Selected warehouse" value={value} onChange={(event) => setValue(event.target.value)} />
          <button onClick={() => navigate('/dashboard/settings?country=ae')}>Switch country</button>
        </>
      )
    }
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={['/dashboard/settings?country=sa']}>
          <DashboardCountryBoundary>
            <Form />
          </DashboardCountryBoundary>
        </MemoryRouter>
      </QueryClientProvider>
    )
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'SA warehouse 7' } })
    fireEvent.click(screen.getByRole('button', { name: 'Switch country' }))
    expect(screen.getByRole('textbox')).toHaveValue('')
  })
  it('restores the saved preference in a new tab and keeps explicit tab URLs independent', async () => {
    rememberCountry(1, 'AE')
    sessionStorage.clear()
    mount('/dashboard/orders', profile)
    expect(await screen.findByText('?country=ae')).toBeInTheDocument()
    localStorage.setItem('rafal_dashboard_country:1', 'SA')
    expect(screen.getByText('?country=ae')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open roles' }))
    expect(await screen.findByText('?country=ae')).toBeInTheDocument()
  })

  it('resolves the default, preserves filters, and supports switch, navigation and browser history', async () => {
    mount('/dashboard/orders?status=ready', profile)
    expect(await screen.findByText('?status=ready&country=sa')).toBeInTheDocument()
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' })
    const uae = await screen.findByRole('option', { name: /AED/ })
    uae.focus()
    fireEvent.keyDown(uae, { key: 'Enter' })
    expect(await screen.findByText('?status=ready&country=ae')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Roles' })).toHaveAttribute('href', '/dashboard/roles?country=ae')
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByText('?status=ready&country=sa')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Forward' }))
    expect(screen.getByText('?status=ready&country=ae')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open roles' }))
    expect(await screen.findByText('?country=ae')).toBeInTheDocument()
  })

  it('uses the Laravel directory even when historical staff assignments differ', async () => {
    mount('/dashboard/orders?country=ae', {
      ...profile,
      country_access: { mode: 'specific', country_codes: ['SA'] },
    })
    expect(await screen.findByText('?country=ae')).toBeInTheDocument()
    expect(listSelectableCountries).toHaveBeenCalled()
  })

  it('blocks incomplete operational screens while using the public directory', async () => {
    mount('/dashboard/testimonials?country=ae', profile)
    await screen.findByRole('status')
    expect(screen.queryByRole('link', { name: 'Roles' })).not.toBeInTheDocument()
    act(() => useAuth.setState({ countryProfile: { ...profile, assigned_countries: [sa] } }))
    expect(screen.getByRole('combobox')).toBeInTheDocument()
  })
})
