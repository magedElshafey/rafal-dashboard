import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import '@/config/i18'
import i18n from '@/config/i18'
import { normalizeProductListItem, productsService } from '@/modules/products/api/products.service'
import { DashboardCountry } from '@/modules/countries/dashboard-country'
import type { Country } from '@/modules/countries/country-contract'
import { laravelCountriesService, type LaravelCountry } from '@/modules/countries/laravel-countries.service'
import { productsKeys } from '@/modules/products/queries/products.keys'
import type { ProductListItem, ProductsFilters, RawProductListItem } from '@/modules/products/types/product.types'

import ProductsPage from './ProductsPage'

const rawProduct = (id: number, overrides: Partial<RawProductListItem> = {}): RawProductListItem => ({
  id,
  category_id: 4,
  sku: `RFL-${id}`,
  name: { ar: `منتج ${id}`, en: `Product ${id}` },
  slug: `product-${id}`,
  base_price: `${id}.50`,
  discount_percentage: null,
  discount_end_at: null,
  is_personalizable: false,
  is_new_arrival: false,
  is_active: true,
  sort_order: id,
  simulated_viewers_count: 10,
  simulated_orders_count: 2,
  variants: [],
  images: [],
  created_at: '2026-09-20T10:00:00+00:00',
  updated_at: '2026-09-20T10:00:00+00:00',
  ...overrides,
})

let productItems: ProductListItem[] = []

function seedProducts(items: RawProductListItem[]) {
  productItems = items.map(normalizeProductListItem)
}

async function listFixture(_filters: ProductsFilters, page: number) {
  const perPage = 15
  const pageItems = productItems.slice((page - 1) * perPage, page * perPage)
  const totalPages = Math.max(1, Math.ceil(productItems.length / perPage))
  return {
    items: pageItems,
    paginate: {
      current_page: page,
      total_pages: totalPages,
      per_page: perPage,
      total: productItems.length,
      count: pageItems.length,
      next_page_url: page < totalPages ? String(page + 1) : null,
      prev_page_url: page > 1 ? String(page - 1) : null,
    },
    extra: null,
  }
}

function installServiceFixtures() {
  vi.spyOn(productsService, 'list').mockImplementation(listFixture)
  vi.spyOn(productsService, 'delete').mockImplementation(async (id) => {
    productItems = productItems.filter((product) => product.id !== id)
    return { success: true, message: 'deleted' }
  })
}

function renderPage(initialEntry = '/dashboard/products') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/dashboard/products" element={<ProductsPage />} />
          <Route path="/dashboard/products/new" element={<p>Product Create destination</p>} />
          <Route path="/dashboard/products/:id/edit" element={<p>Product Edit destination</p>} />
          <Route path="/dashboard/products/:id" element={<p>Product View destination</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

describe('ProductsPage', () => {
  it('keeps the skeleton until country and products resolve, retains same-country data on refetch, and isolates a country switch', async () => {
    const sa: Country = {
      code: 'SA',
      name: { ar: 'السعودية', en: 'Saudi Arabia' },
      currency: 'SAR',
      currency_decimals: 2,
      dial_code: '966',
      status: 'live',
      is_main: true,
      vat_rate: null,
      languages: ['ar', 'en'],
    }
    const ae: Country = { ...sa, code: 'AE', name: { ar: 'الإمارات', en: 'UAE' }, currency: 'AED', is_main: false }
    const countryDirectory = [
      { id: 1, code: 'SA', currency: { code: 'SAR', decimals: 2 } },
      { id: 2, code: 'AE', currency: { code: 'AED', decimals: 2 } },
    ] as LaravelCountry[]
    const page = (items: ProductListItem[]) => ({
      items,
      paginate: {
        current_page: 1,
        total_pages: 1,
        per_page: 15,
        total: items.length,
        count: items.length,
        next_page_url: null,
        prev_page_url: null,
      },
      extra: null,
    })
    const delayed = <T,>() => {
      let resolve!: (value: T) => void
      const promise = new Promise<T>((done) => {
        resolve = done
      })
      return { promise, resolve }
    }
    const countryRequest = delayed<LaravelCountry[]>()
    const saInitial = delayed<ReturnType<typeof page>>()
    const saRefresh = delayed<ReturnType<typeof page>>()
    const aeInitial = delayed<ReturnType<typeof page>>()
    vi.spyOn(laravelCountriesService, 'list').mockReturnValue(countryRequest.promise)
    let saCalls = 0
    const list = vi.spyOn(productsService, 'list').mockImplementation((_filters, _page, _signal, code, id) => {
      if (code === 'SA' && id === 1) return (saCalls++ === 0 ? saInitial : saRefresh).promise
      if (code === 'AE' && id === 2) return aeInitial.promise
      throw new Error('Unexpected country request')
    })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })
    function CountryPage() {
      const [country, setCountry] = useState(sa)
      return (
        <DashboardCountry.Provider value={country}>
          <button type="button" onClick={() => setCountry(ae)}>
            Switch to AE
          </button>
          <ProductsPage />
        </DashboardCountry.Provider>
      )
    }
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/dashboard/products']}>
          <CountryPage />
        </MemoryRouter>
      </QueryClientProvider>
    )
    expect(screen.getByTestId('query-loading-state')).toBeInTheDocument()
    expect(screen.queryByText('No products yet')).not.toBeInTheDocument()
    expect(screen.queryByText(i18n.t('products.total', { count: 0 }))).not.toBeInTheDocument()
    expect(list).not.toHaveBeenCalled()

    await act(async () => countryRequest.resolve(countryDirectory))
    await waitFor(() => expect(list).toHaveBeenCalledWith(expect.anything(), 1, expect.anything(), 'SA', 1))
    expect(screen.getByTestId('query-loading-state')).toBeInTheDocument()
    const saProduct = {
      ...normalizeProductListItem(rawProduct(1)),
      selectedPrice: {
        base_price: '140.00',
        discount_percentage: null,
        currency: { code: 'SAR', decimals: 2 },
      },
    }
    await act(async () => saInitial.resolve(page([saProduct])))
    expect(await screen.findAllByText('140.00 SAR')).toHaveLength(2)

    void queryClient.invalidateQueries({ queryKey: productsKeys.countryLists('SA') })
    await waitFor(() => expect(saCalls).toBe(2))
    expect(screen.getAllByText('140.00 SAR')).toHaveLength(2)
    expect(screen.queryByText('No products yet')).not.toBeInTheDocument()
    await act(async () => saRefresh.resolve(page([saProduct])))

    await userEvent.click(screen.getByRole('button', { name: 'Switch to AE' }))
    expect(screen.getByTestId('query-loading-state')).toBeInTheDocument()
    expect(screen.queryByText('140.00 SAR')).not.toBeInTheDocument()
    expect(screen.queryByText('No products yet')).not.toBeInTheDocument()
    expect(screen.queryByText(i18n.t('products.total', { count: 0 }))).not.toBeInTheDocument()
    await waitFor(() => expect(list).toHaveBeenCalledWith(expect.anything(), 1, expect.anything(), 'AE', 2))
    await act(async () => aeInitial.resolve(page([])))
    expect(await screen.findByText('No products yet')).toBeInTheDocument()
    expect(screen.getByText(i18n.t('products.total', { count: 0 }))).toBeInTheDocument()
  })
  it.each(['en', 'ar'])(
    'exposes full long values on keyboard focus in %s without removing columns',
    async (language) => {
      await i18n.changeLanguage(language)
      const name = (language === 'ar' ? 'منتج طويل للاختبار ' : 'Long product for testing ').repeat(20).trim()
      const sku = 'RFL-'.repeat(100)
      seedProducts([rawProduct(1, { name: { en: name, ar: name }, sku })])
      const user = userEvent.setup()
      renderPage()
      const table = await screen.findByRole('table', { name: i18n.t('products.listTitle') })
      expect(within(table).getAllByRole('columnheader')).toHaveLength(9)
      expect(table).toHaveAttribute('tabindex', '0')
      expect(table).toHaveClass('table-fixed', 'min-w-[85rem]')
      expect(table.parentElement).toHaveAttribute('data-slot', 'table-container')
      expect(table.parentElement).toHaveClass('overflow-x-auto')
      const nameTrigger = within(table).getByText(name)
      const skuTrigger = within(table).getByText(sku)
      expect(nameTrigger).toHaveClass('line-clamp-2')
      expect(skuTrigger).toHaveClass('truncate')
      expect(skuTrigger).toHaveAttribute('dir', 'ltr')
      act(() => nameTrigger.focus())
      expect(await screen.findByRole('tooltip')).toHaveTextContent(name)
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument())
      await user.tab()
      expect(skuTrigger).toHaveFocus()
      expect(await screen.findByRole('tooltip')).toHaveTextContent(sku)
      await user.keyboard('{Escape}')
      await user.tab()
      expect(within(table).getByRole('button', { name: i18n.t('products.actions.forProduct', { name }) })).toHaveFocus()
    }
  )

  it('keeps the existing table and column sizing contract when a long later page arrives', async () => {
    seedProducts(
      Array.from({ length: 16 }, (_, index) =>
        rawProduct(
          index + 1,
          index === 15
            ? {
                name: { en: 'Long later product '.repeat(30), ar: 'منتج طويل '.repeat(30) },
                sku: 'SKU'.repeat(200),
              }
            : {}
        )
      )
    )
    let releasePage: (() => void) | undefined
    const pendingPage = new Promise<void>((resolve) => {
      releasePage = resolve
    })
    vi.mocked(productsService.list).mockImplementation(async (filters, page) => {
      if (page === 2) await pendingPage
      return listFixture(filters, page)
    })
    renderPage()
    const table = await screen.findByRole('table')
    const headers = within(table).getAllByRole('columnheader')
    const sizing = headers.map((header) => header.className)
    await act(async () => {
      releasePage?.()
    })
    await waitFor(() => expect(within(table).getAllByRole('row')).toHaveLength(17))
    expect(screen.getByRole('table')).toBe(table)
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.className)
    ).toEqual(sizing)
    expect(within(table).getByText('SKU'.repeat(200))).toHaveAttribute('tabindex', '0')
  })

  it.each(['en', 'ar'])(
    'opens View from the accessible %s actions menu and preserves Edit/Delete',
    async (language) => {
      await i18n.changeLanguage(language)
      seedProducts([rawProduct(4)])
      const user = userEvent.setup()
      renderPage()
      const name = language === 'ar' ? 'منتج 4' : 'Product 4'
      await user.click(
        (await screen.findAllByRole('button', { name: i18n.t('products.actions.forProduct', { name }) }))[0]
      )
      expect(screen.getByRole('menuitem', { name: i18n.t('products.actions.editNamed', { name }) })).toBeInTheDocument()
      expect(
        screen.getByRole('menuitem', { name: i18n.t('products.actions.deleteNamed', { name }) })
      ).toBeInTheDocument()
      await user.click(screen.getByRole('menuitem', { name: i18n.t('products.actions.viewNamed', { name }) }))
      expect(await screen.findByText('Product View destination')).toBeInTheDocument()
    }
  )
  beforeEach(async () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    )
    vi.restoreAllMocks()
    seedProducts([])
    installServiceFixtures()
    await i18n.changeLanguage('en')
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('renders the complete localized Index in desktop and mobile representations', async () => {
    seedProducts([
      rawProduct(1, {
        sku: 'RFL-DISCOUNTED',
        name: { ar: 'منتج مخفض', en: 'Discounted Product' },
        base_price: '250.50',
        discount_percentage: '15',
        is_new_arrival: true,
        variants: [{}, {}],
        images: [{ id: 42, url: 'https://example.test/product.jpg' }],
        sort_order: 7,
      }),
      rawProduct(2, {
        sku: 'RFL-FALLBACK',
        name: { ar: 'اسم عربي بديل', en: '' },
        is_active: false,
        images: [],
      }),
    ])

    renderPage()

    expect(screen.getByTestId('query-loading-state')).toBeInTheDocument()
    expect(document.querySelectorAll('[data-slot="skeleton"].size-14').length).toBeGreaterThan(0)
    expect(await screen.findAllByText('Discounted Product')).toHaveLength(2)
    expect(screen.getAllByText('اسم عربي بديل')).toHaveLength(2)
    expect(screen.getAllByText('RFL-DISCOUNTED')).toHaveLength(2)
    expect(screen.getAllByText('RFL-DISCOUNTED').every((node) => node.getAttribute('dir') === 'ltr')).toBe(true)
    expect(screen.getAllByText('250.5')).toHaveLength(2)
    expect(screen.getAllByText('15%')).toHaveLength(2)
    expect(screen.getAllByText('2 variants')).toHaveLength(2)
    expect(
      screen.getAllByText('New Arrival').filter((node) => node.getAttribute('data-slot') === 'badge')
    ).toHaveLength(2)
    expect(screen.getAllByText('Active')).toHaveLength(2)
    expect(screen.getAllByText('Inactive')).toHaveLength(2)
    expect(screen.getAllByText('7')).toHaveLength(2)
    expect(document.querySelector('[data-slot="responsive-data-desktop"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="responsive-data-mobile-cards"]')).toBeInTheDocument()

    const loadedImage = screen.getAllByRole('img', { name: 'Image of Discounted Product' })[0]
    expect(loadedImage).toHaveAttribute('src', 'https://example.test/product.jpg')
    expect(loadedImage).not.toHaveAttribute('src', '[object Object]')
    fireEvent.error(loadedImage)
    expect(screen.getAllByRole('img', { name: 'No product image' }).length).toBeGreaterThanOrEqual(3)
    expect(screen.getAllByRole('img', { name: 'No product image' })[0]).toHaveClass('bg-muted', 'text-muted-foreground')

    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Filter' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Create Product' })).toHaveAttribute('href', '/dashboard/products/new')
    expect(screen.getAllByRole('button', { name: 'Actions for Discounted Product' })).toHaveLength(2)
  })

  it('shows a safe initial error and retries into the empty state', async () => {
    seedProducts([])
    const originalList = listFixture
    vi.spyOn(productsService, 'list')
      .mockRejectedValueOnce(new Error('unsafe backend stack detail'))
      .mockImplementation(originalList)
    const user = userEvent.setup()

    renderPage()

    expect(await screen.findByTestId('query-state-loading-error')).toBeInTheDocument()
    expect(screen.queryByText('unsafe backend stack detail')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /try again/i }))
    expect(await screen.findByText('No products yet')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Create Product' })).toHaveLength(2)
  })

  it('renders the localized empty state in Arabic', async () => {
    await i18n.changeLanguage('ar')
    seedProducts([])

    renderPage()

    expect(await screen.findByText('لا توجد منتجات بعد')).toBeInTheDocument()
    expect(screen.getByText('ستظهر المنتجات هنا بعد إنشائها.')).toBeInTheDocument()
  })

  it('keeps loaded products visible when a later page fails and retries that page', async () => {
    seedProducts(Array.from({ length: 16 }, (_, index) => rawProduct(index + 1)))
    const originalList = listFixture
    const list = vi
      .spyOn(productsService, 'list')
      .mockImplementationOnce(originalList)
      .mockRejectedValueOnce(new Error('unsafe second-page detail'))
      .mockImplementation(originalList)
    const user = userEvent.setup()

    renderPage()

    expect(await screen.findAllByText('Product 1')).toHaveLength(2)
    expect(await screen.findByTestId('query-state-refetch-error')).toBeInTheDocument()
    expect(screen.getAllByText('Product 1')).toHaveLength(2)
    expect(screen.queryByText('unsafe second-page detail')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /try again/i }))

    expect(await screen.findAllByText('Product 16')).toHaveLength(2)
    await waitFor(() => expect(list).toHaveBeenCalledTimes(3))
    expect(list.mock.calls.map(([, page]) => page)).toEqual([1, 2, 2])
    expect(list.mock.calls.map(([filters]) => filters)).toEqual([
      expect.objectContaining({ priceMin: null }),
      expect.objectContaining({ priceMin: null }),
      expect.objectContaining({ priceMin: null }),
    ])
  })

  it('restarts pagination on Apply, retains filters on next pages, and resets through the shared wrapper', async () => {
    seedProducts(Array.from({ length: 16 }, (_, index) => rawProduct(index + 1)))
    const list = vi.spyOn(productsService, 'list').mockImplementation(listFixture)
    const user = userEvent.setup()

    renderPage('/dashboard/products?page=4&price_min=10&is_personalizable=0')

    await screen.findAllByText('Product 16')
    await waitFor(() => expect(list.mock.calls.some(([, page]) => page === 2)).toBe(true))
    expect(list.mock.calls.filter(([, page]) => page <= 2).every(([filters]) => filters.priceMin === 10)).toBe(true)
    expect(
      list.mock.calls.filter(([, page]) => page <= 2).every(([filters]) => filters.isPersonalizable === false)
    ).toBe(true)

    await user.click(screen.getByRole('button', { name: 'Filter' }))
    const minimumPrice = await screen.findByRole('spinbutton', { name: 'Minimum price' })
    await user.clear(minimumPrice)
    await user.type(minimumPrice, '20')
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    await waitFor(() =>
      expect(list.mock.calls.some(([filters, page]) => filters.priceMin === 20 && page === 1)).toBe(true)
    )

    await user.click(screen.getByRole('button', { name: 'Filter' }))
    await user.click(screen.getByRole('button', { name: 'Reset' }))
    await waitFor(() =>
      expect(
        list.mock.calls.some(
          ([filters, page]) => page === 1 && filters.priceMin === null && filters.isPersonalizable === null
        )
      ).toBe(true)
    )
  })

  it('does not query draft edits before Apply and commits valid filters on Apply', async () => {
    seedProducts([rawProduct(1)])
    const list = vi.spyOn(productsService, 'list').mockImplementation(listFixture)
    const user = userEvent.setup()

    renderPage()

    await screen.findAllByText('Product 1')
    const appliedRequestCount = list.mock.calls.length
    await user.click(screen.getByRole('button', { name: 'Filter' }))
    await user.type(screen.getByRole('spinbutton', { name: 'Minimum price' }), '20')
    await waitFor(() => expect(list).toHaveBeenCalledTimes(appliedRequestCount))

    await user.click(screen.getByRole('button', { name: 'Apply' }))
    await waitFor(() =>
      expect(list.mock.calls.some(([filters, page]) => filters.priceMin === 20 && page === 1)).toBe(true)
    )
  })

  it('invalid price range marks only price inputs invalid', async () => {
    const user = userEvent.setup()

    renderPage('/dashboard/products?price_min=20&price_max=10')

    await user.click(screen.getByRole('button', { name: 'Filter' }))
    expect(await screen.findAllByRole('alert')).toHaveLength(1)
    expect(screen.getByRole('spinbutton', { name: 'Minimum price' })).toHaveAttribute(
      'aria-describedby',
      'products-price-range-error'
    )
    expect(screen.getByRole('spinbutton', { name: 'Maximum price' })).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Created from')).toHaveAttribute('aria-invalid', 'false')
    expect(screen.getByLabelText('Created to')).not.toHaveAttribute('aria-describedby')
  })

  it('invalid created range marks only date inputs invalid', async () => {
    const user = userEvent.setup()

    renderPage('/dashboard/products?created_from=2026-10-10&created_to=2026-10-09')

    await user.click(screen.getByRole('button', { name: 'Filter' }))
    expect(await screen.findAllByRole('alert')).toHaveLength(1)
    expect(screen.getByLabelText('Created from')).toHaveAttribute('aria-describedby', 'products-created-range-error')
    expect(screen.getByLabelText('Created to')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('spinbutton', { name: 'Minimum price' })).toHaveAttribute('aria-invalid', 'false')
    expect(screen.getByRole('spinbutton', { name: 'Maximum price' })).not.toHaveAttribute('aria-describedby')
  })

  it('keeps invalid draft state open and does not issue a Products request on Apply', async () => {
    seedProducts([rawProduct(1)])
    const list = vi.spyOn(productsService, 'list').mockImplementation(listFixture)
    const user = userEvent.setup()

    renderPage()

    await screen.findAllByText('Product 1')
    const appliedRequestCount = list.mock.calls.length
    await user.click(screen.getByRole('button', { name: 'Filter' }))
    await user.type(screen.getByRole('spinbutton', { name: 'Minimum price' }), '20')
    await user.type(screen.getByRole('spinbutton', { name: 'Maximum price' }), '10')
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: 'Minimum price' })).toHaveValue(20)
    expect(screen.getByRole('spinbutton', { name: 'Maximum price' })).toHaveValue(10)
    await waitFor(() => expect(list).toHaveBeenCalledTimes(appliedRequestCount))
  })

  it('navigates from Create and responsive Edit actions', async () => {
    seedProducts([rawProduct(1)])
    const user = userEvent.setup()
    renderPage()
    await screen.findAllByText('Product 1')

    await user.click(screen.getByRole('link', { name: 'Create Product' }))

    expect(await screen.findByText('Product Create destination')).toBeInTheDocument()
  })

  it('navigates Edit to the selected dynamic route', async () => {
    seedProducts([rawProduct(4)])
    const user = userEvent.setup()
    renderPage()
    await user.click((await screen.findAllByRole('button', { name: 'Actions for Product 4' }))[0])
    await user.click(await screen.findByRole('menuitem', { name: 'Edit Product 4' }))
    expect(await screen.findByText('Product Edit destination')).toBeInTheDocument()
  })

  it('requires confirmation, protects duplicate Product deletion, and removes on success', async () => {
    seedProducts([rawProduct(8)])
    const remove = vi.spyOn(productsService, 'delete')
    const user = userEvent.setup()
    renderPage()
    await user.click((await screen.findAllByRole('button', { name: 'Actions for Product 8' }))[0])
    await user.click(await screen.findByRole('menuitem', { name: 'Delete Product 8' }))
    expect(remove).not.toHaveBeenCalled()
    const dialog = await screen.findByRole('alertdialog')
    await user.dblClick(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(screen.queryByText('Product 8')).not.toBeInTheDocument()
  })

  it('keeps the Product and confirmation available after a safe Delete failure', async () => {
    seedProducts([rawProduct(9)])
    vi.spyOn(productsService, 'delete').mockRejectedValueOnce(new Error('unsafe delete detail'))
    const user = userEvent.setup()
    renderPage()
    await user.click((await screen.findAllByRole('button', { name: 'Actions for Product 9' }))[0])
    await user.click(await screen.findByRole('menuitem', { name: 'Delete Product 9' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
    expect(screen.getAllByText('Product 9')).toHaveLength(2)
    expect(screen.queryByText('unsafe delete detail')).not.toBeInTheDocument()
  })
})
