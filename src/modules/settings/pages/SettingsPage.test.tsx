import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { settingsService } from '@/modules/settings/api/settings.service'
import type { Settings } from '@/modules/settings/types/settings.types'
import SettingsPage from './SettingsPage'

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', ResizeObserverMock)

const settings: Settings = {
  maxAddressesPerUser: 10, otpResendCooldownSeconds: 1, guestOrderVerificationMinutes: 30,
  lowStockThreshold: 5, returnWindowDays: 14,
}

function mount() {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><SettingsPage /></MemoryRouter>
  </QueryClientProvider>)
}

beforeEach(async () => {
  vi.restoreAllMocks()
  await i18n.changeLanguage('en')
  vi.spyOn(settingsService, 'get').mockResolvedValue(settings)
})

it('renders global settings without country-owned controls', async () => {
  mount()
  expect(await screen.findByRole('spinbutton', { name: /Maximum Addresses/ })).toHaveValue(10)
  expect(screen.queryByRole('spinbutton', { name: /VAT Rate/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('switch', { name: 'Free Shipping' })).not.toBeInTheDocument()
  expect(screen.queryByRole('switch', { name: 'Enable Gift Wrap' })).not.toBeInTheDocument()
})

it('submits only changed global settings', async () => {
  const update = vi.spyOn(settingsService, 'update').mockResolvedValue({ ...settings, maxAddressesPerUser: 12 })
  const user = userEvent.setup()
  mount()
  const input = await screen.findByRole('spinbutton', { name: /Maximum Addresses/ })
  await user.clear(input)
  await user.type(input, '12')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save Changes' })).toBeEnabled())
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))
  await waitFor(() => expect(update).toHaveBeenCalledWith({ maxAddressesPerUser: 12 }))
})

it('submits discount disable without erasing persisted percentage or count', async () => {
  const persisted = { ...settings, firstOrdersDiscountEnabled: true, firstOrdersDiscountPercent: 0, firstOrdersDiscountCount: 5 }
  vi.spyOn(settingsService, 'get').mockResolvedValue(persisted)
  const update = vi.spyOn(settingsService, 'update').mockResolvedValue({ ...persisted, firstOrdersDiscountEnabled: false })
  const user = userEvent.setup()
  mount()
  expect(await screen.findByRole('spinbutton', { name: 'Discount Percentage' })).toHaveValue(0)
  expect(screen.getByRole('spinbutton', { name: 'Number of Eligible First Orders' })).toHaveValue(5)
  await user.click(screen.getByRole('checkbox', { name: 'Enable First Orders Discount' }))
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))
  await waitFor(() => expect(update).toHaveBeenCalledWith({ firstOrdersDiscountEnabled: false }))
})

it('uses the documented count default only when the response omits it', async () => {
  mount()
  expect(await screen.findByRole('spinbutton', { name: 'Number of Eligible First Orders' })).toHaveValue(3)
  expect(screen.getByRole('spinbutton', { name: 'Discount Percentage' })).toBeDisabled()
})

it('activates first-orders discount from an older settings response without sending default count or unrelated fields', async () => {
  const updated = { ...settings, firstOrdersDiscountEnabled: true, firstOrdersDiscountPercent: 10, firstOrdersDiscountCount: 3 }
  const update = vi.spyOn(settingsService, 'update').mockResolvedValue(updated)
  const user = userEvent.setup()
  mount()
  const count = await screen.findByRole('spinbutton', { name: 'Number of Eligible First Orders' })
  expect(count).toHaveValue(3)
  const percent = screen.getByRole('spinbutton', { name: 'Discount Percentage' })
  expect(percent).toBeDisabled()
  await user.click(screen.getByRole('checkbox', { name: 'Enable First Orders Discount' }))
  expect(percent).toBeEnabled()
  await user.type(percent, '10')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save Changes' })).toBeEnabled())
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))
  await waitFor(() => expect(update).toHaveBeenCalledWith({ firstOrdersDiscountEnabled: true, firstOrdersDiscountPercent: 10 }))
  expect(count).toHaveValue(3)
})

it('submits changed percentage and count while preserving unrelated settings', async () => {
  const persisted = { ...settings, firstOrdersDiscountEnabled: true, firstOrdersDiscountPercent: 10, firstOrdersDiscountCount: 5 }
  vi.spyOn(settingsService, 'get').mockResolvedValue(persisted)
  const update = vi.spyOn(settingsService, 'update').mockResolvedValue({ ...persisted, firstOrdersDiscountPercent: 0, firstOrdersDiscountCount: 3 })
  const user = userEvent.setup()
  mount()
  const percent = await screen.findByRole('spinbutton', { name: 'Discount Percentage' })
  await user.clear(percent)
  await user.type(percent, '0')
  const count = screen.getByRole('spinbutton', { name: 'Number of Eligible First Orders' })
  await user.clear(count)
  await user.type(count, '3')
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))
  await waitFor(() => expect(update).toHaveBeenCalledWith({ firstOrdersDiscountPercent: 0, firstOrdersDiscountCount: 3 }))
})

it('shows localized read-only commercial values', async () => {
  vi.spyOn(settingsService, 'get').mockResolvedValue({ ...settings, commercialRegistrationNumber: '001234' })
  mount()
  expect(await screen.findByRole('textbox', { name: 'Commercial Registration Number' })).toHaveValue('001234')
  expect(screen.getByRole('textbox', { name: 'Commercial Registration Number' })).toHaveAttribute('readonly')
  expect(screen.getByText('These details are currently available for viewing only.')).toBeInTheDocument()
  await i18n.changeLanguage('ar')
  expect(await screen.findByRole('textbox', { name: 'رقم السجل التجاري' })).toHaveAttribute('readonly')
  expect(screen.getByText('هذه البيانات متاحة للعرض فقط حاليًا.')).toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: 'تفعيل خصم الطلبات الأولى' })).toBeInTheDocument()
})
