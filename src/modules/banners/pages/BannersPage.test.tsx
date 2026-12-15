import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import '@/config/i18'
import i18n from '@/config/i18'
import { bannersService } from '@/modules/banners/api/banners.service'
import BannersPage from '@/modules/banners/pages/BannersPage'
import type { Banner, BannerPayload } from '@/modules/banners/types/banner.types'
import { dashboardCountryRecordsKey } from '@/modules/countries/useDashboardCountryRecord'
import { productsKeys } from '@/modules/products/queries/products.keys'

const toastMocks = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('sonner', () => ({ toast: toastMocks }))

vi.mock('@/modules/products/hooks/useProducts', () => ({
  useProducts: () => ({
    data: { pages: [{ items: [{ id: 37, name: { en: 'Selected product', ar: 'المنتج المحدد' } }] }] },
    isLoading: false,
    isFetching: false,
    hasNextPage: false,
    isError: false,
  }),
}))
vi.mock('@/modules/products/hooks/useProduct', () => ({
  useProduct: (id: number | null) =>
    useQuery({
      queryKey: productsKeys.detail(id ?? 0),
      enabled: id !== null,
      queryFn: async () => ({
        id,
        name: { en: 'Selected product', ar: 'المنتج المحدد' },
        isActive: true,
        prices: [{ country_id: 1 }],
      }),
    }),
}))
vi.mock('@/modules/categories/hooks/useCategories', () => ({
  useCategories: () => ({
    data: { pages: [{ items: [{ id: 12, name: { en: 'Selected category', ar: 'التصنيف المحدد' } }] }] },
    isLoading: false,
    isFetching: false,
    hasNextPage: false,
    isError: false,
  }),
}))
vi.mock('@/modules/categories/hooks/useCategory', () => ({
  useCategory: () => ({ isLoading: false, isFetching: false, isError: false }),
}))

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

const banner = (id: number, title = `Banner ${id}`): Banner => ({
  id,
  placement: 'home',
  title: { ar: `لافتة ${id}`, en: title },
  link_url: null,
  position: 'hero',
  product_id: 37,
  category_id: null,
  platform: 'both',
  starts_at: null,
  ends_at: null,
  is_active: true,
  sort_order: id,
  image_url: `https://example.test/banner-${id}.jpg`,
  created_at: '2026-09-06T20:01:03+00:00',
  updated_at: '2026-09-06T20:01:03+00:00',
})

let banners: Banner[] = []

function installServiceFixtures() {
  const perPage = 15
  vi.spyOn(bannersService, 'list').mockImplementation(async (page) => {
    const start = (page - 1) * perPage
    const items = banners.slice(start, start + perPage)
    const totalPages = Math.max(1, Math.ceil(banners.length / perPage))
    return {
      items,
      paginate: {
        current_page: page,
        total_pages: totalPages,
        per_page: perPage,
        total: banners.length,
        count: items.length,
        next_page_url: page < totalPages ? String(page + 1) : null,
        prev_page_url: page > 1 ? String(page - 1) : null,
      },
      extra: null,
    }
  })
  vi.spyOn(bannersService, 'show').mockImplementation(async (id) => {
    const item = banners.find((candidate) => candidate.id === id)
    if (!item) throw new Error('Banner not found')
    return { success: true, message: 'ok', data: item }
  })
  vi.spyOn(bannersService, 'create').mockImplementation(async (payload: BannerPayload) => {
    const id = Math.max(0, ...banners.map((item) => item.id)) + 1
    const created: Banner = {
      ...payload,
      placement: 'home',
      link_url: null,
      id,
      image_url: `https://example.test/banner-${id}.jpg`,
      created_at: '2026-09-28T00:00:00+00:00',
      updated_at: '2026-09-28T00:00:00+00:00',
    }
    banners.unshift(created)
    return { success: true, message: 'created', data: created }
  })
  vi.spyOn(bannersService, 'update').mockImplementation(async (id, payload) => {
    const index = banners.findIndex((item) => item.id === id)
    if (index < 0) throw new Error('Banner not found')
    const updated: Banner = {
      ...banners[index],
      ...payload,
      placement: 'home',
      image_url: payload.image ? `https://example.test/banner-${id}-replacement.jpg` : banners[index].image_url,
    }
    banners[index] = updated
    return { success: true, message: 'updated', data: updated }
  })
  vi.spyOn(bannersService, 'delete').mockImplementation(async (id) => {
    banners = banners.filter((item) => item.id !== id)
    return { success: true, message: 'deleted' }
  })
}

function RouteSearch() {
  return <output data-testid="route-search">{useLocation().search}</output>
}

function renderPage(initialEntry = '/dashboard/banners') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  })
  queryClient.setQueryDefaults(dashboardCountryRecordsKey, { gcTime: Infinity })
  queryClient.setQueryData(dashboardCountryRecordsKey, [
    { id: 1, code: 'SA', is_active: true, name: { ar: 'السعودية', en: 'Saudi Arabia' } },
  ])
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <RouteSearch />
          <BannersPage />
        </MemoryRouter>
      </QueryClientProvider>
    ),
  }
}

async function openAction(user: ReturnType<typeof userEvent.setup>, title: string, action: string) {
  await user.click((await screen.findAllByRole('button', { name: `Actions for ${title}` }))[0])
  await user.click(await screen.findByRole('menuitem', { name: `${action} ${title}` }))
}

async function fillRequiredCreate(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('combobox', { name: /^Position/ }))
  await user.click(await screen.findByRole('option', { name: 'Hero' }))
  await user.click(screen.getByRole('combobox', { name: /^Product/ }))
  await user.click(await screen.findByRole('option', { name: 'Selected product' }))
  await user.type(screen.getByRole('textbox', { name: /^Arabic Title/ }), 'عنوان جديد')
  await user.click(screen.getByRole('tab', { name: 'English' }))
  await user.type(screen.getByRole('textbox', { name: /^English Title/ }), 'New banner')
  await user.click(screen.getByRole('tab', { name: 'Arabic' }))
  await user.upload(
    within(screen.getByRole('group', { name: 'Image' })).getByLabelText('Browse images'),
    new File(['image'], 'banner.png', { type: 'image/png' })
  )
}

describe('BannersPage', () => {
  beforeEach(async () => {
    banners = [
      {
        ...banner(42, 'New collection arrived'),
        title: { ar: 'مجموعة جديدة وصلت', en: 'New collection arrived' },
      },
    ]
    installServiceFixtures()
    toastMocks.success.mockReset()
    toastMocks.error.mockReset()
    URL.createObjectURL = vi.fn(() => 'blob:banner-preview')
    URL.revokeObjectURL = vi.fn()
    await i18n.changeLanguage('en')
  })

  afterEach(() => vi.restoreAllMocks())

  it('renders mirrored responsive data, localized titles, infinite pagination, and no search', async () => {
    banners = Array.from({ length: 16 }, (_, index) => banner(index + 1))
    const list = vi.mocked(bannersService.list)
    renderPage()
    expect(screen.getByTestId('query-loading-state')).toBeInTheDocument()
    expect(document.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(8)
    expect(await screen.findAllByText('Banner 16')).toHaveLength(2)
    expect(list).toHaveBeenCalledTimes(2)
    expect(document.querySelector('[data-slot="responsive-data-desktop"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="responsive-data-mobile-cards"]')).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Filter' })).toBeInTheDocument()
  })

  it('keeps drafts unapplied, retains filters on next pages, restarts pagination, and resets', async () => {
    banners = Array.from({ length: 16 }, (_, index) => banner(index + 1))
    const list = vi.mocked(bannersService.list)
    const user = userEvent.setup()
    renderPage('/dashboard/banners?page=4&platform=web&is_active=0&active_now=1')

    await waitFor(() =>
      expect(
        list.mock.calls.some(
          ([page, , filters]) =>
            page === 2 && filters?.platform === 'web' && filters.isActive === false && filters.activeNow === true
        )
      ).toBe(true)
    )

    await user.click(screen.getByRole('button', { name: 'Filter (3)' }))
    const appliedRequestCount = list.mock.calls.length
    await user.click(screen.getByRole('combobox', { name: 'Sort by' }))
    await user.click(await screen.findByRole('option', { name: 'Starts at' }))
    expect(list).toHaveBeenCalledTimes(appliedRequestCount)
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    await waitFor(() =>
      expect(
        list.mock.calls.some(
          ([page, , filters]) =>
            page === 1 &&
            filters?.platform === 'web' &&
            filters.isActive === false &&
            filters.activeNow === true &&
            filters.sortBy === 'starts_at'
        )
      ).toBe(true)
    )
    await waitFor(() =>
      expect(
        list.mock.calls.some(
          ([page, , filters]) =>
            page === 2 &&
            filters?.platform === 'web' &&
            filters.isActive === false &&
            filters.activeNow === true &&
            filters.sortBy === 'starts_at'
        )
      ).toBe(true)
    )

    await user.click(screen.getByRole('button', { name: 'Filter (3)' }))
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    await waitFor(() =>
      expect(
        list.mock.calls.some(
          ([page, , filters]) =>
            page === 1 &&
            filters?.platform === null &&
            filters.isActive === null &&
            filters.activeNow === null &&
            filters.sortBy === 'starts_at'
        )
      ).toBe(true)
    )
  })

  it('clears only narrowing filters and keeps sort, scope and unowned search', async () => {
    banners = []
    renderPage('/dashboard/banners?country=sa&content_scope=all&sort_dir=asc&search=keep&other=x&is_active=0&page=4')
    expect(await screen.findByText('No banners match these filters')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Filter (1)' })).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await screen.findByText('No banners yet')).toBeVisible()
    expect(screen.getByTestId('route-search').textContent).toBe(
      '?country=sa&content_scope=all&sort_dir=asc&search=keep&other=x'
    )
  })

  it('keeps pagination for sort-only apply and clearing an unapplied draft', async () => {
    banners = []
    renderPage('/dashboard/banners?sort_dir=asc&page=4')
    await screen.findByText('No banners yet')
    const trigger = screen.getByRole('button', { name: 'Filter' })
    await userEvent.click(trigger)
    await userEvent.click(screen.getByRole('combobox', { name: 'Platform' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Web' }))
    expect(trigger).toHaveTextContent(/^Filter$/)
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }))
    expect(screen.getByTestId('route-search').textContent).toBe('?sort_dir=asc&page=4')
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('keeps cached empty data through refresh failure and retry', async () => {
    banners = []
    const { queryClient } = renderPage()
    await screen.findByText('No banners yet')
    vi.mocked(bannersService.list).mockRejectedValueOnce(new Error('refresh failed'))
    await act(() => queryClient.refetchQueries({ predicate: (query) => query.queryKey.includes('banners') }))
    expect(await screen.findByTestId('query-state-refetch-error')).toBeVisible()
    expect(screen.getByText('No banners yet')).toBeVisible()
    banners = [banner(2)]
    await userEvent.click(screen.getByRole('button', { name: /try again/i }))
    await screen.findAllByText('Banner 2')
    expect(screen.queryByTestId('query-state-refetch-error')).toBeNull()
  })

  it('restores keyboard focus to the empty-state Create button', async () => {
    banners = []
    renderPage()
    const empty = await screen.findByRole('region', { name: 'No banners yet' })
    const trigger = within(empty).getByRole('button', { name: 'Create Banner' })
    await userEvent.click(trigger)
    await screen.findByRole('dialog')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('uses the shared empty and safe retry states', async () => {
    banners = []
    vi.mocked(bannersService.list).mockRejectedValueOnce(new Error('unsafe details'))
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByTestId('query-state-loading-error')).toBeInTheDocument()
    expect(screen.queryByText('unsafe details')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /try again/i }))
    expect(await screen.findByText('No banners yet')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Create Banner' })).toHaveLength(2)
  })

  it('validates localized titles, sort order, image, and schedule ordering', async () => {
    const create = vi.spyOn(bannersService, 'create')
    const user = userEvent.setup()
    renderPage()
    await screen.findAllByText('New collection arrived')
    await user.click(screen.getByRole('button', { name: 'Create Banner' }))
    await user.clear(screen.getByRole('spinbutton', { name: /^Sort Order/ }))
    await user.type(screen.getByRole('spinbutton', { name: /^Sort Order/ }), '-1')
    await user.click(screen.getByRole('button', { name: /^Create$/ }))
    expect(await screen.findByText('Arabic title is required.')).toBeInTheDocument()
    expect(screen.queryByText('English title is required.')).not.toBeInTheDocument()
    expect(screen.getByText('Sort order cannot be negative.')).toBeInTheDocument()
    expect(screen.getByText(/An image is required/)).toBeInTheDocument()

    await fillRequiredCreate(user)
    await user.type(screen.getByLabelText('Start Date/Time'), '2026-10-20T10:00')
    await user.type(screen.getByLabelText('End Date/Time'), '2026-10-19T10:00')
    await user.click(screen.getByRole('button', { name: /^Create$/ }))
    expect(await screen.findByText('End date cannot be earlier than start date.')).toBeInTheDocument()
    expect(create).not.toHaveBeenCalled()
  })

  it('creates without a placement selector and with selected platform, required destination/position and optional schedule, normalized order, and image', async () => {
    const create = vi.spyOn(bannersService, 'create')
    const user = userEvent.setup()
    renderPage()
    await screen.findAllByText('New collection arrived')
    await user.click(screen.getByRole('button', { name: 'Create Banner' }))
    await fillRequiredCreate(user)
    expect(screen.queryByRole('combobox', { name: /^Placement/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: /^Platform/ }))
    await user.click(screen.getByRole('option', { name: 'Web' }))
    const order = screen.getByRole('spinbutton', { name: /^Sort Order/ })
    await user.clear(order)
    await user.type(order, '3')
    await user.click(screen.getByRole('button', { name: /^Create$/ }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: { ar: 'عنوان جديد', en: 'New banner' },
        platform: 'web',
        position: 'hero',
        product_id: 37,
        category_id: null,
        sort_order: 3,
        image: expect.objectContaining({ name: 'banner.png' }),
      })
    )
    expect(await screen.findAllByText('New banner')).toHaveLength(2)
  })

  it('create another resets fields and image preview while revoking its object URL', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findAllByText('New collection arrived')
    await user.click(screen.getByRole('button', { name: 'Create Banner' }))
    await fillRequiredCreate(user)
    await screen.findByRole('img', { name: 'banner.png' })
    await user.click(screen.getByRole('button', { name: 'Create & Create Another' }))

    await waitFor(() => expect(screen.getByRole('textbox', { name: /^Arabic Title/ })).toHaveValue(''))
    await user.click(screen.getByRole('tab', { name: 'English' }))
    expect(screen.getByRole('textbox', { name: /^English Title/ })).toHaveValue('')
    expect(screen.queryByRole('img', { name: 'banner.png' })).not.toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:banner-preview'))
  })

  it('loads show data, renders the remote image, and blocks pristine edits', async () => {
    const show = vi.spyOn(bannersService, 'show')
    const update = vi.spyOn(bannersService, 'update')
    const user = userEvent.setup()
    renderPage()
    await openAction(user, 'New collection arrived', 'Edit')
    await user.click(await screen.findByRole('tab', { name: 'English' }))
    expect(screen.getByRole('textbox', { name: /^English Title/ })).toHaveValue('New collection arrived')
    expect(show).toHaveBeenCalledWith(42, expect.any(AbortSignal))
    expect(screen.getByRole('img', { name: 'New collection arrived' })).toHaveAttribute(
      'src',
      expect.stringMatching(/^https:/)
    )
    expect(screen.queryByRole('combobox', { name: /^Placement/ })).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: /^Position/ })).toHaveTextContent('Hero')
    expect(screen.getByRole('combobox', { name: /^Destination Type/i })).toHaveTextContent('Product')
    expect(screen.getByRole('combobox', { name: /^Product/ })).toHaveTextContent('Selected product')
    expect(screen.getByRole('button', { name: 'Update' })).toBeDisabled()
    expect(update).not.toHaveBeenCalled()
  })

  it('enables edit for fields and replacement images without resubmitting unchanged remote URLs', async () => {
    const update = vi.spyOn(bannersService, 'update')
    const user = userEvent.setup()
    renderPage()
    await openAction(user, 'New collection arrived', 'Edit')
    await user.click(await screen.findByRole('tab', { name: 'English' }))
    const englishTitle = screen.getByRole('textbox', { name: /^English Title/ })
    await user.clear(englishTitle)
    await user.type(englishTitle, 'Updated banner')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Update' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Update' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(update).toHaveBeenCalledWith(42, expect.not.objectContaining({ image: expect.anything() }))

    await openAction(user, 'Updated banner', 'Edit')
    await screen.findByRole('img', { name: 'Updated banner' })
    await user.upload(
      within(screen.getByRole('group', { name: 'Image' })).getByLabelText('Browse images'),
      new File(['replacement'], 'replacement.png', { type: 'image/png' })
    )
    await waitFor(() => expect(screen.getByRole('button', { name: 'Update' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Update' }))
    await waitFor(() => expect(update).toHaveBeenCalledTimes(2))
    expect(update.mock.calls[1][1].image).toMatchObject({ name: 'replacement.png' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('requires a replacement when the existing image is removed', async () => {
    const update = vi.spyOn(bannersService, 'update')
    const user = userEvent.setup()
    renderPage()
    await openAction(user, 'New collection arrived', 'Edit')
    await screen.findByRole('img', { name: 'New collection arrived' })
    await user.click(screen.getByRole('button', { name: 'Remove New collection arrived' }))
    await user.click(screen.getByRole('button', { name: 'Update' }))
    expect(await screen.findByText(/An image is required/)).toBeInTheDocument()
    expect(update).not.toHaveBeenCalled()
  })

  it('shows a safe detail retry state', async () => {
    vi.mocked(bannersService.show).mockRejectedValueOnce(new Error('unsafe detail'))
    const user = userEvent.setup()
    renderPage()
    await openAction(user, 'New collection arrived', 'Edit')
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByTestId('query-state-loading-error')).toBeInTheDocument()
    expect(within(dialog).queryByText('unsafe detail')).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: /try again/i }))
    await user.click(await within(dialog).findByRole('tab', { name: 'English' }))
    expect(within(dialog).getByRole('textbox', { name: /^English Title/ })).toHaveValue('New collection arrived')
  })

  it('requires delete confirmation and removes the banner', async () => {
    banners = [banner(8, 'Disposable banner')]
    const remove = vi.mocked(bannersService.delete)
    const user = userEvent.setup()
    renderPage()
    await openAction(user, 'Disposable banner', 'Delete')
    const dialog = await screen.findByRole('alertdialog')
    await user.dblClick(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(remove).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(screen.queryByText('Disposable banner')).not.toBeInTheDocument()
  })

  it('uses Arabic titles and keeps directional form controls usable in RTL', async () => {
    await i18n.changeLanguage('ar')
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findAllByText('مجموعة جديدة وصلت')).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'إنشاء لافتة' }))
    expect(screen.getByRole('textbox', { name: /^العنوان بالعربية/ })).toHaveAttribute('dir', 'rtl')
    await user.click(screen.getByRole('tab', { name: i18n.t('dashboard.content.en') }))
    expect(screen.getByRole('textbox', { name: /^العنوان بالإنجليزية/ })).toHaveAttribute('dir', 'ltr')
    expect(screen.getByRole('spinbutton', { name: /^ترتيب العرض/ })).toHaveAttribute('dir', 'ltr')
    expect(screen.getByRole('group', { name: 'الصورة' })).toBeInTheDocument()
  })
})
