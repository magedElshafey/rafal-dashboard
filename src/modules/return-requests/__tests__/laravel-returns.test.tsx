import { beforeEach, afterEach, it, expect, vi } from 'vitest'
import { screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import { laravelReturns, permitted, executable, type ReturnDetail, type Preview } from '../api/laravel-returns.service'
import { useState } from 'react'
import axios from 'axios'
import { createHttpClient } from '@/utils/create-http-client'
import { DashboardCountry } from '@/modules/countries/dashboard-country'
import type { Country } from '@/modules/countries/country-contract'
import { laravelCountriesService, type LaravelCountry } from '@/modules/countries/laravel-countries.service'
import NegotiatedReturnsPage from '../pages/NegotiatedReturnsPage'
import ExpectedReturnsPage from '../pages/ExpectedReturnsPage'
import { LaravelReturnWorkspace } from '../components/LaravelReturnWorkspace'
import { renderReturnRequests, installDomMocks } from './test-utils'
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
const row: ReturnDetail = {
  id: 13,
  reference: 'R-13',
  order_number: 'ORD',
  estimated_total: null,
  customer: { name: '' },
  status: { value: 'requested', label: 'New' },
  can: { review: true },
  items: [
    { id: 81, order_item_id: 99, qty_requested: 2, product_name: 'Test item', qty_approved: null, rafal_fault: true },
  ],
}
const preview: Preview = {
  total: '127.65',
  vat: '16.65',
  fees: '0.00',
  fees_vat: '0.00',
  points: 0,
  refund_method: 'card',
  currency: 'SAR',
  exceeds_cap: false,
  lines: [{ order_item_id: 99, units: 1, amount: '127.65', vat: '16.65', points: 0 }],
  items: [
    {
      return_item_id: 81,
      order_item_id: 99,
      received: { sellable: 1, damaged: 0, not_matching: 0 },
      qty_excluded: 0,
      exclusion_reason: null,
      refundable: 1,
    },
  ],
  manual: true,
}
beforeEach(async () => {
  vi.resetAllMocks()
  installDomMocks()
  await i18n.changeLanguage('en')
  useAuth.setState({
    admin: { id: 1, name: 'Tester', email: '', roles: [] },
    isAuthenticated: true,
    sessionVersion: 1,
    returnAuthorizationGeneration: 1,
    countryProfile: 'legacy',
    effectivePermissions: ['returns.view', 'returns.receive', 'returns.manage', 'orders.refund'],
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
it.each([true, false])('reads observed list pagination and preserves nullable values (%s)', async (more) => {
  http.get.mockResolvedValue({
    data: { success: true, data: [row], meta: { current_page: 1, per_page: 15, has_more_pages: more } },
  })
  const list = await laravelReturns.list('SA', 37, false, { page: '1' }, new AbortController().signal)
  expect(list.meta.has_more_pages).toBe(more)
  expect(list.items[0].estimated_total).toBeNull()
  expect(list.items[0].customer?.name).toBe('')
})
const render = (detail: ReturnDetail, warehouse = false) =>
  renderReturnRequests(<LaravelReturnWorkspace detail={detail} country="SA" disabled={false} warehouse={warehouse} />)
const confirm = async () =>
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /^Confirm$/ }))
it('reviews every return item using the return-item identity and refreshes scoped reads', async () => {
  http.post.mockResolvedValue({ status: 200, data: { success: true } })
  const { client } = render(row)
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  fireEvent.change(screen.getByLabelText('Return instructions'), { target: { value: 'Send approved items' } })
  fireEvent.click(screen.getByRole('button', { name: 'Confirm review decision' }))
  await confirm()
  await waitFor(() =>
    expect(http.post).toHaveBeenCalledWith(
      expect.objectContaining({
        url: '/dashboard/return-requests/13/review',
        data: {
          instructions: 'Send approved items',
          lines: [{ return_item_id: 81, qty_approved: 2, rafal_fault: true, rejection_reason: null }],
        },
      })
    )
  )
  await waitFor(() => expect(invalidate).toHaveBeenCalled())
})
it('submits multipart counts from the assigned warehouse queue including missing units', async () => {
  http.post.mockResolvedValue({ status: 200, data: { success: true } })
  render({ ...row, status: undefined, can: undefined, items: [{ ...row.items[0], qty_approved: 2 }] }, true)
  fireEvent.change(screen.getByLabelText('Sellable'), { target: { value: '1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Review receipt' }))
  expect(await screen.findByRole('dialog')).toHaveTextContent('Missing 1')
  await confirm()
  await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1))
  const opts = http.post.mock.calls[0][0]
  expect(opts.url).toBe('/dashboard/warehouse/expected-returns/13/receive')
  expect(Object.fromEntries(opts.data)).toEqual({
    'lines[0][return_item_id]': '81',
    'lines[0][qty_sellable]': '1',
    'lines[0][qty_damaged]': '0',
    'lines[0][qty_not_matching]': '0',
    'lines[0][notes]': '',
  })
})
it.each(['card', 'tabby', 'tamara'])(
  'requires a server preview, confirms and locks an ambiguous initial %s refund',
  async (method) => {
    const manual = method === 'card'
    const p = manual ? preview : { ...preview, manual: false, refund_method: method }
    http.post
      .mockResolvedValueOnce({ data: { success: true, data: { ...row, preview: p } } })
      .mockRejectedValueOnce(new Error('Timeout'))
    render({
      ...row,
      status: { value: 'received', label: 'Ready' },
      can: { refund: true },
      items: [{ ...row.items[0], qty_approved: 2, receipt: { qty_sellable: 2, qty_damaged: 0, qty_not_matching: 0 } }],
    })
    fireEvent.change(screen.getByLabelText('Excluded units'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Exclusion reason'), { target: { value: 'Used' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review refund' }))
    expect(await screen.findByText('127.65 SAR')).toBeInTheDocument()
    if (manual) {
      fireEvent.click(screen.getByRole('checkbox'))
      fireEvent.change(screen.getByLabelText('Tap refund reference'), { target: { value: 'T-ref' } })
    }
    fireEvent.click(screen.getByRole('button', { name: manual ? 'Record Tap refund' : 'Confirm refund' }))
    await confirm()
    const exclusions = [{ return_item_id: 81, qty_excluded: 1, exclusion_reason: 'Used' }]
    await waitFor(() => expect(http.post).toHaveBeenCalledTimes(2))
    expect(http.post.mock.calls[0][0]).toMatchObject({
      url: '/dashboard/return-requests/13/refund-preview',
      data: { exclusions },
    })
    expect(http.post.mock.calls[1][0]).toMatchObject({
      url: '/dashboard/return-requests/13/refund',
      data: { exclusions, ...(manual ? { manual_reference: 'T-ref' } : {}) },
    })
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: manual ? 'Record Tap refund' : 'Confirm refund' })).toBeNull()
    )
  }
)
it('distinguishes an invalid exclusion from a failed preview request', async () => {
  render({
    ...row,
    status: { value: 'received', label: 'Ready' },
    can: { refund: true },
    items: [{ ...row.items[0], receipt: { qty_sellable: 2, qty_damaged: 0, qty_not_matching: 0 } }],
  })
  fireEvent.change(screen.getByLabelText('Excluded units'), { target: { value: '1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Review refund' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('returnRequests.laravel.previewError'))
  expect(http.post).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText('Exclusion reason'), { target: { value: 'Used' } })
  http.post.mockRejectedValueOnce(new Error('Network failure'))
  fireEvent.click(screen.getByRole('button', { name: 'Review refund' }))
  await waitFor(() =>
    expect(screen.getByRole('alert')).toHaveTextContent(i18n.t('returnRequests.laravel.previewFailed'))
  )
  expect(screen.queryByRole('button', { name: 'Confirm refund' })).toBeNull()
})
it('denies missing capability, missing permission and unsupported initial payment methods', () => {
  expect(permitted(useAuth.getState(), { ...row, can: undefined }, 'review')).toBe(false)
  expect(permitted({ ...useAuth.getState(), effectivePermissions: [] }, row, 'review')).toBe(false)
  expect(executable({ ...preview, manual: false, refund_method: 'cod' })).toBe(false)
})
it('keeps a fully excluded receipt read-only even if preview includes a positive fee', async () => {
  http.post.mockResolvedValue({
    data: {
      success: true,
      data: { ...row, preview: { ...preview, items: [{ ...preview.items[0], refundable: 0, qty_excluded: 1 }] } },
    },
  })
  render({
    ...row,
    status: { value: 'received', label: 'Ready' },
    can: { refund: true },
    items: [{ ...row.items[0], qty_approved: 1, receipt: { qty_sellable: 0, qty_damaged: 0, qty_not_matching: 1 } }],
  })
  fireEvent.change(screen.getByLabelText('Excluded units'), { target: { value: '1' } })
  fireEvent.change(screen.getByLabelText('Exclusion reason'), { target: { value: 'Different item' } })
  fireEvent.click(screen.getByRole('button', { name: 'Review refund' }))
  expect(await screen.findByText('127.65 SAR')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Record Tap refund' })).toBeNull()
})
it('restricts warehouse photo formats, number and size and requires evidence for both exception counts', () => {
  vi.stubGlobal(
    'URL',
    class extends URL {
      static createObjectURL() {
        return 'blob:' + crypto.randomUUID()
      }
      static revokeObjectURL() {}
    }
  )
  render(
    {
      ...row,
      can: { receive: true },
      status: { value: 'approved', label: 'Approved' },
      items: [{ ...row.items[0], qty_approved: 2 }],
    },
    true
  )
  const field = document.querySelector<HTMLInputElement>('input[type=file]')!
  for (const label of ['Damaged', 'Nonmatching']) {
    const count = screen.getByLabelText(label)
    fireEvent.change(count, { target: { value: '1' } })
    expect(field.required).toBe(true)
    fireEvent.change(count, { target: { value: '0' } })
  }
  const sample = (name: string, type: string, size = 1) => new File([new Uint8Array(size)], name, { type })
  const valid = sample('photo.heic', '')
  for (const [files, expected] of [
    [[sample('photo.gif', 'image/gif')], false],
    [[sample('photo.svg', 'image/svg+xml')], false],
    [[sample('photo.heif', 'image/heif')], false],
    [[sample('photo.jpg', 'image/jpeg', 5000001)], false],
    [Array(5).fill(valid), false],
    [[valid, sample('A.JPG', 'image/jpeg'), sample('b.jpeg', 'image/jpeg'), sample('c.png', 'image/png')], true],
  ] as const) {
    fireEvent.change(field, { target: { files } })
    expect(field.validity.customError).toBe(!expected)
  }
})
it.each([0, 1])(
  'requires a reason on reduced quantities, and instructions only for approved units (%s)',
  async (qty) => {
    http.post.mockResolvedValue({ status: 200, data: { success: true } })
    render(row)
    const amount = screen.getByRole('spinbutton')
    fireEvent.change(amount, { target: { value: '3' } })
    expect((amount as HTMLInputElement).checkValidity()).toBe(false)
    fireEvent.change(amount, { target: { value: String(qty) } })
    const button = screen.getByRole('button', { name: 'Confirm review decision' })
    fireEvent.click(button)
    const reason = screen.getByRole('combobox')
    await waitFor(() => expect(reason).toHaveAttribute('aria-invalid', 'true'))
    fireEvent.change(reason, { target: { value: 'photos' } })
    if (qty) {
      fireEvent.click(button)
      await waitFor(() => expect(screen.getByLabelText('Return instructions')).toHaveAttribute('aria-invalid', 'true'))
      fireEvent.change(screen.getByLabelText('Return instructions'), { target: { value: 'Send approved item' } })
    }
    fireEvent.click(button)
    await confirm()
    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            lines: [
              expect.objectContaining({ return_item_id: 81, qty_approved: qty, rejection_reason: expect.any(String) }),
            ],
            instructions: qty ? 'Send approved item' : null,
          },
        })
      )
    )
  }
)
it.each([false, true])(
  'displays authoritative zero-exclusion preview without settling (over cap %s)',
  async (exceeds_cap) => {
    http.post.mockResolvedValue({
      data: { success: true, data: { ...row, refund: { total: null }, preview: { ...preview, exceeds_cap } } },
    })
    render({ ...row, status: { value: 'received', label: 'Ready' }, can: { refund: true } })
    fireEvent.click(screen.getByRole('button', { name: 'Review refund' }))
    expect(await screen.findByText('127.65 SAR')).toBeInTheDocument()
    expect(screen.getByText('16.65 SAR')).toBeInTheDocument()
    expect(screen.getAllByText('0.00 SAR')).toHaveLength(2)
    expect(screen.getByText('0', { selector: 'dd' })).toBeInTheDocument()
    expect(screen.getByText(i18n.t('orders.values.card'))).toBeInTheDocument()
    expect(Boolean(screen.queryByRole('button', { name: 'Record Tap refund' }))).toBe(!exceeds_cap)
    expect(http.post).toHaveBeenCalledTimes(1)
    expect(http.post.mock.calls[0][0].data).toEqual({ exclusions: [] })
  }
)
const markets = [
  { code: 'SA', id: 37 },
  { code: 'AE', id: 82 },
]
const selectedMarkets: Country[] = markets.map(({ code }) => ({
  code,
  name: { en: code, ar: code },
  status: 'live',
  currency: code === 'SA' ? 'SAR' : 'AED',
  currency_decimals: 2,
  dial_code: code === 'SA' ? '+966' : '+971',
  is_main: code === 'SA',
  vat_rate: null,
  languages: ['ar', 'en'],
}))
function mockCountryDirectory() {
  vi.spyOn(laravelCountriesService, 'list').mockResolvedValue(markets as LaravelCountry[])
}
const renderExpectedQueue = () => {
  mockCountryDirectory()
  return renderReturnRequests(
    <DashboardCountry.Provider value={selectedMarkets[0]}>
      <ExpectedReturnsPage />
    </DashboardCountry.Provider>,
    '/dashboard/warehouses/3/expected-returns?page=1&per_page=15'
  )
}
it('renders the successful empty Expected Returns queue with both page controls disabled', async () => {
  http.get.mockResolvedValue({
    data: {
      success: true,
      message: 'Expected returns retrieved successfully',
      data: [],
      meta: { current_page: 1, per_page: 15, total: 0, last_page: 1 },
    },
  })
  renderExpectedQueue()
  expect(await screen.findByText(i18n.t('returnRequests.empty'))).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
})
it('preserves Expected Returns rows and navigates forward and back using the server page bounds', async () => {
  http.get.mockImplementation(async ({ query }) => {
    const page = Number(query.page)
    return {
      data: {
        success: true,
        data: [{ ...row, id: page, reference: 'Warehouse return ' + page }],
        meta: { current_page: page, per_page: 15, total: 16, last_page: 2 },
      },
    }
  })
  renderExpectedQueue()
  expect((await screen.findAllByText('Warehouse return 1')).length).toBeGreaterThan(0)
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect((await screen.findAllByText('Warehouse return 2')).length).toBeGreaterThan(0)
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Previous' }))
  expect((await screen.findAllByText('Warehouse return 1')).length).toBeGreaterThan(0)
  expect(http.get).toHaveBeenCalledWith(
    expect.objectContaining({
      url: '/dashboard/warehouse/expected-returns',
      query: { page: '2', per_page: '15', country_id: 37 },
    })
  )
})
it('keeps a failed Expected Returns request in the retryable error state', async () => {
  http.get.mockRejectedValue(new Error('Network failure'))
  renderExpectedQueue()
  expect(await screen.findByRole('button', { name: i18n.t('queryState.actions.retry') })).toBeInTheDocument()
  expect(screen.queryByText(i18n.t('returnRequests.empty'))).toBeNull()
})
it.each([false, true])(
  'sends matching country headers and directory IDs across a market switch (warehouse=%s)',
  async (expected) => {
    mockCountryDirectory()
    const requests: { header: unknown; url: string }[] = []
    const instance = axios.create({
      adapter: async (config) => {
        requests.push({ header: config.headers.get('X-Country'), url: instance.getUri(config) })
        const meta = expected
          ? { current_page: 1, per_page: 15, last_page: 2 }
          : { current_page: 1, per_page: 15, has_more_pages: true }
        return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: [], meta } }
      },
    })
    http.get.mockImplementation(createHttpClient(instance).get)
    function Page() {
      const [market, setMarket] = useState(selectedMarkets[0])
      return (
        <DashboardCountry.Provider value={market}>
          <button onClick={() => setMarket(selectedMarkets[1])}>Switch market</button>
          <NegotiatedReturnsPage expected={expected} />
        </DashboardCountry.Provider>
      )
    }
    const path = expected ? '/dashboard/warehouses/3/expected-returns' : '/dashboard/return-requests'
    renderReturnRequests(<Page />, path + '?search=parcel&page=1&per_page=15' + (expected ? '' : '&status=approved'))
    await screen.findByText(i18n.t('returnRequests.empty'))
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Switch market' }))
    await waitFor(() => expect(requests).toHaveLength(2))
    for (const [index, request] of requests.entries()) {
      const url = new URL(request.url, 'https://test.invalid')
      expect(request.header).toBe(markets[index].code)
      expect(url.pathname).toBe(expected ? '/dashboard/warehouse/expected-returns' : '/dashboard/return-requests')
      expect(Object.fromEntries(url.searchParams)).toEqual({
        country_id: String(markets[index].id),
        search: 'parcel',
        page: '1',
        per_page: '15',
        ...(expected ? {} : { status: 'approved' }),
      })
    }
  }
)
it('does not send a Returns list request without a resolved market ID', async () => {
  vi.spyOn(laravelCountriesService, 'list').mockResolvedValue([])
  renderReturnRequests(
    <DashboardCountry.Provider value={selectedMarkets[1]}>
      <NegotiatedReturnsPage />
    </DashboardCountry.Provider>
  )
  expect(await screen.findByRole('button', { name: i18n.t('queryState.actions.retry') })).toBeInTheDocument()
  expect(http.get).not.toHaveBeenCalled()
})
