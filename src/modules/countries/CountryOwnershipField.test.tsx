import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { laravelCountriesService, type LaravelCountry } from './laravel-countries.service'
import { DashboardCountry } from './dashboard-country'
import type { Country } from './country-contract'
import { CountryOwnershipField } from './CountryOwnershipField'

const sa = { code: 'SA', name: { ar: 'السعودية', en: 'Saudi Arabia' } } as Country
const countries = [
  { id: 1, code: 'SA', name: sa.name, currency: { code: 'SAR', symbol: 'ر.س', decimals: 2 } } as LaravelCountry,
]

function Editor() {
  const methods = useForm<{ countryId: number | null }>({ defaultValues: { countryId: null } })
  const countryId = useWatch({ control: methods.control, name: 'countryId' })
  return (
    <FormProvider {...methods}>
      <CountryOwnershipField defaultToSelected />
      <output>{countryId === null ? 'shared' : countryId}</output>
    </FormProvider>
  )
}

beforeEach(async () => {
  vi.restoreAllMocks()
  vi.spyOn(laravelCountriesService, 'list').mockResolvedValue(countries)
  await i18n.changeLanguage('en')
  HTMLElement.prototype.hasPointerCapture = vi.fn(() => false)
  HTMLElement.prototype.setPointerCapture = vi.fn()
  HTMLElement.prototype.releasePointerCapture = vi.fn()
  Element.prototype.scrollIntoView = vi.fn()
})

it('defaults a new content form to the selected country and keeps an explicit shared choice', async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DashboardCountry.Provider value={sa}>
        <Editor />
      </DashboardCountry.Provider>
    </QueryClientProvider>
  )
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('1'))
  const user = userEvent.setup()
  await user.click(screen.getByRole('combobox', { name: 'Country' }))
  await user.click(await screen.findByRole('option', { name: 'Shared across all countries' }))
  expect(screen.getByRole('status')).toHaveTextContent('shared')
})
