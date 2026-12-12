import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { settingsService } from '@/modules/settings/api/settings.service'
import type { Settings } from '@/modules/settings/types/settings.types'
import SettingsPage from './SettingsPage'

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
