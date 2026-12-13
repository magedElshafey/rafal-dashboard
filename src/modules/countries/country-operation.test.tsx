import { useState } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import '@/config/i18'
import { useAuth } from '@/store/auth'
import { regionsService } from '@/modules/regions/api/regions.service'
import { citiesService } from '@/modules/cities/api/cities.service'
import { warehousesService } from '@/modules/warehouses/api/warehouses.service'
import { shippingMethodsService } from '@/modules/shipping-methods/api/shipping-methods.service'
import { inventoryService } from '@/modules/inventory/api/inventory.service'
import { settingsService } from '@/modules/settings/api/settings.service'
import { useUpdateSettings } from '@/modules/settings/hooks/useUpdateSettings'
import type { Settings } from '@/modules/settings/types/settings.types'
import { DashboardCountry } from './dashboard-country'
import type { Country } from './country-contract'
import { useCountryOperationMutation } from './country-operation'
import { useIsMutating } from '@tanstack/react-query'

const http = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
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

afterEach(() => {
  vi.restoreAllMocks()
  useAuth.setState({ countryProfile: null, isAuthenticated: false })
})

it('preserves scoped mutation keys used by contact pending-action locks', async () => {
  let finish!: () => void
  const key = ['contact-messages', 'country', 'AE', 'mutation', 3]
  function Editor() {
    const count = useIsMutating({ mutationKey: key })
    const mutation = useCountryOperationMutation(undefined, {
      mutationKey: key,
      mutationFn: () =>
        new Promise<void>((resolve) => {
          finish = resolve
        }),
    })
    return (
      <button disabled={count > 0} onClick={() => mutation.mutate(undefined)}>
        Write
      </button>
    )
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Editor />
    </QueryClientProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Write' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Write' })).toBeDisabled())
  await act(async () => finish())
  await waitFor(() => expect(screen.getByRole('button', { name: 'Write' })).toBeEnabled())
})

it('scopes existing operational requests and keeps legacy requests free of a country', async () => {
  http.get.mockRejectedValue(new Error('Stop after request capture'))
  await Promise.allSettled([
    regionsService.list(1, undefined, undefined, 'AE'),
    citiesService.list(1, undefined, undefined, 'AE'),
    warehousesService.list(1, undefined, undefined, 'AE'),
    shippingMethodsService.list(1, undefined, undefined, 'AE'),
    inventoryService.list(5, 1, undefined, {}, 'AE'),
    settingsService.get(undefined, 'AE'),
  ])
  expect(http.get.mock.calls.map(([request]) => [request.url, request.countryCode])).toEqual([
    ['/dashboard/regions', 'AE'],
    ['/dashboard/cities', 'AE'],
    ['/dashboard/warehouses', 'AE'],
    ['/dashboard/shipping-methods', 'AE'],
    ['/dashboard/warehouse-stocks', 'AE'],
    ['/dashboard/settings', 'AE'],
  ])
  await expect(settingsService.get()).rejects.toThrow('Stop after request capture')
  expect(http.get.mock.lastCall?.[0]).not.toHaveProperty('countryCode')
  await expect(settingsService.update({ vatRate: 5 }, 'AE')).rejects.toThrow(
    'Country settings must be edited on the country'
  )
})

it('keeps a pending settings mutation in its starting country after a switch', async () => {
  useAuth.setState({
    isAuthenticated: true,
    countryProfile: {
      country_access: { mode: 'all' },
      assigned_countries: [sa, ae],
      default_country_code: 'SA',
    },
  })
  let finish!: (settings: Settings) => void
  const update = vi.spyOn(settingsService, 'update').mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const client = new QueryClient()
  const aeSettings = { giftWrapFee: 88 }
  client.setQueryData(['settings', 'country', 'AE', 'detail'], aeSettings)

  function Editor() {
    const mutation = useUpdateSettings()
    return <button onClick={() => void mutation.mutateAsync({ giftWrapFee: 4 })}>Save</button>
  }
  function Workspace() {
    const [country, setCountry] = useState(sa)
    return (
      <>
        <button onClick={() => setCountry(ae)}>Switch</button>
        <DashboardCountry.Provider value={country}>
          <Editor key={country.code} />
        </DashboardCountry.Provider>
      </>
    )
  }
  render(
    <QueryClientProvider client={client}>
      <Workspace />
    </QueryClientProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(update).toHaveBeenCalledWith({ giftWrapFee: 4 }, 'SA'))
  fireEvent.click(screen.getByRole('button', { name: 'Switch' }))
  const saSettings = { giftWrapFee: 4 } as Settings
  await act(async () => finish(saSettings))
  await waitFor(() => expect(client.getQueryData(['settings', 'country', 'SA', 'detail'])).toEqual(saSettings))
  expect(client.getQueryData(['settings', 'country', 'AE', 'detail'])).toEqual(aeSettings)
})

it.each(['assignment', 'session'])('blocks new writes and stale reconciliation after %s changes', async (change) => {
  useAuth.setState({
    isAuthenticated: true,
    countryProfile: {
      country_access: { mode: 'all' },
      assigned_countries: [sa, ae],
      default_country_code: 'SA',
    },
  })
  let finish!: () => void
  const write = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve
      })
  )
  const reconcile = vi.fn()
  function Editor() {
    const mutation = useCountryOperationMutation('AE', { mutationFn: write, onSuccess: reconcile })
    return <button onClick={() => mutation.mutate(undefined)}>Save</button>
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Editor />
    </QueryClientProvider>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(write).toHaveBeenCalledTimes(1))
  await act(async () => {
    if (change === 'session') useAuth.setState({ sessionVersion: useAuth.getState().sessionVersion + 1 })
    else
      useAuth.setState({
        countryProfile: {
          country_access: { mode: 'all' },
          assigned_countries: [sa],
          default_country_code: 'SA',
        },
      })
    finish()
  })
  expect(reconcile).not.toHaveBeenCalled()
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })))
  expect(write).toHaveBeenCalledTimes(1)
})
