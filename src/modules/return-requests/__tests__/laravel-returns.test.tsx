import { beforeEach, afterEach, it, expect, vi } from 'vitest'
import { screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import { laravelReturns, permitted, executable, type ReturnDetail, type Preview } from '../api/laravel-returns.service'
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
  total: '24.67',
  vat: '2.67',
  fees: '0.00',
  fees_vat: '0.00',
  points: 2,
  refund_method: { value: 'card', label: 'Tap' },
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
afterEach(cleanup)
it.each([true, false])('reads observed list pagination and preserves nullable values (%s)', async (more) => {
  http.get.mockResolvedValue({
    data: { success: true, data: [row], meta: { current_page: 1, per_page: 15, has_more_pages: more } },
  })
  const list = await laravelReturns.list('SA', false, { page: '1' }, new AbortController().signal)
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
it.each([true, false])(
  'requires a server preview, confirms and locks an ambiguous initial financial submission (manual=%s)',
  async (manual) => {
    const p = manual ? preview : { ...preview, manual: false, refund_method: { value: 'tabby', label: 'Tabby' } }
    http.post.mockResolvedValueOnce({ data: { success: true, data: p } }).mockRejectedValueOnce(new Error('Timeout'))
    render({
      ...row,
      status: { value: 'received', label: 'Ready' },
      can: { refund: true },
      items: [{ ...row.items[0], qty_approved: 2, receipt: { qty_sellable: 2, qty_damaged: 0, qty_not_matching: 0 } }],
    })
    fireEvent.change(screen.getByLabelText('Excluded units'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Exclusion reason'), { target: { value: 'Used' } })
    fireEvent.click(screen.getByRole('button', { name: 'Review refund' }))
    expect(await screen.findByText('24.67')).toBeInTheDocument()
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
it('denies missing capability, missing permission and unsupported initial payment methods', () => {
  expect(permitted(useAuth.getState(), { ...row, can: undefined }, 'review')).toBe(false)
  expect(permitted({ ...useAuth.getState(), effectivePermissions: [] }, row, 'review')).toBe(false)
  expect(executable({ ...preview, manual: false, refund_method: { value: 'cod', label: 'COD' } })).toBe(false)
})
it('keeps a fully excluded receipt read-only even if preview includes a positive fee', async () => {
  http.post.mockResolvedValue({ data: { success: true, data: preview } })
  render({
    ...row,
    status: { value: 'received', label: 'Ready' },
    can: { refund: true },
    items: [{ ...row.items[0], qty_approved: 1, receipt: { qty_sellable: 0, qty_damaged: 0, qty_not_matching: 1 } }],
  })
  fireEvent.change(screen.getByLabelText('Excluded units'), { target: { value: '1' } })
  fireEvent.change(screen.getByLabelText('Exclusion reason'), { target: { value: 'Different item' } })
  fireEvent.click(screen.getByRole('button', { name: 'Review refund' }))
  expect(await screen.findByText('24.67')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Record Tap refund' })).toBeNull()
})
