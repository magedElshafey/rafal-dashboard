import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import '@/config/i18'
import i18n from '@/config/i18'
import { productMediaService } from '@/modules/products/api/product-media.service'
import { productVariantStocksService } from '@/modules/products/api/product-variant-stocks.service'
import { productVariantsService } from '@/modules/products/api/product-variants.service'
import { productsService } from '@/modules/products/api/products.service'
import { ProductVariantsSection } from '@/modules/products/components/ProductVariantsSection'
import { productsKeys } from '@/modules/products/queries/products.keys'
import type { ProductDetail } from '@/modules/products/types/product.types'
import { warehousesService } from '@/modules/warehouses/api/warehouses.service'
import { laravelCountriesService, type LaravelCountry } from '@/modules/countries/laravel-countries.service'
import { DashboardCountry } from '@/modules/countries/dashboard-country'
import type { Country } from '@/modules/countries/country-contract'
import { useAuth } from '@/store/auth'

const toastMocks = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast: toastMocks }))

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', ResizeObserverMock)
Element.prototype.scrollIntoView = vi.fn()
HTMLElement.prototype.hasPointerCapture = vi.fn(() => false)
HTMLElement.prototype.setPointerCapture = vi.fn()
HTMLElement.prototype.releasePointerCapture = vi.fn()

const product: ProductDetail = {
  isBestSeller: false,
  isLimitedOffer: false,
  isFreeShipping: false,
  id: 7,
  categoryId: 1,
  sku: 'PRODUCT',
  name: { ar: 'منتج', en: 'Product' },
  description: { ar: '', en: '' },
  slug: 'product',
  basePrice: 50,
  discountPercentage: null,
  discountEndAt: null,
  isPersonalizable: false,
  personalizationMaxLength: null,
  personalizationFee: null,
  maxCartItemQuantity: 10,
  isNewArrival: false,
  isActive: true,
  sortOrder: 0,
  simulatedViewersCount: 0,
  simulatedOrdersCount: 0,
  variants: [
    {
      id: 12,
      sku: 'VAR-A',
      attributes: { color: '#C0C0C0' },
      priceOverride: null,
      isActive: true,
      images: [
        { id: 121, url: 'one.jpg' },
        { id: 122, url: 'two.jpg' },
      ],
      warehouseStocks: [{ warehouseId: 1, quantity: 5 }],
    },
    {
      id: 13,
      sku: 'VAR-B',
      attributes: { color: 'red' },
      priceOverride: 75,
      isActive: false,
      images: [],
      warehouseStocks: [{ warehouseId: 3, quantity: 9 }],
    },
  ],
  images: [],
  createdAt: 'created',
  updatedAt: 'updated',
}

function ProductVariantsHarness({ initialProduct }: { initialProduct: ProductDetail }) {
  const query = useQuery({
    queryKey: productsKeys.detail(initialProduct.id),
    queryFn: async () => initialProduct,
    initialData: initialProduct,
  })
  return <ProductVariantsSection product={query.data} />
}

function renderSection(initialProduct = product, country?: Country) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <DashboardCountry.Provider value={country ?? null}>
        <ProductVariantsHarness initialProduct={initialProduct} />
      </DashboardCountry.Provider>
    </QueryClientProvider>
  )
  return client
}

describe('ProductVariantsSection', () => {
  afterEach(() => useAuth.setState({ isAuthenticated: false, countryProfile: null }))
  beforeEach(async () => {
    vi.restoreAllMocks()
    vi.spyOn(laravelCountriesService, 'list').mockResolvedValue([
      {
        id: 1,
        code: 'SA',
        name: { ar: 'السعودية', en: 'Saudi Arabia' },
        currency_code: 'SAR',
        currency: { code: 'SAR', symbol: 'SAR', decimals: 2 },
        is_active: true,
      } as LaravelCountry,
    ])
    URL.createObjectURL = vi.fn(() => 'blob:variant')
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(warehousesService, 'list').mockResolvedValue({
      items: [
        { id: 1, name: 'Warehouse One', isActive: true, createdAt: 'created', updatedAt: 'updated' },
        { id: 2, name: 'Warehouse Two', isActive: true, createdAt: 'created', updatedAt: 'updated' },
        { id: 3, name: 'Warehouse Three', isActive: true, createdAt: 'created', updatedAt: 'updated' },
      ],
      paginate: {
        current_page: 1,
        total_pages: 1,
        per_page: 15,
        total: 3,
        count: 3,
        next_page_url: null,
        prev_page_url: null,
      },
      extra: null,
    })
    await i18n.changeLanguage('en')
  })

  it('renders valid color swatches, historic invalid color as text, effective price, and Edit actions', () => {
    renderSection()
    expect(screen.getByText('#C0C0C0')).toBeInTheDocument()
    expect(screen.getAllByText('Attributes')[1].parentElement).toHaveTextContent(/Color:\s+red/)
    expect(document.querySelector('[style*="background-color: red"]')).not.toBeInTheDocument()
    expect(screen.getAllByText(/Uses Product Base Price/).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /Actions for variant/ })).toHaveLength(2)
  })

  it('creates a Variant from the isolated Drawer form and appends the response', async () => {
    const created = {
      id: 14,
      sku: 'VAR-C',
      attributes: { ' Any thing else ': 'Test value' },
      priceOverride: 80,
      isActive: true,
      images: [],
      warehouseStocks: [],
    }
    const create = vi.spyOn(productVariantsService, 'create').mockResolvedValue(created)
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole('button', { name: 'Add Variant' }))
    const drawer = await screen.findByRole('dialog')
    await user.type(within(drawer).getByRole('textbox', { name: 'SKU' }), ' VAR-C ')
    await user.type(within(drawer).getByRole('combobox', { name: 'Attribute Name' }), ' Any thing else ')
    await user.type(within(drawer).getByRole('textbox', { name: 'Attribute Value' }), ' Test value ')
    await user.click(within(drawer).getByRole('button', { name: 'Add country price' }))
    await user.click(within(drawer).getByRole('combobox', { name: 'Country' }))
    await user.click(await screen.findByRole('option', { name: /Saudi Arabia/ }))
    await user.type(within(drawer).getByRole('textbox', { name: 'Price Override' }), '80.00')
    await user.click(within(drawer).getByRole('button', { name: 'Create Variant' }))

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    expect(create).toHaveBeenCalledWith(7, {
      sku: 'VAR-C',
      attributes: { ' Any thing else ': 'Test value' },
      prices: [{ country_id: 1, price_override: '80.00' }],
      isActive: true,
      images: [],
    })
    await waitFor(() => expect(screen.getAllByText('VAR-C')).toHaveLength(1))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('uses the color input for Color and submits canonical six-digit HEX', async () => {
    const created = {
      id: 15,
      sku: 'VAR-COLOR',
      attributes: { color: '#C8102E' },
      priceOverride: null,
      isActive: true,
      images: [],
      warehouseStocks: [],
    }
    const create = vi.spyOn(productVariantsService, 'create').mockResolvedValue(created)
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole('button', { name: 'Add Variant' }))
    const drawer = await screen.findByRole('dialog')
    await user.type(within(drawer).getByRole('textbox', { name: 'SKU' }), 'VAR-COLOR')
    await user.type(within(drawer).getByRole('combobox', { name: 'Attribute Name' }), 'color')
    const value = within(drawer).getByLabelText('Attribute Value')
    expect(value).toHaveAttribute('type', 'color')
    fireEvent.change(value, { target: { value: '#c8102e' } })
    expect(within(drawer).getByText('#C8102E')).toBeInTheDocument()
    await user.click(within(drawer).getByRole('button', { name: 'Create Variant' }))

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(7, {
        sku: 'VAR-COLOR',
        attributes: { color: '#C8102E' },
        isActive: true,
        images: [],
      })
    )
  })

  it('prevents duplicate Variant Create submissions while the first request is pending', async () => {
    let resolveCreate!: (value: ProductDetail['variants'][number]) => void
    const create = vi.spyOn(productVariantsService, 'create').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve
        })
    )
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole('button', { name: 'Add Variant' }))
    const drawer = await screen.findByRole('dialog')
    await user.type(within(drawer).getByRole('textbox', { name: 'SKU' }), 'VAR-PENDING')
    const submit = within(drawer).getByRole('button', { name: 'Create Variant' })
    await user.click(submit)
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    expect(submit).toBeDisabled()
    await user.click(submit)
    expect(create).toHaveBeenCalledTimes(1)

    await act(async () =>
      resolveCreate({
        id: 16,
        sku: 'VAR-PENDING',
        attributes: {},
        priceOverride: null,
        isActive: true,
        images: [],
        warehouseStocks: [],
      })
    )
  })

  it('edits a Variant independently with a partial payload', async () => {
    const update = vi.spyOn(productVariantsService, 'update').mockResolvedValue({
      ...product.variants[0],
      sku: 'VAR-A2',
    })
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole('button', { name: 'Actions for variant VAR-A' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Edit variant VAR-A' }))
    const drawer = await screen.findByRole('dialog')
    const sku = within(drawer).getByRole('textbox', { name: 'SKU' })
    await user.clear(sku)
    await user.type(sku, 'VAR-A2')
    await user.click(within(drawer).getByRole('button', { name: 'Update Variant' }))

    await waitFor(() => expect(update).toHaveBeenCalledWith(7, 12, { sku: 'VAR-A2' }))
    expect(await screen.findByText('VAR-A2')).toBeInTheDocument()
  })

  it('removes unsaved rows locally and sends an empty replacement after deleting the final persisted Attribute', async () => {
    const update = vi.spyOn(productVariantsService, 'update').mockResolvedValue({
      ...product.variants[0],
      attributes: {},
    })
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole('button', { name: 'Actions for variant VAR-A' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Edit variant VAR-A' }))
    const drawer = await screen.findByRole('dialog')

    const removePersistedAttribute = within(drawer).getByRole('button', { name: 'Remove attribute row 1' })
    expect(removePersistedAttribute).toBeEnabled()
    await user.click(within(drawer).getByRole('button', { name: 'Add Attribute' }))

    const removeNewAttribute = within(drawer).getByRole('button', { name: 'Remove attribute row 2' })
    expect(removeNewAttribute).toBeEnabled()
    await user.type(within(drawer).getAllByRole('combobox', { name: 'Attribute Name' })[1], 'material')
    await user.type(within(drawer).getAllByLabelText('Attribute Value')[1], 'Gold')
    await user.click(removeNewAttribute)

    expect(within(drawer).queryByRole('button', { name: 'Remove attribute row 2' })).not.toBeInTheDocument()
    expect(within(drawer).getAllByLabelText('Attribute Value')).toHaveLength(1)
    await user.click(removePersistedAttribute)
    await user.click(within(drawer).getByRole('button', { name: 'Update Variant' }))

    await waitFor(() => expect(update).toHaveBeenCalledWith(7, 12, { attributes: {} }))
  })

  it('allows an SKU-only edit with unchanged legacy color text and omits attributes', async () => {
    const update = vi.spyOn(productVariantsService, 'update').mockResolvedValue({
      ...product.variants[1],
      sku: 'VAR-B2',
    })
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole('button', { name: 'Actions for variant VAR-B' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Edit variant VAR-B' }))
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByLabelText('Attribute Value')).toHaveAttribute('type', 'text')
    const sku = within(drawer).getByRole('textbox', { name: 'SKU' })
    await user.clear(sku)
    await user.type(sku, 'VAR-B2')
    await user.click(within(drawer).getByRole('button', { name: 'Update Variant' }))

    await waitFor(() => expect(update).toHaveBeenCalledWith(7, 13, { sku: 'VAR-B2' }))
  })

  it('rejects changing legacy color text to another non-HEX value', async () => {
    const update = vi.spyOn(productVariantsService, 'update')
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole('button', { name: 'Actions for variant VAR-B' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Edit variant VAR-B' }))
    const drawer = await screen.findByRole('dialog')
    const value = within(drawer).getByLabelText('Attribute Value')
    await user.clear(value)
    await user.type(value, 'blue')
    await user.click(within(drawer).getByRole('button', { name: 'Update Variant' }))

    expect(update).not.toHaveBeenCalled()
    expect(within(drawer).getByRole('button', { name: 'Update Variant' })).toBeInTheDocument()
  })

  it('accepts changing legacy color text to canonical HEX and sends only color', async () => {
    const update = vi.spyOn(productVariantsService, 'update').mockResolvedValue({
      ...product.variants[1],
      attributes: { color: '#FF0000' },
    })
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole('button', { name: 'Actions for variant VAR-B' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Edit variant VAR-B' }))
    const drawer = await screen.findByRole('dialog')
    fireEvent.change(within(drawer).getByLabelText('Attribute Value'), { target: { value: '#ff0000' } })
    await user.click(within(drawer).getByRole('button', { name: 'Update Variant' }))

    await waitFor(() => expect(update).toHaveBeenCalledWith(7, 13, { attributes: { color: '#FF0000' } }))
  })

  it('renders and hydrates an existing Unicode key without renaming or resending it', async () => {
    const unicodeKey = 'تيست_تيست_تيست'
    const unicodeProduct: ProductDetail = {
      ...product,
      variants: [
        {
          ...product.variants[0],
          sku: 'VAR-UNICODE',
          attributes: { size: '16', color: '#1D5259', any_thing: 'فسيبسي', [unicodeKey]: '11117' },
        },
      ],
    }
    const update = vi.spyOn(productVariantsService, 'update').mockResolvedValue({
      ...unicodeProduct.variants[0],
      sku: 'VAR-UNICODE-2',
    })
    const user = userEvent.setup()
    renderSection(unicodeProduct)
    expect(screen.getByText('Attributes').parentElement).toHaveTextContent(/تيست تيست تيست:\s+11117/)
    await user.click(screen.getByRole('button', { name: 'Actions for variant VAR-UNICODE' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Edit variant VAR-UNICODE' }))
    const drawer = await screen.findByRole('dialog')
    const unicodeKeyInput = within(drawer).getAllByRole('combobox', { name: 'Attribute Name' })[3]
    expect(unicodeKeyInput).toBeEnabled()
    expect(unicodeKeyInput).toHaveValue(unicodeKey)
    const sku = within(drawer).getByRole('textbox', { name: 'SKU' })
    await user.clear(sku)
    await user.type(sku, 'VAR-UNICODE-2')
    await user.click(within(drawer).getByRole('button', { name: 'Update Variant' }))

    await waitFor(() => expect(update).toHaveBeenCalledWith(7, 12, { sku: 'VAR-UNICODE-2' }))
  })

  it('sends a changed existing Unicode value under the exact persisted key', async () => {
    const unicodeKey = 'تيست_تيست_تيست'
    const unicodeProduct: ProductDetail = {
      ...product,
      variants: [{ ...product.variants[0], sku: 'VAR-UNICODE', attributes: { [unicodeKey]: '11117' } }],
    }
    const update = vi.spyOn(productVariantsService, 'update').mockResolvedValue({
      ...unicodeProduct.variants[0],
      attributes: { [unicodeKey]: '22222' },
    })
    const user = userEvent.setup()
    renderSection(unicodeProduct)
    await user.click(screen.getByRole('button', { name: 'Actions for variant VAR-UNICODE' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Edit variant VAR-UNICODE' }))
    const drawer = await screen.findByRole('dialog')
    const value = within(drawer).getByRole('textbox', { name: 'Attribute Value' })
    await user.clear(value)
    await user.type(value, '22222')
    await user.click(within(drawer).getByRole('button', { name: 'Update Variant' }))

    await waitFor(() => expect(update).toHaveBeenCalledWith(7, 12, { attributes: { [unicodeKey]: '22222' } }))
  })

  it('keeps Variant Delete enabled without a proven backend blocker', async () => {
    const user = userEvent.setup()
    renderSection({
      ...product,
      variants: [{ ...product.variants[0], isDefault: true }],
    })

    const actions = screen.getByRole('button', { name: 'Actions for variant VAR-A' })
    expect(actions).toBeEnabled()
    await user.click(actions)
    expect(await screen.findByRole('menuitem', { name: 'Delete variant VAR-A' })).toBeEnabled()
  })

  it('confirms Variant Delete, prevents duplicates, and removes only the target', async () => {
    let resolveDelete!: (value: { success: boolean; message: string }) => void
    const remove = vi.spyOn(productVariantsService, 'delete').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveDelete = resolve
        })
    )
    const user = userEvent.setup()
    renderSection()
    const firstActions = screen.getByRole('button', { name: 'Actions for variant VAR-A' })
    expect(firstActions).toBeEnabled()
    await user.click(firstActions)
    const deleteAction = await screen.findByRole('menuitem', { name: 'Delete variant VAR-A' })
    expect(deleteAction).toBeEnabled()
    await user.click(deleteAction)
    const confirm = within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete Variant' })
    await user.click(confirm)
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1))
    expect(firstActions).toBeDisabled()
    expect(screen.getByLabelText('Actions for variant VAR-B')).toBeEnabled()
    expect(confirm).toBeDisabled()
    await user.click(confirm)
    expect(remove).toHaveBeenCalledTimes(1)

    await act(async () => resolveDelete({ success: true, message: 'deleted' }))
    await waitFor(() => expect(screen.queryByText('VAR-A')).not.toBeInTheDocument())
    expect(screen.getByText('VAR-B')).toBeInTheDocument()
  })

  it('edits keys, deletes the variant, and recreates with fresh editable attributes', async () => {
    const user = userEvent.setup()
    const update = vi.spyOn(productVariantsService, 'update').mockResolvedValue({
      ...product.variants[0],
      attributes: { 'اسم مخصص': '#C0C0C0' },
    })
    vi.spyOn(productVariantsService, 'delete').mockResolvedValue({ success: true, message: 'deleted' })
    const create = vi.spyOn(productVariantsService, 'create').mockResolvedValue({
      ...product.variants[0],
      id: 99,
      sku: 'RECREATED',
      attributes: { 'Custom Key': 'value' },
    })
    renderSection()
    await user.click(screen.getByRole('button', { name: 'Actions for variant VAR-A' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Edit variant VAR-A' }))
    let drawer = await screen.findByRole('dialog')
    const key = within(drawer).getByRole('combobox', { name: 'Attribute Name' })
    expect(key).toBeEnabled()
    await user.clear(key)
    await user.type(key, 'اسم مخصص')
    expect(within(drawer).getByLabelText('Attribute Value')).toHaveAttribute('type', 'text')
    await user.click(within(drawer).getByRole('button', { name: 'Update Variant' }))
    await waitFor(() => expect(update).toHaveBeenCalledWith(7, 12, { attributes: { 'اسم مخصص': '#C0C0C0' } }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Actions for variant VAR-A' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete variant VAR-A' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete Variant' }))
    await waitFor(() => expect(screen.queryByText('VAR-A')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Add Variant' }))
    drawer = await screen.findByRole('dialog')
    const freshKey = within(drawer).getByRole('combobox', { name: 'Attribute Name' })
    expect(freshKey).toBeEnabled()
    expect(freshKey).toHaveValue('')
    expect(within(drawer).getByLabelText('Attribute Value')).toHaveValue('')
    await user.type(within(drawer).getByRole('textbox', { name: 'SKU' }), 'RECREATED')
    await user.type(freshKey, 'Custom Key')
    await user.type(within(drawer).getByLabelText('Attribute Value'), 'value')
    await user.click(within(drawer).getByRole('button', { name: 'Create Variant' }))
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(7, expect.objectContaining({ attributes: { 'Custom Key': 'value' } }))
    )
  })

  it('blocks duplicate persisted keys after a rename and allows correction', async () => {
    const user = userEvent.setup()
    const variant = { ...product.variants[0], attributes: { size: 'M', material: 'Gold' } }
    const update = vi.spyOn(productVariantsService, 'update').mockResolvedValue(variant)
    renderSection({ ...product, variants: [variant] })
    await user.click(screen.getByRole('button', { name: 'Actions for variant VAR-A' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Edit variant VAR-A' }))
    const drawer = await screen.findByRole('dialog')
    const key = within(drawer).getAllByRole('combobox', { name: 'Attribute Name' })[1]
    await user.clear(key)
    await user.type(key, 'size')
    await user.click(within(drawer).getByRole('button', { name: 'Update Variant' }))
    expect(await within(drawer).findByText('Attribute names must be unique.')).toBeInTheDocument()
    expect(update).not.toHaveBeenCalled()
    await user.clear(key)
    await user.type(key, 'خامة')
    await user.click(within(drawer).getByRole('button', { name: 'Update Variant' }))
    await waitFor(() => expect(update).toHaveBeenCalledWith(7, 12, { attributes: { size: 'M', خامة: 'Gold' } }))
  })

  it('preserves the Variant after a failed Delete', async () => {
    vi.spyOn(productVariantsService, 'delete').mockRejectedValueOnce(new Error('unsafe'))
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole('button', { name: 'Actions for variant VAR-A' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Delete variant VAR-A' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete Variant' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByRole('button', { name: 'Delete Variant' })).toBeEnabled()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByText('VAR-A')).toBeInTheDocument()
    expect(screen.getByText('VAR-B')).toBeInTheDocument()
  })

  it('deletes only targeted Variant media without invalidating Product lists', async () => {
    vi.spyOn(productMediaService, 'delete').mockResolvedValue({ success: true, message: 'deleted' })
    const user = userEvent.setup()
    const client = renderSection()
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    await user.click(screen.getByRole('button', { name: 'Delete image 121 from variant VAR-A' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete image' }))
    await waitFor(() => expect(screen.queryByAltText('Image 121 for variant VAR-A')).not.toBeInTheDocument())
    expect(screen.getByAltText('Image 122 for variant VAR-A')).toBeInTheDocument()
    expect(invalidate).not.toHaveBeenCalled()
  })

  it('scopes pending media state to the selected image and prevents duplicate deletion', async () => {
    let resolveDelete!: (value: { success: boolean; message: string }) => void
    const remove = vi.spyOn(productMediaService, 'delete').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveDelete = resolve
        })
    )
    const user = userEvent.setup()
    renderSection()
    const first = screen.getByRole('button', { name: 'Delete image 121 from variant VAR-A' })
    const second = screen.getByRole('button', { name: 'Delete image 122 from variant VAR-A' })
    await user.click(first)
    const confirm = within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete image' })
    await user.click(confirm)
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1))
    expect(first).toBeDisabled()
    expect(first.querySelector('.animate-spin')).toBeInTheDocument()
    expect(second).toBeEnabled()
    expect(confirm).toBeDisabled()
    await user.click(confirm)
    expect(remove).toHaveBeenCalledTimes(1)

    await act(async () => resolveDelete({ success: true, message: 'deleted' }))
    await waitFor(() => expect(screen.queryByAltText('Image 121 for variant VAR-A')).not.toBeInTheDocument())
  })

  it('removes an unsaved local Variant image without calling media Delete', async () => {
    const remove = vi.spyOn(productMediaService, 'delete')
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole('button', { name: 'Add Variant' }))
    const drawer = await screen.findByRole('dialog')
    await user.upload(
      within(drawer).getByLabelText('Browse images'),
      new File(['image'], 'local.png', { type: 'image/png' })
    )
    await user.click(await within(drawer).findByRole('button', { name: 'Remove local.png' }))
    expect(remove).not.toHaveBeenCalled()
  })

  it('renders existing stock and adds zero quantity while excluding assigned Warehouses', async () => {
    const put = vi.spyOn(productVariantStocksService, 'put').mockResolvedValue({ warehouseId: 2, quantity: 0 })
    const user = userEvent.setup()
    renderSection()
    const stockRegion = (await screen.findAllByRole('region', { name: 'Stock' }))[0]
    expect(await within(stockRegion).findByText('Warehouse One')).toBeInTheDocument()
    expect(within(stockRegion).getByText('5')).toBeInTheDocument()
    await user.click(within(stockRegion).getByRole('button', { name: 'Add Stock' }))
    const drawer = await screen.findByRole('dialog')
    await user.click(within(drawer).getByRole('combobox', { name: 'Warehouse' }))
    expect(screen.queryByRole('option', { name: 'Warehouse One' })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('option', { name: 'Warehouse Two' }))
    await user.type(within(drawer).getByRole('spinbutton', { name: 'Quantity' }), '0')
    await user.click(within(drawer).getByRole('button', { name: 'Save Stock' }))

    await waitFor(() => expect(put).toHaveBeenCalledWith(7, 12, 2, 0))
    expect(await within(stockRegion).findByText('Warehouse Two')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('restores scoped stock assignment, quantity update and removal when the selected-country variant starts empty', async () => {
    const country: Country = {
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
    useAuth.setState({
      isAuthenticated: true,
      countryProfile: {
        country_access: { mode: 'all' },
        assigned_countries: [country],
        default_country_code: 'SA',
      },
    })
    const scopedProduct = {
      ...product,
      variants: product.variants.map((variant) => ({ ...variant, warehouseStocks: [] })),
    }
    const show = vi.spyOn(productsService, 'show').mockResolvedValue(scopedProduct)
    const put = vi
      .spyOn(productVariantStocksService, 'put')
      .mockResolvedValueOnce({ warehouseId: 1, quantity: 4 })
      .mockResolvedValueOnce({ warehouseId: 1, quantity: 0 })
    const remove = vi
      .spyOn(productVariantStocksService, 'delete')
      .mockResolvedValue({ success: true, message: 'deleted' })
    const user = userEvent.setup()
    const client = renderSection(product, country)
    const stockRegion = (await screen.findAllByRole('region', { name: 'Stock' }))[0]
    await waitFor(() =>
      expect(show).toHaveBeenCalledWith(7, expect.anything(), {
        countryCode: 'SA',
        suppressForbiddenRedirect: true,
      })
    )
    expect(within(stockRegion).queryByText('Warehouse One')).not.toBeInTheDocument()

    await user.click(within(stockRegion).getByRole('button', { name: 'Add Stock' }))
    let drawer = await screen.findByRole('dialog')
    await user.click(within(drawer).getByRole('combobox', { name: 'Warehouse' }))
    await user.click(await screen.findByRole('option', { name: 'Warehouse One' }))
    await user.type(within(drawer).getByRole('spinbutton', { name: 'Quantity' }), '4')
    await user.click(within(drawer).getByRole('button', { name: 'Save Stock' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith(7, 12, 1, 4, expect.objectContaining({ countryCode: 'SA' })))
    expect(await within(stockRegion).findByText('Warehouse One')).toBeInTheDocument()
    expect(
      client.getQueryData<ProductDetail>(['products', 'country', 'SA', 'stock-detail', 7])?.variants[0].warehouseStocks
    ).toEqual([{ warehouseId: 1, quantity: 4 }])

    await user.click(within(stockRegion).getByRole('button', { name: 'Edit quantity for Warehouse One' }))
    drawer = await screen.findByRole('dialog')
    const quantity = within(drawer).getByRole('spinbutton', { name: 'Quantity' })
    await user.clear(quantity)
    await user.type(quantity, '0')
    await user.click(within(drawer).getByRole('button', { name: 'Save Stock' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith(7, 12, 1, 0, expect.objectContaining({ countryCode: 'SA' })))

    await user.click(within(stockRegion).getByRole('button', { name: 'Remove stock from Warehouse One' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove Stock' }))
    await waitFor(() => expect(remove).toHaveBeenCalledWith(7, 12, 1, 'SA'))
    await waitFor(() => expect(within(stockRegion).queryByText('Warehouse One')).not.toBeInTheDocument())
  })

  it('submits valid SA stock from the Laravel legacy profile and shows validation or guard failures', async () => {
    const country: Country = {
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
    useAuth.setState({ isAuthenticated: true, countryProfile: 'legacy' })
    vi.spyOn(productsService, 'show').mockResolvedValue({
      ...product,
      variants: product.variants.map((variant) => ({ ...variant, warehouseStocks: [] })),
    })
    const put = vi.spyOn(productVariantStocksService, 'put').mockResolvedValue({ warehouseId: 1, quantity: 4 })
    const user = userEvent.setup()
    renderSection(product, country)
    const stock = (await screen.findAllByRole('region', { name: 'Stock' }))[0]
    await user.click(within(stock).getByRole('button', { name: 'Add Stock' }))
    const drawer = await screen.findByRole('dialog')

    await user.click(within(drawer).getByRole('button', { name: 'Save Stock' }))
    expect(await within(drawer).findAllByText('This field is required.')).not.toHaveLength(0)
    expect(put).not.toHaveBeenCalled()

    await user.click(within(drawer).getByRole('combobox', { name: 'Warehouse' }))
    await user.click(await screen.findByRole('option', { name: 'Warehouse One' }))
    await user.type(within(drawer).getByRole('spinbutton', { name: 'Quantity' }), '4')
    useAuth.setState({ countryProfile: 'managed-error' })
    await user.click(within(drawer).getByRole('button', { name: 'Save Stock' }))
    expect(await within(drawer).findByRole('alert')).toHaveTextContent(
      'You cannot update stock for the selected country.'
    )
    expect(put).not.toHaveBeenCalled()

    useAuth.setState({ countryProfile: 'legacy' })
    await user.click(within(drawer).getByRole('button', { name: 'Save Stock' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith(7, 12, 1, 4, expect.objectContaining({ countryCode: 'SA' })))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('edits an existing stock quantity with its Warehouse fixed', async () => {
    const put = vi.spyOn(productVariantStocksService, 'put').mockResolvedValue({ warehouseId: 1, quantity: 0 })
    const user = userEvent.setup()
    renderSection()
    const edit = await screen.findByRole('button', { name: 'Edit quantity for Warehouse One' })
    await user.click(edit)
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByRole('combobox', { name: 'Warehouse' })).toBeDisabled()
    const quantity = within(drawer).getByRole('spinbutton', { name: 'Quantity' })
    expect(quantity).toHaveValue(5)
    await user.clear(quantity)
    await user.type(quantity, '0')
    await user.click(within(drawer).getByRole('button', { name: 'Save Stock' }))

    await waitFor(() => expect(put).toHaveBeenCalledWith(7, 12, 1, 0))
    expect(await screen.findByRole('button', { name: 'Edit quantity for Warehouse One' })).toBeInTheDocument()
  })

  it('confirms Stock removal, prevents duplicates, and removes only the target stock', async () => {
    let resolveDelete!: (value: { success: boolean; message: string }) => void
    const remove = vi.spyOn(productVariantStocksService, 'delete').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveDelete = resolve
        })
    )
    const user = userEvent.setup()
    renderSection()
    await user.click(await screen.findByRole('button', { name: 'Remove stock from Warehouse One' }))
    const confirm = within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove Stock' })
    await user.click(confirm)
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1))
    expect(confirm).toBeDisabled()
    await user.click(confirm)
    expect(remove).toHaveBeenCalledTimes(1)

    await act(async () => resolveDelete({ success: true, message: 'deleted' }))
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Remove stock from Warehouse One' })).not.toBeInTheDocument()
    )
    expect(screen.getByRole('button', { name: 'Remove stock from Warehouse Three' })).toBeInTheDocument()
  })

  it('preserves Stock after a failed removal', async () => {
    vi.spyOn(productVariantStocksService, 'delete').mockRejectedValueOnce(new Error('unsafe stock detail'))
    const user = userEvent.setup()
    renderSection()
    await user.click(await screen.findByRole('button', { name: 'Remove stock from Warehouse One' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove Stock' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Remove stock from Warehouse One' })).toBeInTheDocument()
    expect(screen.queryByText('unsafe stock detail')).not.toBeInTheDocument()
  })
})
