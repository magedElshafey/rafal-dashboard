import { QueryClient } from '@tanstack/react-query'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import OrderDetailPage from '../pages/OrderDetailPage'
import { ordersService } from '../api/orders.service'
import { useUpdateOrderCod, useUpdateOrderStatus } from '../hooks/useOrders'
import { ordersKeys } from '../queries/orders.keys'
import { normalizeOrderDetail } from '../utils/order-normalizers'
import { canUpdateCod } from '../utils/order-cod'
import { installDomMocks, renderOrders } from './test-utils'
import show from './order-detail.fixture.json'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))

const cod = (status = 'shipped', paymentStatus = 'pending_collection') => ({
  ...show.data,
  status,
  payment: { ...show.data.payment, method: 'cod', status: paymentStatus, cod_amount_to_collect: '100.00' },
})

beforeEach(async () => {
  vi.clearAllMocks()
  installDomMocks()
  useAuth.setState({
    isAuthenticated: true,
    verifiedRoles: ['Staff'],
    effectivePermissions: ['orders.update-status'],
    countryProfile: 'legacy',
  })
  await i18n.changeLanguage('en')
  http.get.mockResolvedValue({ data: { ...show, data: cod() } })
})
afterEach(() => vi.unstubAllGlobals())

it('uses explicit canonical eligibility without admitting undocumented or terminal statuses', () => {
  for (const status of ['shipped', 'delivered', 'confirmed', 'processing', 'cancelled', 'returned', 'future_status']) {
    const order = normalizeOrderDetail(cod(status))
    expect(canUpdateCod(order, 'collected')).toBe(['shipped', 'delivered'].includes(status))
    expect(canUpdateCod(order, 'not-collected')).toBe(status === 'shipped')
  }
  expect(canUpdateCod(normalizeOrderDetail(cod('shipped', 'collected')), 'collected')).toBe(false)
  expect(canUpdateCod(normalizeOrderDetail(cod('shipped', 'not_collected')), 'not-collected')).toBe(false)
  expect(canUpdateCod(normalizeOrderDetail({ ...cod(), payment: show.data.payment }), 'collected')).toBe(false)
})

it('hides COD actions without the required permission', async () => {
  useAuth.setState({ verifiedRoles: ['Staff'], effectivePermissions: [] })
  renderOrders(<OrderDetailPage />, '/dashboard/orders/21')
  await screen.findByRole('heading', { name: '#RF-10021' })
  expect(screen.queryByRole('button', { name: 'Mark COD collected' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Mark COD not collected' })).not.toBeInTheDocument()
})

it('confirms collected once, omits an empty note, and replaces only the exact order cache', async () => {
  let resolve: (value: unknown) => void = () => {}
  http.post.mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done
      })
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  const view = renderOrders(<OrderDetailPage />, '/dashboard/orders/21', client)
  await screen.findByRole('heading', { name: '#RF-10021' })
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Mark COD collected' }))
  const dialog = screen.getByRole('dialog')
  expect(
    within(dialog).getByText('Confirm that the COD payment for order #RF-10021 was collected.')
  ).toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: 'Close' }))
  expect(http.post).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Mark COD collected' }))
  await user.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1))
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Saving…' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Mark COD not collected', hidden: true })).toBeDisabled()
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Saving…' }))
  expect(http.post).toHaveBeenCalledTimes(1)
  expect(http.post.mock.calls[0][0]).toMatchObject({
    url: '/dashboard/orders/21/cod/collected',
    suppressSuccessNotification: true,
  })
  expect(http.post.mock.calls[0][0]).not.toHaveProperty('data')
  const updated = {
    ...cod('shipped', 'collected'),
    payment: { ...cod('shipped', 'collected').payment, cod_amount_to_collect: null },
  }
  resolve({ data: { success: true, data: updated } })
  await waitFor(() =>
    expect(view.client.getQueryData(ordersKeys.detail(21))).toMatchObject({
      payment: { status: 'collected', codAmountToCollect: null },
    })
  )
  expect(screen.queryByRole('button', { name: 'Mark COD collected' })).not.toBeInTheDocument()
  expect(http.get).toHaveBeenCalledTimes(1)
})

it('disables a not-collected confirmation when the order becomes delivered', async () => {
  const view = renderOrders(<OrderDetailPage />, '/dashboard/orders/21')
  await screen.findByRole('heading', { name: '#RF-10021' })
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Mark COD not collected' }))
  view.client.setQueryData(ordersKeys.detail(21), normalizeOrderDetail(cod('delivered')))
  const dialog = screen.getByRole('dialog')
  await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Confirm' })).toBeDisabled())
  expect(within(dialog).getByRole('alert')).toHaveTextContent('no longer available')
  await user.click(within(dialog).getByRole('button', { name: 'Confirm' }))
  expect(http.post).not.toHaveBeenCalled()
})

function ActionHarness({ id }: { id: number }) {
  const codMutation = useUpdateOrderCod(id)
  const statusMutation = useUpdateOrderStatus(id)
  return (
    <>
      <button onClick={() => void codMutation.mutateAsync('collected', '').catch(() => {})}>COD {id}</button>
      <button onClick={() => void statusMutation.mutateAsync('processing').catch(() => {})}>Status {id}</button>
    </>
  )
}

it('blocks a status mutation on the same order while permitting another order', async () => {
  let resolve: (value: unknown) => void = () => {}
  http.post.mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done
      })
  )
  http.patch.mockImplementation(({ url }: { url: string }) =>
    Promise.resolve({ data: { success: true, data: { ...cod('processing'), id: Number(url.split('/')[3]) } } })
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(ordersKeys.detail(21), normalizeOrderDetail(cod()))
  renderOrders(
    <>
      <ActionHarness id={21} />
      <ActionHarness id={22} />
    </>,
    '/dashboard/orders',
    client
  )
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'COD 21' }))
  await waitFor(() => expect(http.post).toHaveBeenCalledTimes(1))
  await user.click(screen.getByRole('button', { name: 'Status 21' }))
  expect(http.patch).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Status 22' }))
  await waitFor(() => expect(http.patch).toHaveBeenCalledTimes(1))
  resolve({ data: { success: true, data: cod('shipped', 'collected') } })
  await waitFor(() =>
    expect(client.getQueryData(ordersKeys.detail(21))).toMatchObject({ payment: { status: 'collected' } })
  )
})

it('reconciles the exact order and blocks another confirmation when response identity is wrong', async () => {
  http.post.mockResolvedValue({ data: { success: true, data: { ...cod(), id: 999 } } })
  http.get
    .mockResolvedValueOnce({ data: { ...show, data: cod() } })
    .mockRejectedValueOnce(new Error('network unavailable'))
  const view = renderOrders(<OrderDetailPage />, '/dashboard/orders/21')
  await screen.findByRole('heading', { name: '#RF-10021' })
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Mark COD collected' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(http.get).toHaveBeenCalledTimes(2))
  await waitFor(() =>
    expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent('Could not confirm the result')
  )
  expect(view.client.getQueryData(ordersKeys.detail(21))).toMatchObject({ payment: { status: 'pending_collection' } })
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' })).toBeDisabled()
  expect(http.post).toHaveBeenCalledTimes(1)
})

it('uses the destructive non-collection endpoint with an optional note and server cancellation', async () => {
  const updated = { ...cod('cancelled', 'not_collected'), allowed_transitions: [] }
  http.post.mockResolvedValue({ data: { success: true, data: updated } })
  const view = renderOrders(<OrderDetailPage />, '/dashboard/orders/21')
  await screen.findByRole('heading', { name: '#RF-10021' })
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Mark COD not collected' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText(/cancels the order/i)).toBeInTheDocument()
  await user.type(within(dialog).getByRole('textbox', { name: 'Note (optional)' }), '  Refused at door  ')
  await user.click(within(dialog).getByRole('button', { name: 'Confirm' }))
  await waitFor(() =>
    expect(http.post).toHaveBeenCalledWith(
      expect.objectContaining({
        url: '/dashboard/orders/21/cod/not-collected',
        data: { note: 'Refused at door' },
      })
    )
  )
  await waitFor(() => expect(view.client.getQueryData(ordersKeys.detail(21))).toMatchObject({ status: 'cancelled' }))
  expect(screen.queryByRole('button', { name: 'Mark COD not collected' })).not.toBeInTheDocument()
})

it('rejects an identity-mismatched response without updating the order cache', async () => {
  http.post.mockResolvedValue({ data: { success: true, data: { ...cod(), id: 999 } } })
  const original = normalizeOrderDetail(cod())
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(ordersKeys.detail(21), original)
  await expect(ordersService.updateCodCollection(21, 'collected')).rejects.toThrow('Order identity mismatch')
  expect(client.getQueryData(ordersKeys.detail(21))).toEqual(original)
})
