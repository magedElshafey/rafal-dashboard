import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import CountryManagementPage from './CountryManagementPage'
import { countryManagementService as service, type ManagedCountry } from './country-management.service'

const ae: ManagedCountry = {
  code: 'AE',
  name: { ar: 'الإمارات', en: 'UAE' },
  currency: 'AED',
  currency_decimals: 2,
  dial_code: '+971',
  status: 'draft',
  is_main: false,
  vat_rate: 5,
  languages: ['ar', 'en'],
  odoo: {
    has_company: true,
    mapping_complete: true,
    vat_registration_number: 'TEST-123',
    vat_inclusive: true,
    warning: null,
  },
}
const warning = {
  eligible_to_launch: true,
  items: [{ code: 'feed', description: 'Feed pending', state: 'fail', severity: 'warning' }],
} as const
const checkpoint = () => ({ ...warning, items: [...warning.items] })

function mount(path = '/dashboard/settings/countries/ae?country=sa', permitted = true) {
  useAuth.setState({
    isAuthenticated: true,
    verifiedRoles: ['Super Admin'],
    effectivePermissions: permitted ? ['countries.manage'] : [],
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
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
  vi.spyOn(service, 'detail').mockResolvedValue(ae)
  vi.spyOn(service, 'checklist').mockResolvedValue(checkpoint())
  vi.spyOn(service, 'transition').mockResolvedValue(undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  useAuth.setState({ isAuthenticated: false, verifiedRoles: null, effectivePermissions: null })
})

it('requires the exact permission even for a verified Super Admin role', () => {
  mount(undefined, false)
  expect(screen.getByRole('alert')).toHaveTextContent('You do not have permission')
  expect(service.detail).not.toHaveBeenCalled()
  expect(service.transition).not.toHaveBeenCalled()
})

it('lists countries globally and excludes duplicates from the supported create choices', async () => {
  const sa = {
    ...ae,
    code: 'SA',
    name: { ar: 'السعودية', en: 'Saudi Arabia' },
    currency: 'SAR',
    status: 'live',
    is_main: true,
  } as const
  vi.spyOn(service, 'list').mockResolvedValue([sa])
  vi.spyOn(service, 'supported').mockResolvedValue([sa, ae])
  const create = vi.spyOn(service, 'create').mockResolvedValue(ae)
  const scroll = Element.prototype.scrollIntoView
  Element.prototype.scrollIntoView = vi.fn()
  try {
    mount('/dashboard/settings/countries?country=ae')
    expect(await screen.findByText('السعودية')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Add country' }))
    const dialog = within(screen.getByRole('dialog'))
    fireEvent.keyDown(await dialog.findByRole('combobox'), { key: 'ArrowDown' })
    const option = await screen.findByRole('option', { name: /الإمارات/ })
    expect(screen.queryByRole('option', { name: /السعودية/ })).not.toBeInTheDocument()
    option.focus()
    fireEvent.keyDown(option, { key: 'Enter' })
    fireEvent.click(dialog.getByRole('button', { name: 'Add country' }))
    await waitFor(() => expect(create).toHaveBeenCalledExactlyOnceWith('AE'))
  } finally {
    Element.prototype.scrollIntoView = scroll
  }
})

it('shows read-only VAT and launches despite a feed warning, then refreshes country data', async () => {
  mount()
  expect(await screen.findByText('TEST-123')).toBeVisible()
  expect(screen.getByText('5% · VAT-inclusive')).toBeVisible()
  expect(screen.getByText('Product feed')).toBeVisible()
  expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument()
  const button = screen.getByRole('button', { name: 'Launch store' })
  expect(button).toBeEnabled()
  fireEvent.click(button)
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Launch store' }))
  await waitFor(() => expect(service.transition).toHaveBeenCalledWith('AE', 'launch', ''))
  await waitFor(() => expect(service.detail).toHaveBeenCalledTimes(2))
  expect(service.checklist).toHaveBeenCalledTimes(2)
})

it('uses asset flags and the shared View action to open country details', async () => {
  vi.spyOn(service, 'list').mockResolvedValue([ae])
  mount('/dashboard/settings/countries?country=sa')
  const flag = await screen.findByRole('img', { name: ae.name.ar })
  expect(flag).toHaveAttribute('src', expect.stringContaining('ae.svg'))
  fireEvent.click(
    screen.getByRole('button', { name: i18n.t('dashboard.countryManagement.viewNamed', { name: ae.name.ar }) })
  )
  expect(await screen.findByText('TEST-123')).toBeVisible()
  expect(service.detail).toHaveBeenCalledWith('AE', expect.any(AbortSignal))
})

it('blocks unmapped Odoo and leaves both VAT values unavailable', async () => {
  vi.mocked(service.detail).mockResolvedValue({
    ...ae,
    odoo: { ...ae.odoo, has_company: false, mapping_complete: false },
  })
  mount()
  expect(await screen.findByText('No Odoo company exists for this country')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Launch store' })).toBeDisabled()
  expect(screen.queryByText('TEST-123')).not.toBeInTheDocument()
  expect(screen.queryByText('5% · VAT-inclusive')).not.toBeInTheDocument()
})

it('prevents pausing the main store', async () => {
  vi.mocked(service.detail).mockResolvedValue({ ...ae, code: 'SA', status: 'live', is_main: true })
  mount('/dashboard/settings/countries/sa?country=sa')
  expect(await screen.findByText('TEST-123')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Pause store' })).not.toBeInTheDocument()
})

it('validates and sends the pause reason to the target country', async () => {
  vi.mocked(service.detail).mockResolvedValue({ ...ae, status: 'live' })
  mount()
  fireEvent.click(await screen.findByRole('button', { name: 'Pause store' }))
  const dialog = within(screen.getByRole('dialog'))
  const reason = dialog.getByRole('textbox', { name: 'Pause reason' })
  fireEvent.change(reason, { target: { value: 'Short' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Pause store' }))
  expect(await dialog.findByText('Enter a reason between 10 and 250 characters.')).toBeVisible()
  expect(service.transition).not.toHaveBeenCalled()
  fireEvent.change(reason, { target: { value: 'Planned maintenance' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Pause store' }))
  await waitFor(() => expect(service.transition).toHaveBeenCalledWith('AE', 'pause', 'Planned maintenance'))
})

it.each(['session', 'permission'])('does not refresh after pending launch loses its %s', async (change) => {
  let finish!: () => void
  vi.mocked(service.transition).mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve
      })
  )
  const { client } = mount()
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  fireEvent.click(await screen.findByRole('button', { name: 'Launch store' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Launch store' }))
  await waitFor(() => expect(service.transition).toHaveBeenCalledTimes(1))
  await act(async () => {
    useAuth.setState(
      change === 'session' ? { sessionVersion: useAuth.getState().sessionVersion + 1 } : { effectivePermissions: [] }
    )
    finish()
  })
  expect(invalidate).not.toHaveBeenCalled()
})
