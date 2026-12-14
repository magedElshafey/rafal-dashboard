import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import '@/config/i18'
import i18n from '@/config/i18'
import { productMediaService } from '@/modules/products/api/product-media.service'
import { normalizeProductDetail, productsService, productsHttpTransport } from '@/modules/products/api/products.service'
import ProductEditPage from '@/modules/products/pages/ProductEditPage'
import { productsKeys } from '@/modules/products/queries/products.keys'
import type { ProductDetail, RawProductDetail } from '@/modules/products/types/product.types'

const toastMocks = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }))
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
  id: 7,
  categoryId: 1,
  sku: 'ORIGINAL',
  name: { ar: 'منتج', en: 'Product' },
  description: { ar: '<p>وصف</p>', en: '<p>Hello</p>' },
  slug: 'server-only',
  basePrice: 50,
  discountPercentage: 10,
  discountEndAt: '2026-10-03 14:05:00',
  isPersonalizable: true,
  personalizationMaxLength: 20,
  personalizationFee: 5,
  personalizationLanguages: ['ar', 'en'],
  maxCartItemQuantity: 10,
  isNewArrival: true,
  isActive: true,
  sortOrder: 2,
  simulatedViewersCount: 10,
  simulatedOrdersCount: 3,
  variants: [],
  images: [
    { id: 12, url: 'https://example.com/image.jpg' },
    { id: 13, url: 'https://example.com/image-2.jpg' },
  ],
  createdAt: 'created',
  updatedAt: 'updated',
}

const realDashboardProductShow: RawProductDetail = {
  id: 26,
  category_id: 5,
  sku: 'RAF-dcb-308633',
  name: { ar: 'منتج', en: 'product without variant' },
  description: {
    ar: '<p>product without variant</p>',
    en: '<p>product without variant</p>',
  },
  slug: 'mntg',
  base_price: '149.00',
  base_price_incl_vat: '186.25',
  discount_percentage: null,
  discount_end_at: null,
  is_personalizable: false,
  personalization_max_length: null,
  personalization_fee: null,
  personalization_languages: ['ar', 'en'],
  max_cart_item_quantity: 10,
  is_new_arrival: true,
  is_active: true,
  sort_order: 2,
  simulated_viewers_count: 2880,
  simulated_orders_count: 71091,
  category: { id: 5, name: { ar: 'هدايا', en: 'Gifts' }, slug: 'gifts' },
  variants: [
    {
      id: 39,
      sku: 'RAF-dcb-308633',
      attributes: null,
      price_override: null,
      is_active: true,
      is_default: true,
      images: [],
      warehouse_stocks: [
        { id: 153, warehouse_id: 1, quantity: 3 },
        { id: 154, warehouse_id: 2, quantity: 4 },
        { id: 155, warehouse_id: 3, quantity: 4 },
        { id: 156, warehouse_id: 4, quantity: 4 },
        { id: 158, warehouse_id: 5, quantity: 4 },
        { id: 157, warehouse_id: 6, quantity: 5 },
        { id: 159, warehouse_id: 7, quantity: 6 },
      ],
    },
  ],
  images: [{ id: 42, url: 'https://api.rafal.shop/storage/42/TST-RING-001-main-01.png' }],
  created_at: '2026-10-03T17:39:48+00:00',
  updated_at: '2026-10-03T17:39:48+00:00',
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/dashboard/products/7/edit']}>
        <Routes>
          <Route path="/dashboard/products/:id/edit" element={<ProductEditPage />} />
          <Route path="/dashboard/products" element={<p>Index</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  )
  return queryClient
}

describe('ProductEditPage', () => {
  it.each(['ar', 'en'])('renders literal loyalty text and accessible description in Edit: %s', async (language) => {
    await i18n.changeLanguage(language)
    vi.mocked(productsService.show).mockResolvedValue({ ...product, earnsLoyaltyPoints: false })
    renderPage()
    const label = language === 'ar' ? 'مؤهل لاكتساب نقاط الولاء' : 'Eligible for loyalty points'
    const description =
      language === 'ar'
        ? 'عند تفعيل الخيار، يكتسب العميل نقاط ولاء عند شراء هذا المنتج وفق شروط البرنامج.'
        : 'When enabled, customers can earn loyalty points when purchasing this product, subject to programme rules.'
    const toggle = await screen.findByRole('switch', { name: label })
    expect(toggle).toHaveAccessibleDescription(description)
    expect(toggle).not.toBeChecked()
    toggle.focus()
    await userEvent.keyboard(' ')
    expect(toggle).toBeChecked()
    expect(toggle).toHaveFocus()
    expect(toggle.closest('[dir]')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr')
  })
  it.each(['confirmed', 'uncertain', 'validation'])(
    'handles %s eligibility acknowledgement without losing the draft or replaying',
    async (outcome) => {
      vi.mocked(productsService.show).mockResolvedValue({ ...product, earnsLoyaltyPoints: true })
      const update = vi.spyOn(productsHttpTransport, 'update')
      const read = vi.spyOn(productsHttpTransport, 'show')
      const raw = {
        ...realDashboardProductShow,
        id: 7,
        sku: 'DRAFT',
        variants: [],
        images: [],
        earns_loyalty_points: outcome !== 'confirmed',
      }
      if (outcome === 'validation')
        update.mockRejectedValue({
          isAxiosError: true,
          response: { status: 422, data: { errors: { earns_loyalty_points: ['Invalid eligibility'] } } },
        })
      else update.mockResolvedValue({ success: true, message: 'ok', data: { ...raw, earns_loyalty_points: undefined } })
      read.mockResolvedValue({ success: true, message: 'ok', data: raw })
      const user = userEvent.setup()
      const client = renderPage()
      const toggle = await screen.findByRole('switch', { name: 'Eligible for loyalty points' })
      await user.click(toggle)
      const sku = screen.getByRole('textbox', { name: 'SKU' })
      await user.clear(sku)
      await user.type(sku, 'DRAFT')
      await user.click(screen.getByRole('button', { name: 'Save Changes' }))
      await waitFor(() =>
        expect(
          outcome === 'confirmed' ? toastMocks.success : outcome === 'uncertain' ? toastMocks.warning : toastMocks.error
        ).toHaveBeenCalledOnce()
      )
      expect(update).toHaveBeenCalledOnce()
      expect(read).toHaveBeenCalledTimes(outcome === 'validation' ? 0 : 1)
      expect(toggle).not.toBeChecked()
      expect(sku).toHaveValue('DRAFT')
      if (outcome === 'confirmed') {
        expect(toastMocks.warning).not.toHaveBeenCalled()
        expect(toastMocks.error).not.toHaveBeenCalled()
        expect(client.getQueryData(productsKeys.detail(7))).toMatchObject({ earnsLoyaltyPoints: false })
        expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled()
      } else {
        expect(toastMocks.success).not.toHaveBeenCalled()
        expect(client.getQueryData(productsKeys.detail(7))).toMatchObject({ earnsLoyaltyPoints: true })
        if (outcome === 'uncertain') {
          expect(toastMocks.error).not.toHaveBeenCalled()
          expect(toastMocks.warning).toHaveBeenCalledWith(i18n.t('products.loyalty.updateUnconfirmed'))
        } else {
          expect(toastMocks.warning).not.toHaveBeenCalled()
          expect(toggle).toHaveAttribute('aria-invalid', 'true')
          expect(screen.getByText(i18n.t('validations.server'))).toBeInTheDocument()
        }
      }
    }
  )
  it.each([true, false])(
    'hydrates and persists eligibility %s through the real service and resets from the response',
    async (eligible) => {
      vi.mocked(productsService.show).mockRestore()
      const raw = { ...realDashboardProductShow, id: 7, earns_loyalty_points: eligible, variants: [], images: [] }
      const show = vi
        .spyOn(productsHttpTransport, 'show')
        .mockImplementation(async () => ({ success: true, message: 'ok', data: { ...raw } }))
      const update = vi.spyOn(productsHttpTransport, 'update').mockImplementation(async (_id, body) => {
        expect(body).toEqual({ hide_price_on_packaging: false, earns_loyalty_points: !eligible })
        raw.earns_loyalty_points = !eligible
        return { success: true, message: 'Saved', data: { ...raw } }
      })
      const user = userEvent.setup()
      const client = renderPage()
      const toggle = await screen.findByRole('switch', { name: 'Eligible for loyalty points' })
      expect(toggle).toHaveAttribute('aria-checked', String(eligible))
      toggle.focus()
      await user.keyboard(' ')
      await user.click(screen.getByRole('button', { name: 'Save Changes' }))
      await waitFor(() => expect(update).toHaveBeenCalledOnce())
      await waitFor(() => expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled())
      expect(toggle).toHaveAttribute('aria-checked', String(!eligible))
      expect(client.getQueryData(productsKeys.detail(7))).toMatchObject({ earnsLoyaltyPoints: !eligible })
      expect((await productsService.show(7)).earnsLoyaltyPoints).toBe(!eligible)
      expect(show).toHaveBeenCalledTimes(2)
    }
  )
  it.each([false, null, undefined])('does not reset eligibility %s on unrelated edits', async (eligible) => {
    vi.mocked(productsService.show).mockResolvedValue({ ...product, earnsLoyaltyPoints: eligible })
    const update = vi
      .spyOn(productsService, 'update')
      .mockResolvedValue({ ...product, sku: 'CHANGED', earnsLoyaltyPoints: eligible })
    const user = userEvent.setup()
    renderPage()
    const sku = await screen.findByRole('textbox', { name: 'SKU' })
    if (eligible === false)
      expect(screen.getByRole('switch', { name: 'Eligible for loyalty points' })).not.toBeChecked()
    else {
      expect(screen.queryByRole('switch', { name: 'Eligible for loyalty points' })).not.toBeInTheDocument()
      expect(screen.getByText(i18n.t('products.loyalty.unavailable'))).toBeInTheDocument()
    }
    await user.clear(sku)
    await user.type(sku, 'CHANGED')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await waitFor(() => expect(update).toHaveBeenCalledWith(7, { sku: 'CHANGED' }))
  })

  it.each([
    { label: 'populated object', attributes: { color: 'silver', size: 'M' }, populated: true },
    { label: 'empty array', attributes: [], populated: false },
  ])('hydrates the live Show fixture with $label attributes and no cart limit', async ({ attributes, populated }) => {
    const response = {
      ...realDashboardProductShow,
      variants: [{ ...realDashboardProductShow.variants[0], attributes }],
      hide_price_on_packaging: true,
    }
    delete response.max_cart_item_quantity
    vi.mocked(productsService.show).mockResolvedValue(normalizeProductDetail(response))
    renderPage()

    expect(await screen.findByRole('textbox', { name: 'SKU' })).toHaveValue('RAF-dcb-308633')
    expect(screen.getByRole('spinbutton', { name: 'Maximum Cart Item Quantity' })).toHaveValue(null)
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled()
    expect(screen.queryByTestId('query-state-loading-error')).not.toBeInTheDocument()
    if (populated) {
      expect(screen.getByText(/Color: silver/)).toBeInTheDocument()
      expect(screen.getByText(/Size: M/)).toBeInTheDocument()
    } else {
      expect(screen.getByText('No attributes')).toBeInTheDocument()
    }
  })
  it('allows an explicit valid cart limit on a legacy product without fabricating one', async () => {
    const detail = normalizeProductDetail({ ...realDashboardProductShow, max_cart_item_quantity: null })
    vi.mocked(productsService.show).mockResolvedValue(detail)
    const update = vi.spyOn(productsService, 'update').mockResolvedValue({ ...detail, maxCartItemQuantity: 10 })
    const user = userEvent.setup()
    renderPage()
    const limit = await screen.findByRole('spinbutton', { name: 'Maximum Cart Item Quantity' })
    expect(limit).toHaveValue(null)
    await user.type(limit, '0')
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled()
    await user.clear(limit)
    await user.type(limit, '10')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await waitFor(() => expect(update).toHaveBeenCalledWith(7, { maxCartItemQuantity: 10 }))
  })

  it('still requires an existing cart limit when the user clears it', async () => {
    const user = userEvent.setup()
    renderPage()
    const limit = await screen.findByRole('spinbutton', { name: 'Maximum Cart Item Quantity' })
    await user.clear(limit)
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled()
  })

  it('hydrates an absent cart limit as empty and omits it from an unrelated dirty-field update', async () => {
    const response = { ...realDashboardProductShow, hide_price_on_packaging: true }
    delete response.max_cart_item_quantity
    const detail = normalizeProductDetail(response)
    vi.mocked(productsService.show).mockResolvedValue(detail)
    const update = vi.spyOn(productsService, 'update').mockResolvedValue({ ...detail, sku: 'CHANGED' })
    const user = userEvent.setup()
    renderPage()
    const sku = await screen.findByRole('textbox', { name: 'SKU' })
    expect(screen.getByRole('spinbutton', { name: 'Maximum Cart Item Quantity' })).toHaveValue(null)
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled()
    expect(screen.queryByRole('checkbox', { name: 'Hide Price on Packaging' })).not.toBeInTheDocument()
    await user.clear(sku)
    await user.type(sku, 'CHANGED')
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await waitFor(() => expect(update).toHaveBeenCalledWith(7, { sku: 'CHANGED' }))
    expect(screen.getByRole('spinbutton', { name: 'Maximum Cart Item Quantity' })).toHaveValue(null)
  })
  beforeEach(async () => {
    vi.spyOn(productsService, 'show').mockResolvedValue({ ...product })
    toastMocks.success.mockReset()
    toastMocks.error.mockReset()
    toastMocks.warning.mockReset()
    URL.createObjectURL = vi.fn(() => 'blob:new-image')
    URL.revokeObjectURL = vi.fn()
    await i18n.changeLanguage('en')
  })
  afterEach(() => vi.restoreAllMocks())

  it('waits for Show, hydrates a pristine form, and displays existing images with accessible delete controls', async () => {
    renderPage()
    expect(screen.queryByRole('textbox', { name: 'SKU' })).not.toBeInTheDocument()
    expect(await screen.findByRole('textbox', { name: 'SKU' })).toHaveValue('ORIGINAL')
    expect(screen.getByRole('spinbutton', { name: 'Maximum Cart Item Quantity' })).toHaveValue(10)
    expect(screen.queryByRole('checkbox', { name: 'Hide Price on Packaging' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled()
    expect(screen.getByRole('img', { name: 'Existing product image 12' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete existing product image 12' })).toBeInTheDocument()
  })

  it('renders the real Dashboard Product Show response with its default Variant', async () => {
    vi.mocked(productsService.show).mockResolvedValue(normalizeProductDetail(realDashboardProductShow))

    renderPage()

    expect(await screen.findByRole('textbox', { name: 'SKU' })).toHaveValue('RAF-dcb-308633')
    expect(screen.queryByTestId('query-state-loading-error')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Existing product image 42' })).toHaveAttribute(
      'src',
      'https://api.rafal.shop/storage/42/TST-RING-001-main-01.png'
    )
    expect(screen.getByText('Default')).toBeInTheDocument()
    expect(screen.getByText('No attributes')).toBeInTheDocument()
    expect(screen.queryByText(/default:\s*default/i)).not.toBeInTheDocument()
  })

  it('hydrates language checkboxes and updates only languages', async () => {
    const update = vi
      .spyOn(productsService, 'update')
      .mockResolvedValue({ ...product, personalizationLanguages: ['en'] })
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByRole('checkbox', { name: 'Arabic' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'English' })).toBeChecked()
    await user.click(screen.getByRole('checkbox', { name: 'Arabic' }))
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await waitFor(() => expect(update).toHaveBeenCalledWith(7, { personalizationLanguages: ['en'] }))
  })

  it('saves disabled personalization without dependent fields and preserves unrelated edits', async () => {
    const update = vi.spyOn(productsService, 'update').mockResolvedValue({
      ...product,
      isPersonalizable: false,
      sku: 'EDITED',
    })
    const user = userEvent.setup()
    renderPage()
    const sku = await screen.findByRole('textbox', { name: 'SKU' })
    await user.clear(sku)
    await user.type(sku, 'EDITED')
    await user.click(screen.getByRole('switch', { name: 'Personalizable' }))
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await waitFor(() => expect(update).toHaveBeenCalledWith(7, { sku: 'EDITED', isPersonalizable: false }))
    expect(screen.getByRole('checkbox', { name: 'Arabic' })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'English' })).not.toBeChecked()
  })

  it('clears local languages when disabled and requires reselection on re-enabling', async () => {
    const user = userEvent.setup()
    renderPage()
    const arabic = await screen.findByRole('checkbox', { name: 'Arabic' })
    await user.click(screen.getByRole('switch', { name: 'Personalizable' }))
    expect(arabic).not.toBeChecked()
    expect(arabic).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'English' })).not.toBeChecked()
    expect(screen.getByRole('spinbutton', { name: 'Maximum Personalization Length' })).toHaveValue(null)
    expect(screen.queryByRole('spinbutton', { name: 'Personalization Fee' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('switch', { name: 'Personalizable' }))
    await user.type(screen.getByRole('spinbutton', { name: 'Maximum Personalization Length' }), '20')
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled()
    await user.click(arabic)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save Changes' })).toBeEnabled())
  })

  it('maps Product Update language validation to the language group', async () => {
    vi.spyOn(productsService, 'update').mockRejectedValue({
      isAxiosError: true,
      response: { data: { errors: { personalization_languages: ['Language selection rejected'] } } },
    })
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('checkbox', { name: 'Arabic' }))
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    expect(await screen.findByText(i18n.t('validations.server'))).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Personalization Languages' })).toHaveAttribute('aria-invalid', 'true')
  })

  it('sends only one dirty field and resets to the authoritative response after success', async () => {
    const update = vi
      .spyOn(productsService, 'update')
      .mockResolvedValue({ ...product, sku: 'AUTHORITATIVE', updatedAt: 'new' })
    const user = userEvent.setup()
    const queryClient = renderPage()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    const sku = await screen.findByRole('textbox', { name: 'SKU' })
    await user.clear(sku)
    await user.type(sku, 'CHANGED')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await waitFor(() => expect(sku).toHaveValue('AUTHORITATIVE'))
    expect(update).toHaveBeenCalledWith(7, { sku: 'CHANGED' })
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled()
    expect(queryClient.getQueryData(productsKeys.detail(7))).toMatchObject({ sku: 'AUTHORITATIVE' })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: productsKeys.lists() })
    expect(toastMocks.success).toHaveBeenCalledWith('Product updated successfully.')
  })

  it('omits unchanged country pricing with a non-null discount timestamp on a SKU update', async () => {
    const priced = {
      ...product,
      prices: [
        {
          country_id: 1,
          base_price: '140.00',
          discount_percentage: 10,
          discount_end_at: '2026-12-31T20:00:37+03:00',
          personalization_fee: '20.00',
        },
      ],
    }
    vi.mocked(productsService.show).mockResolvedValue(priced)
    const update = vi.spyOn(productsService, 'update').mockResolvedValue({ ...priced, sku: 'CHANGED' })
    const user = userEvent.setup()
    renderPage()
    const sku = await screen.findByRole('textbox', { name: 'SKU' })
    await user.clear(sku)
    await user.type(sku, 'CHANGED')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await waitFor(() => expect(update).toHaveBeenCalledWith(7, { sku: 'CHANGED' }))
  })

  it('sends the cart quantity limit only when changed', async () => {
    const update = vi.spyOn(productsService, 'update').mockResolvedValue({ ...product, maxCartItemQuantity: 12 })
    const user = userEvent.setup()
    renderPage()
    const limit = await screen.findByRole('spinbutton', { name: 'Maximum Cart Item Quantity' })
    await user.clear(limit)
    await user.type(limit, '12')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await waitFor(() => expect(update).toHaveBeenCalledWith(7, { maxCartItemQuantity: 12 }))
  })

  it('enables Save only for dirty valid values', async () => {
    const user = userEvent.setup()
    renderPage()
    const arabicName = await screen.findByRole('textbox', { name: 'Arabic Name' })
    const save = screen.getByRole('button', { name: 'Save Changes' })
    await user.clear(arabicName)
    expect(save).toBeDisabled()
    await user.type(arabicName, 'اسم صالح')
    await waitFor(() => expect(save).toBeEnabled())
  })

  it('preserves dirty edits on failed saves and background detail changes', async () => {
    vi.spyOn(productsService, 'update').mockRejectedValueOnce(new Error('unsafe detail'))
    const user = userEvent.setup()
    const queryClient = renderPage()
    const sku = await screen.findByRole('textbox', { name: 'SKU' })
    await user.clear(sku)
    await user.type(sku, 'UNSAVED')
    queryClient.setQueryData(productsKeys.detail(7), { ...product, sku: 'REFETCHED', updatedAt: 'later' })
    await waitFor(() => expect(sku).toHaveValue('UNSAVED'))
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await waitFor(() =>
      expect(toastMocks.error).toHaveBeenCalledWith('Product could not be updated. Your changes have been preserved.')
    )
    expect(sku).toHaveValue('UNSAVED')
    expect(screen.queryByText('unsafe detail')).not.toBeInTheDocument()
  })

  it('requires confirmation and removes only the confirmed remote image after success', async () => {
    const remove = vi.spyOn(productMediaService, 'delete').mockResolvedValue({ success: true, message: 'deleted' })
    const user = userEvent.setup()
    const queryClient = renderPage()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    await screen.findByRole('img', { name: 'Existing product image 12' })
    await user.click(screen.getByRole('button', { name: 'Delete existing product image 12' }))
    expect(remove).not.toHaveBeenCalled()
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete image' }))
    await waitFor(() =>
      expect(screen.queryByRole('img', { name: 'Existing product image 12' })).not.toBeInTheDocument()
    )
    expect(screen.getByRole('img', { name: 'Existing product image 13' })).toBeInTheDocument()
    expect(remove).toHaveBeenCalledWith(12)
    expect(invalidate).toHaveBeenCalledTimes(1)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: productsKeys.lists() })
  })

  it('scopes pending state to the selected image and prevents duplicate submission', async () => {
    let resolveDelete!: (value: { success: boolean; message: string }) => void
    const remove = vi.spyOn(productMediaService, 'delete').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveDelete = resolve
        })
    )
    const user = userEvent.setup()
    renderPage()
    const firstAction = await screen.findByRole('button', { name: 'Delete existing product image 12' })
    const secondAction = screen.getByRole('button', { name: 'Delete existing product image 13' })
    await user.click(firstAction)
    const confirm = within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete image' })

    await user.click(confirm)
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1))
    expect(firstAction).toBeDisabled()
    expect(firstAction.querySelector('.animate-spin')).toBeInTheDocument()
    expect(secondAction).toBeEnabled()
    expect(confirm).toBeDisabled()
    await user.click(confirm)
    expect(remove).toHaveBeenCalledTimes(1)

    await act(async () => resolveDelete({ success: true, message: 'deleted' }))
    await waitFor(() =>
      expect(screen.queryByRole('img', { name: 'Existing product image 12' })).not.toBeInTheDocument()
    )
  })

  it('keeps the remote image after a failed media delete', async () => {
    vi.spyOn(productMediaService, 'delete').mockRejectedValueOnce(new Error('unsafe media detail'))
    const user = userEvent.setup()
    renderPage()
    await screen.findByRole('img', { name: 'Existing product image 12' })
    await user.click(screen.getByRole('button', { name: 'Delete existing product image 12' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete image' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('img', { name: 'Existing product image 12' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Existing product image 13' })).toBeInTheDocument()
    expect(screen.queryByText('unsafe media detail')).not.toBeInTheDocument()
  })

  it.each(['en', 'ar'])('confirms gallery replacement before sending the selected files (%s)', async (language) => {
    await i18n.changeLanguage(language)
    const image = new File(['replacement'], 'replacement.png', { type: 'image/png' })
    const gallery = [{ id: 99, url: 'https://example.test/replacement.png' }]
    const put = vi.spyOn(productsHttpTransport, 'update').mockResolvedValue({
      success: true,
      message: 'ok',
      data: { ...realDashboardProductShow, id: 7, sku: 'DRAFT', variants: [], images: gallery },
    })
    const user = userEvent.setup()
    const client = renderPage()
    const sku = await screen.findByRole('textbox', { name: i18n.t('products.create.fields.sku') })
    await user.clear(sku)
    await user.type(sku, 'DRAFT')
    await user.upload(screen.getByLabelText(i18n.t('imageUploader.browse')), image)
    const save = screen.getByRole('button', { name: i18n.t('products.actions.save') })
    await user.click(save)
    const dialog = await screen.findByRole('alertdialog', {
      name: language === 'ar' ? 'هل تريد استبدال معرض صور المنتج؟' : 'Replace the product gallery?',
    })
    expect(dialog).toHaveAccessibleDescription(
      language === 'ar'
        ? 'ستحل الصور الجديدة محل جميع الصور الحالية عند الحفظ. عدد الصور الحالية: 2. عدد الصور الجديدة: 1.'
        : 'All current images will be replaced when you save. Current images: 2. New images: 1.'
    )
    await user.click(within(dialog).getByRole('button', { name: i18n.t('products.actions.cancel') }))
    expect(put).not.toHaveBeenCalled()
    expect(sku).toHaveValue('DRAFT')
    expect(
      screen.getByRole('button', { name: i18n.t('imageUploader.removeNamed', { name: image.name }) })
    ).toBeEnabled()
    await user.click(save)
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: i18n.t('products.edit.replaceAction'),
      })
    )
    await screen.findByRole('img', { name: i18n.t('products.edit.existingImageAlt', { id: 99 }) })
    expect(put).toHaveBeenCalledOnce()
    const [id, body] = put.mock.calls[0]
    expect(id).toBe(7)
    expect(body).toBeInstanceOf(FormData)
    expect((body as FormData).getAll('images[]')).toEqual([image])
    expect((body as FormData).get('sku')).toBe('DRAFT')
    expect(client.getQueryData(productsKeys.detail(7))).toMatchObject({ images: gallery })
    for (const old of product.images)
      expect(screen.queryByRole('img', { name: i18n.t('products.edit.existingImageAlt', { id: old.id }) })).toBeNull()
  })

  it('retains the selected replacement and existing gallery after a failed confirmed update', async () => {
    const put = vi.spyOn(productsHttpTransport, 'update').mockRejectedValue(new Error('failed'))
    const user = userEvent.setup()
    renderPage()
    await user.upload(await screen.findByLabelText('Browse images'), new File(['C'], 'C.png', { type: 'image/png' }))
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Replace gallery and save' })
    )
    await waitFor(() => expect(toastMocks.error).toHaveBeenCalledOnce())
    expect(put).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: 'Remove C.png' })).toBeEnabled()
    expect(screen.getByRole('img', { name: 'Existing product image 12' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Existing product image 13' })).toBeInTheDocument()
  })

  it('removes an unsaved local image and saves other changes without gallery confirmation', async () => {
    const remove = vi.spyOn(productMediaService, 'delete')
    const put = vi.spyOn(productsHttpTransport, 'update').mockResolvedValue({
      success: true,
      message: 'ok',
      data: { ...realDashboardProductShow, id: 7, variants: [], images: product.images },
    })
    const user = userEvent.setup()
    renderPage()
    await screen.findByRole('textbox', { name: 'SKU' })
    await user.upload(screen.getByLabelText('Browse images'), new File(['new'], 'new.png', { type: 'image/png' }))
    await user.click(await screen.findByRole('button', { name: 'Remove new.png' }))
    expect(screen.queryByRole('img', { name: 'new.png' })).not.toBeInTheDocument()
    expect(remove).not.toHaveBeenCalled()
    await user.type(screen.getByRole('textbox', { name: 'SKU' }), '-edited')
    await user.click(screen.getByRole('button', { name: 'Save Changes' }))
    await waitFor(() => expect(put).toHaveBeenCalledWith(7, { sku: 'ORIGINAL-edited', hide_price_on_packaging: false }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
})
