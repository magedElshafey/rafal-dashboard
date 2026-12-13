import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import type { Country } from '@/modules/countries/country-contract'
import { productMarketsService as service, type MarketOffer } from '../api/product-markets.service'
import { buildProductCreatePayload, createEmptyProductCreateFormValues } from '../utils/product-create.utils'
import { serializeProductCreate } from '../api/products.service'
import { readProductsFilters, serializeProductsFilters } from '../utils/product-filters'
import { productsKeys } from '../queries/products.keys'
import { offerMoney, ProductCountryMarkets, selectedAvailability } from './ProductCountryMarkets'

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
  status: 'draft',
  is_main: false,
}
const offers: MarketOffer[] = [
  {
    country: sa,
    variant_id: null,
    variant_sku: null,
    state: 'available',
    odoo_net_price: '140.00',
    regular_price: '161.00',
    sale_price: null,
    sale_expires_at: null,
    synced_at: null,
  },
  {
    country: ae,
    variant_id: 7,
    variant_sku: 'TEST-AE',
    state: 'available',
    odoo_net_price: '150.00',
    regular_price: '157.50',
    sale_price: null,
    sale_expires_at: null,
    synced_at: null,
  },
]

beforeEach(async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  await i18n.changeLanguage('en')
  useAuth.setState({
    isAuthenticated: true,
    countryProfile: {
      country_access: { mode: 'all' },
      assigned_countries: [sa, ae],
      default_country_code: 'SA',
    },
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  useAuth.setState({ isAuthenticated: false, countryProfile: null })
})

it('serializes country prices in aggregate create and omits legacy fields', () => {
  expect(selectedAvailability({ allCountries: false, countryCodes: [] })).toBeNull()
  const values = {
    ...createEmptyProductCreateFormValues(),
    categoryId: 2,
    maxCartItemQuantity: 1,
    basePrice: 100,
    prices: [
      {
        country_id: 1,
        base_price: '100.00',
        discount_percentage: null,
        discount_end_at: null,
        personalization_fee: null,
      },
    ],
    images: { files: [new File(['image'], 'test.png', { type: 'image/png' })], remote: [], removedExistingIds: [] },
  }
  const allBody = serializeProductCreate(buildProductCreatePayload(values))
  expect(allBody.get('prices[0][country_id]')).toBe('1')
  expect(allBody.get('prices[0][base_price]')).toBe('100.00')
  expect(allBody.has('availability[country_codes][]')).toBe(false)
  expect(allBody.has('base_price')).toBe(false)
  expect(serializeProductCreate(buildProductCreatePayload(values)).getAll('availability[country_codes][]')).toEqual([])
  expect(serializeProductCreate(buildProductCreatePayload(values)).has('base_price')).toBe(false)
})

it('renders independent prices and updates only the chosen AE variant offer', async () => {
  vi.spyOn(service, 'availability').mockResolvedValue({ mode: 'all' })
  const pricing = vi
    .spyOn(service, 'pricing')
    .mockResolvedValue([
      ...offers,
      { ...offers[1], variant_id: 8, state: 'missing_price', regular_price: null },
      { ...offers[1], variant_id: 9, state: 'unsupported_rule', regular_price: null },
    ])
  const sale = vi.spyOn(service, 'sale').mockResolvedValue(undefined)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  render(
    <QueryClientProvider client={client}>
      <ProductCountryMarkets id={55} editing />
    </QueryClientProvider>
  )
  const table = within(await screen.findByRole('table', { name: 'Prices by country' }))
  expect(table.getByText(offerMoney('161.00', 'SAR', 2), { normalizer: (text) => text })).toBeVisible()
  expect(table.getByText(offerMoney('157.50', 'AED', 2), { normalizer: (text) => text })).toBeVisible()
  expect(table.getByText('Missing price')).toBeVisible()
  expect(table.getByText('Unsupported rule')).toBeVisible()
  fireEvent.click(table.getAllByRole('button', { name: 'Discount' })[1])
  const dialog = within(screen.getByRole('dialog'))
  fireEvent.change(dialog.getByRole('textbox', { name: 'Sale price (AED)' }), { target: { value: '160.00' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Save Changes' }))
  expect(
    await dialog.findByText('Enter a valid price below the regular price with the allowed precision.')
  ).toBeVisible()
  expect(sale).not.toHaveBeenCalled()
  fireEvent.change(dialog.getByRole('textbox', { name: 'Sale price (AED)' }), { target: { value: '150.00' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Save Changes' }))
  await waitFor(() => expect(sale).toHaveBeenCalledWith(55, 7, 'AE', { sale_price: '150.00', sale_expires_at: null }))
  await waitFor(() => expect(pricing).toHaveBeenCalledTimes(2))
  expect(invalidate).toHaveBeenCalledWith({ queryKey: productsKeys.countryLists('AE') })
  expect(invalidate).not.toHaveBeenCalledWith({ queryKey: productsKeys.countryLists('SA') })
})

it('ignores the obsolete missing-price filter and partitions country list queries', () => {
  const filters = readProductsFilters({ missing_price: '1' })
  expect(serializeProductsFilters(filters)).toEqual({})
  expect(productsKeys.countryList('AE', filters)).not.toEqual(productsKeys.countryList('SA', filters))
  expect(productsKeys.detail(55)).toEqual(['products', 'detail', 55])
})

it('does not reconcile a pending sale after its country assignment is revoked', async () => {
  vi.spyOn(service, 'availability').mockResolvedValue({ mode: 'all' })
  vi.spyOn(service, 'pricing').mockResolvedValue(offers)
  let finish!: () => void
  const sale = vi.spyOn(service, 'sale').mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve
      })
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  render(
    <QueryClientProvider client={client}>
      <ProductCountryMarkets id={55} editing />
    </QueryClientProvider>
  )
  const table = within(await screen.findByRole('table', { name: 'Prices by country' }))
  fireEvent.click(table.getAllByRole('button', { name: 'Discount' })[1])
  const dialog = within(screen.getByRole('dialog'))
  fireEvent.change(dialog.getByRole('textbox', { name: 'Sale price (AED)' }), { target: { value: '150.00' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Save Changes' }))
  await waitFor(() => expect(sale).toHaveBeenCalledTimes(1))
  await act(async () => {
    useAuth.setState({
      countryProfile: {
        country_access: { mode: 'specific', country_codes: ['SA'] },
        assigned_countries: [sa],
        default_country_code: 'SA',
      },
    })
    finish()
  })
  expect(invalidate).not.toHaveBeenCalled()
})
