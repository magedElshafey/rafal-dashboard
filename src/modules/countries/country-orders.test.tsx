import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import '@/config/i18'
import { useAuth } from '@/store/auth'
import { ordersService } from '@/modules/orders/api/orders.service'
import { useOrder, useUpdateOrderStatus } from '@/modules/orders/hooks/useOrders'
import { ordersKeys } from '@/modules/orders/queries/orders.keys'
import type { OrderDetail } from '@/modules/orders/types/order.types'
import { DashboardCountry } from './dashboard-country'
import type { Country } from './country-contract'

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
const ae: Country = { ...sa, code: 'AE', currency: 'AED' }
const order = (displayNumber: string) => ({ id: 1, displayNumber }) as OrderDetail

function Order() {
  const query = useOrder(1)
  const mutation = useUpdateOrderStatus(1)
  return (
    <>
      <p>{query.data?.displayNumber ?? 'Loading'}</p>
      <button onClick={() => void mutation.mutateAsync('confirmed')}>Confirm</button>
    </>
  )
}

function Workspace() {
  const [country, setCountry] = useState(sa)
  return (
    <>
      <button onClick={() => setCountry(ae)}>UAE</button>
      <DashboardCountry.Provider value={country}>
        <Order />
      </DashboardCountry.Provider>
    </>
  )
}

function mount() {
  const client = new QueryClient()
  useAuth.setState({
    isAuthenticated: true,
    countryProfile: { country_access: { mode: 'all' }, assigned_countries: [sa, ae], default_country_code: 'SA' },
  })
  client.setQueryData(['roles', 'list'], ['shared'])
  render(
    <QueryClientProvider client={client}>
      <Workspace />
    </QueryClientProvider>
  )
  return client
}

afterEach(() => {
  vi.restoreAllMocks()
  useAuth.setState({ countryProfile: null })
})

it('keeps a late Saudi read out of the UAE view', async () => {
  let finish!: (detail: OrderDetail) => void
  const show = vi.spyOn(ordersService, 'show').mockImplementation(async (_id, _signal, code) =>
    code === 'AE'
      ? order('UAE order')
      : new Promise((resolve) => {
          finish = resolve
        })
  )
  const client = mount()
  await waitFor(() => expect(show).toHaveBeenCalledWith(1, expect.any(AbortSignal), 'SA'))
  fireEvent.click(screen.getByRole('button', { name: 'UAE' }))
  expect(await screen.findByText('UAE order')).toBeInTheDocument()
  await act(async () => finish(order('Saudi order')))
  expect(screen.queryByText('Saudi order')).not.toBeInTheDocument()
  expect(client.getQueryData(['roles', 'list'])).toEqual(['shared'])
})

it('reconciles a pending transition only against its originating country', async () => {
  vi.spyOn(ordersService, 'show').mockImplementation(async (_id, _signal, code) => order(`${code} order`))
  let finish!: (value: { detail: OrderDetail }) => void
  const transition = vi.spyOn(ordersService, 'updateStatus').mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const client = mount()
  expect(await screen.findByText('SA order')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(transition).toHaveBeenCalledWith(1, 'confirmed', 'SA'))
  fireEvent.click(screen.getByRole('button', { name: 'UAE' }))
  expect(await screen.findByText('AE order')).toBeInTheDocument()
  await act(async () => finish({ detail: order('Saudi confirmed') }))
  await waitFor(() => expect(client.getQueryData(ordersKeys.detail(1, 'SA'))).toEqual(order('Saudi confirmed')))
  expect(screen.getByText('AE order')).toBeInTheDocument()
})
