import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { DashboardCountry } from '@/modules/countries/dashboard-country'
import type { Country } from '@/modules/countries/country-contract'
import { dashboardCountryRecordsKey } from '@/modules/countries/useDashboardCountryRecord'
import type { Banner } from '../types/banner.types'
import { BannerForm } from './BannerForm'

const http = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
const markets = ['SA', 'AE', 'KW'].map((code, i) => ({
  id: i + 1,
  code,
  name: { en: code, ar: code },
  is_active: true,
}))
const banner: Banner = {
  id: 21,
  country_id: null,
  product_id: 3,
  category_id: null,
  position: 'hero',
  placement: 'home',
  title: { en: 'Banner', ar: 'لافتة' },
  platform: 'both',
  is_active: true,
  image_url: '/banner.png',
  starts_at: null,
  ends_at: null,
  link_url: null,
  sort_order: 0,
  created_at: '',
  updated_at: '',
}
const product = {
  id: 3,
  category_id: null,
  name: { en: 'Target', ar: 'المنتج' },
  description: {},
  is_personalizable: false,
  is_new_arrival: false,
  is_active: true,
  sort_order: 0,
  variants: [],
  images: [],
}
beforeEach(async () => {
  http.get.mockReset()
  await i18n.changeLanguage('en')
  Element.prototype.scrollIntoView = vi.fn()
  HTMLElement.prototype.hasPointerCapture = vi.fn(() => false)
  HTMLElement.prototype.setPointerCapture = vi.fn()
  HTMLElement.prototype.releasePointerCapture = vi.fn()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
})

function setup(
  prices: number[] | undefined,
  owner: number | null = null,
  failure = false,
  detailReady?: Promise<void>
) {
  const onSubmit = vi.fn(async () => {})
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(dashboardCountryRecordsKey, markets)
  http.get.mockImplementation(async ({ url }) => {
    if (url === '/dashboard/products')
      return { data: { data: [product], meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 } } }
    if (url !== '/dashboard/products/3' || failure) throw new Error('Unavailable')
    await detailReady
    return { data: { data: { ...product, prices: prices?.map((country_id) => ({ country_id, base_price: '10' })) } } }
  })
  const record = { ...banner, country_id: owner }
  function form(code: string) {
    const country: Country = {
      code,
      name: { ar: code, en: code },
      currency: 'SAR',
      currency_decimals: 2,
      dial_code: '',
      status: 'live',
      is_main: false,
      vat_rate: null,
      languages: ['en'],
    }
    return (
      <QueryClientProvider client={client}>
        <DashboardCountry.Provider value={country}>
          <BannerForm
            formId="eligibility"
            mode="edit"
            banner={record}
            isSubmitting={false}
            onDirtyChange={() => {}}
            onSubmit={onSubmit}
          />
          <button form="eligibility" type="submit">
            Save
          </button>
        </DashboardCountry.Provider>
      </QueryClientProvider>
    )
  }
  const view = render(form('SA'))
  return { onSubmit, header: (code: string) => view.rerender(form(code)), user: userEvent.setup() }
}

it('targets the owner independently of the header and revalidates the same product when ownership changes', async () => {
  const { user, header, onSubmit } = setup([1], 3)
  await screen.findByText(/no price in KW/)
  const lists = () =>
    http.get.mock.calls.map(([request]) => request).filter((request) => request.url === '/dashboard/products')
  expect(lists()).toHaveLength(1)
  expect(lists()[0]).toMatchObject({ countryCode: 'KW', query: { country_id: 3 } })
  header('AE')
  expect(lists()).toHaveLength(1)
  await user.click(screen.getByText('Save'))
  expect(onSubmit).not.toHaveBeenCalled()
  await user.click(screen.getByRole('combobox', { name: 'Country' }))
  await user.click(await screen.findByRole('option', { name: /SA/ }))
  await waitFor(() => expect(lists().at(-1)).toMatchObject({ countryCode: 'SA', query: { country_id: 1 } }))
  await user.click(screen.getByText('Save'))
  await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
  expect(onSubmit.mock.calls[0]).toEqual(
    expect.arrayContaining([expect.objectContaining({ product_id: 3, countryId: 1 })])
  )
  expect(http.get.mock.calls.filter(([request]) => request.url === '/dashboard/products/3')).toHaveLength(1)
})

it.each(['en', 'ar'])('warns about incomplete shared coverage in %s and permits an inactive draft', async (lang) => {
  await i18n.changeLanguage(lang)
  const { user, onSubmit } = setup([1])
  const warning = await screen.findByText(/AE, KW/)
  expect(warning).toHaveTextContent(lang === 'ar' ? 'لا يوجد سعر' : 'no price')
  await user.click(screen.getByText('Save'))
  expect(onSubmit).not.toHaveBeenCalled()
  await user.click(screen.getByRole('checkbox', { name: i18n.t('banners.fields.active') }))
  await user.click(screen.getByText('Save'))
  await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
})

it('allows an active shared banner with complete coverage', async () => {
  let finish!: () => void
  const detailReady = new Promise<void>((resolve) => {
    finish = resolve
  })
  const { user, onSubmit } = setup([1, 2, 3], null, false, detailReady)
  await screen.findByText(/availability is unverified/)
  await user.click(screen.getByText('Save'))
  expect(onSubmit).not.toHaveBeenCalled()
  finish()
  await waitFor(() => expect(screen.queryByText(/availability is unverified/)).toBeNull())
  await user.click(screen.getByText('Save'))
  await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
})

it.each([false, true])('keeps missing detail prices or a failed request unresolved (failure %s)', async (failure) => {
  const { user, onSubmit } = setup(undefined, null, failure)
  await screen.findByText(/availability is unverified/)
  await user.click(screen.getByText('Save'))
  expect(onSubmit).not.toHaveBeenCalled()
  expect(screen.queryByText(/no price in/)).toBeNull()
})

it('keeps an unknown owner unresolved without querying products for the header or the global list', async () => {
  const { user, onSubmit } = setup([1], 99)
  await screen.findByText(/availability is unverified/)
  await user.click(screen.getByText('Save'))
  expect(onSubmit).not.toHaveBeenCalled()
  expect(http.get.mock.calls.some(([request]) => request.url === '/dashboard/products')).toBe(false)
})
