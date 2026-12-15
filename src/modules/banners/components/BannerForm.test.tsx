import type { ComponentProps } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { dashboardCountryRecordsKey } from '@/modules/countries/useDashboardCountryRecord'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import i18n from '@/config/i18'
import type { Banner } from '../types/banner.types'
import { BannerForm } from './BannerForm'

const options = vi.hoisted(() => ({ absent: false, pending: false }))
vi.mock('@/modules/products/hooks/useProducts', () => ({
  useProducts: () => ({
    data: {
      pages: [{ items: options.absent ? [] : [{ id: 37, name: { en: 'Saved product', ar: 'المنتج المحفوظ' } }] }],
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    hasNextPage: false,
  }),
}))
vi.mock('@/modules/products/hooks/useProduct', () => ({
  useProduct: (id: number | null) => ({
    data: id && !options.pending ? { id, name: { en: 'Saved product', ar: 'المنتج المحفوظ' } } : undefined,
    isLoading: Boolean(id && options.pending),
    isFetching: Boolean(id && options.pending),
    isError: false,
  }),
}))
vi.mock('@/modules/categories/hooks/useCategories', () => ({
  useCategories: () => ({
    data: {
      pages: [{ items: options.absent ? [] : [{ id: 12, name: { en: 'Saved category', ar: 'التصنيف المحفوظ' } }] }],
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    hasNextPage: false,
  }),
}))
vi.mock('@/modules/categories/hooks/useCategory', () => ({
  useCategory: (id: number | null) => ({
    data: id && !options.pending ? { data: { id, name: { en: 'Saved category', ar: 'التصنيف المحفوظ' } } } : undefined,
    isLoading: Boolean(id && options.pending),
    isFetching: Boolean(id && options.pending),
    isError: false,
  }),
}))

const saved: Banner = {
  id: 42,
  placement: 'splash',
  title: { ar: 'عنوان', en: 'Title' },
  link_url: null,
  position: 'hero',
  product_id: 37,
  category_id: null,
  platform: 'mobile',
  starts_at: null,
  ends_at: null,
  is_active: false,
  sort_order: 9,
  image_url: 'https://example.test/banner.png',
  created_at: '',
  updated_at: '',
}

function select(field: string) {
  return screen.getByRole('combobox', { name: (name) => name.startsWith(i18n.t('banners.fields.' + field)) })
}

it('keeps an unavailable linked-product draft unpublished until server blockers clear', async () => {
  await i18n.changeLanguage('en')
  renderForm({ ...saved, publication_blockers: ['linked_product_unavailable'] })
  expect(screen.getByRole('checkbox', { name: i18n.t('banners.fields.active') })).toBeDisabled()
  expect(screen.getByText(i18n.t('dashboard.completion.publicationBlocked'))).toBeVisible()
})

it('lets staff deactivate a blocked active banner and requires the server blocker to clear before publishing', async () => {
  const { onSubmit } = renderForm({ ...saved, is_active: true, publication_blockers: ['linked_product_unavailable'] })
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Submit' }))
  expect(onSubmit).not.toHaveBeenCalled()
  await user.click(screen.getByRole('checkbox', { name: i18n.t('banners.fields.active') }))
  await user.click(screen.getByRole('button', { name: 'Submit' }))
  await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
  expect(onSubmit.mock.calls[0][0]).toMatchObject({ is_active: false, product_id: 37 })
})

function renderForm(banner = saved) {
  const client = new QueryClient()
  client.setQueryData(dashboardCountryRecordsKey, [])
  const onDirtyChange = vi.fn()
  const onSubmit = vi.fn<ComponentProps<typeof BannerForm>['onSubmit']>(async () => {})
  const form = () => (
    <QueryClientProvider client={client}>
      <BannerForm
        formId="test-banner"
        mode="edit"
        banner={banner}
        isSubmitting={false}
        onDirtyChange={onDirtyChange}
        onSubmit={onSubmit}
      />
      <button type="submit" form="test-banner">
        Submit
      </button>
    </QueryClientProvider>
  )
  const view = render(form())
  return { ...view, onSubmit, onDirtyChange, hydrate: () => view.rerender(form()) }
}

beforeEach(async () => {
  options.absent = false
  options.pending = false
  await i18n.changeLanguage('en')
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  Element.prototype.scrollIntoView = vi.fn()
  HTMLElement.prototype.hasPointerCapture = vi.fn(() => false)
  HTMLElement.prototype.setPointerCapture = vi.fn()
  HTMLElement.prototype.releasePointerCapture = vi.fn()
})

describe('Banner edit hydration', () => {
  it('reveals and focuses the English browse button for an image_en server error', async () => {
    const { onSubmit } = renderForm()
    onSubmit.mockRejectedValue({
      isAxiosError: true,
      response: { status: 422, data: { errors: { image_en: ['Invalid image'] } } },
    })
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(screen.getByRole('tab', { name: 'English' })).toHaveAttribute('aria-selected', 'true'))
    expect(document.activeElement).toHaveAccessibleName(i18n.t('imageUploader.browse'))
    expect(document.activeElement).toHaveAccessibleDescription(i18n.t('validations.server'))
  })
  it('focuses the earlier actionable field regardless of server error order', async () => {
    const { onSubmit } = renderForm()
    onSubmit.mockRejectedValue({
      isAxiosError: true,
      response: { status: 422, data: { errors: { image_en: ['Invalid image'], 'title[ar]': ['Invalid title'] } } },
    })
    await userEvent.click(screen.getByRole('tab', { name: 'English' }))
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(screen.getByRole('textbox', { name: /^Arabic Title/ })).toHaveFocus())
  })
  it.each(['product', 'category'] as const)('prefills %s and preserves untouched fields on submit', async (type) => {
    const user = userEvent.setup()
    const record = {
      ...saved,
      product_id: type === 'product' ? 37 : null,
      category_id: type === 'category' ? 12 : null,
    }
    const view = renderForm(record)
    expect(select('position')).toHaveTextContent('Hero')
    expect(select('destinationType')).toHaveTextContent(type === 'product' ? 'Product' : 'Category')
    expect(select(type)).toHaveTextContent('Saved ' + type)
    expect(screen.queryByRole('combobox', { name: /^Placement/ })).not.toBeInTheDocument()
    expect(view.onDirtyChange).not.toHaveBeenCalledWith(true)
    await user.click(screen.getByRole('tab', { name: 'English' }))
    await user.type(screen.getByRole('textbox', { name: /^English Title/ }), ' edited')
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(view.onSubmit).toHaveBeenCalled())
    expect(view.onSubmit.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({
        position: 'hero',
        destination_type: type,
        product_id: record.product_id,
        category_id: record.category_id,
        platform: 'mobile',
        is_active: false,
        sort_order: 9,
        starts_at: '',
        ends_at: '',
      })
    )
  })

  it.each([
    ['product', 'en', 'Saved product'],
    ['product', 'ar', 'المنتج المحفوظ'],
    ['category', 'en', 'Saved category'],
    ['category', 'ar', 'التصنيف المحفوظ'],
  ] as const)(
    'hydrates an off-page %s in %s without erasing its ID or marking dirty',
    async (type, language, label) => {
      options.absent = true
      options.pending = true
      await i18n.changeLanguage(language)
      const view = renderForm({
        ...saved,
        product_id: type === 'product' ? 37 : null,
        category_id: type === 'category' ? 12 : null,
      })
      expect(view.onDirtyChange).not.toHaveBeenCalledWith(true)
      options.pending = false
      view.hydrate()
      await waitFor(() => expect(select(type)).toHaveTextContent(label))
      expect(view.onDirtyChange).not.toHaveBeenCalledWith(true)
      await userEvent.setup().click(screen.getByRole('button', { name: 'Submit' }))
      await waitFor(() => expect(view.onSubmit).toHaveBeenCalled())
      expect(view.onSubmit.mock.calls[0]?.[0]).toEqual(
        expect.objectContaining({
          product_id: type === 'product' ? 37 : null,
          category_id: type === 'category' ? 12 : null,
        })
      )
    }
  )

  it('clears the old destination when switching in either direction', async () => {
    const user = userEvent.setup()
    const view = renderForm()
    await user.click(select('destinationType'))
    await user.click(screen.getByRole('option', { name: 'Category' }))
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    expect(view.onSubmit).not.toHaveBeenCalled()
    await user.click(select('category'))
    await user.click(screen.getByRole('option', { name: 'Saved category' }))
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(view.onSubmit).toHaveBeenCalledTimes(1))
    expect(view.onSubmit.mock.calls[0]?.[0]).toEqual(expect.objectContaining({ product_id: null, category_id: 12 }))
    await user.click(select('destinationType'))
    await user.click(screen.getByRole('option', { name: 'Product' }))
    expect(select('product')).not.toHaveTextContent('Saved product')
    await user.click(select('product'))
    await user.click(screen.getByRole('option', { name: 'Saved product' }))
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(view.onSubmit).toHaveBeenCalledTimes(2))
    expect(view.onSubmit.mock.calls[1]?.[0]).toEqual(expect.objectContaining({ product_id: 37, category_id: null }))
  })

  it.each([
    { product_id: null, category_id: null },
    { product_id: 37, category_id: 12 },
  ])('requires explicit correction of invalid destination %s', async (destination) => {
    const user = userEvent.setup()
    const view = renderForm({ ...saved, ...destination })
    expect(select('destinationType')).not.toHaveTextContent(/Product|Category/)
    expect(view.onDirtyChange).not.toHaveBeenCalledWith(true)
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    expect(view.onSubmit).not.toHaveBeenCalled()
    await user.click(select('destinationType'))
    await user.click(screen.getByRole('option', { name: 'Category' }))
    await user.click(select('category'))
    await user.click(screen.getByRole('option', { name: 'Saved category' }))
    await user.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(view.onSubmit).toHaveBeenCalled())
    expect(view.onSubmit.mock.calls[0]?.[0]).toEqual(expect.objectContaining({ product_id: null, category_id: 12 }))
  })

  it('does not invent a position for missing or normalized-invalid data', async () => {
    const view = renderForm({ ...saved, position: null })
    expect(select('position')).not.toHaveTextContent('Hero')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Submit' }))
    expect(view.onSubmit).not.toHaveBeenCalled()
  })
})
