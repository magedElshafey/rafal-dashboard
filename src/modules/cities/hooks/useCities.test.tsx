import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import type { AxiosAdapter } from 'axios'
import { afterEach, expect, it, vi } from 'vitest'
import '@/config/i18'
import type { Country } from '@/modules/countries/country-contract'
import { DashboardCountry } from '@/modules/countries/dashboard-country'
import { useRegions } from '@/modules/regions/hooks/useRegions'
import { WarehouseForm, EMPTY_WAREHOUSE_FORM_VALUES } from '@/modules/warehouses/components/WarehouseForm'
import { citiesService } from '../api/cities.service'
import { useAuth } from '@/store/auth'
import { useCities } from './useCities'
import { useDeleteCity } from './useDeleteCity'

const { adapter } = vi.hoisted(() => ({ adapter: vi.fn<AxiosAdapter>() }))
vi.mock('@/config/axios', async () => {
  const { default: axios } = await import('axios')
  return { default: axios.create({ adapter }) }
})

const directory = [
  { code: 'SA', id: 12 },
  { code: 'AE', id: 34 },
  { code: 'KW', id: 56 },
]
const filters = { isActive: false, sortBy: 'name', sortDir: 'desc' } as const
afterEach(() => vi.unstubAllGlobals())

function Lists() {
  const cities = useCities(filters)
  const regions = useRegions()
  return (
    <>
      <output>
        {cities.isLoading ? 'loading' : cities.isError ? 'error' : cities.data?.pages.at(-1)?.items[0]?.name.en}
      </output>
      <button onClick={() => void cities.refetch()}>Retry</button>
      <button disabled={!cities.hasNextPage} onClick={() => void cities.fetchNextPage()}>
        More
      </button>
      <span>{regions.data?.pages.length}</span>
    </>
  )
}

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const requests = (url: string) => adapter.mock.calls.map(([config]) => config).filter((config) => config.url === url)
  adapter.mockReset().mockImplementation(async (config) => {
    let data
    if (config.url === '/dashboard/countries') {
      data = { success: true, data: directory.map((row) => ({ ...row, currency: { code: 'SAR' } })) }
    } else {
      const page = config.params.page
      const name = { ar: 'City', en: String(config.headers.get('X-Country') ?? 'global') + page }
      const items = config.url === '/dashboard/cities' ? [{ id: 1, region: { id: 2, name }, name }] : []
      data = { data: items, meta: { current_page: page, last_page: 2, per_page: 1, total: 2 } }
    }
    return { config, status: 200, statusText: 'OK', headers: {}, data }
  })
  function view(code?: string, child = <Lists />) {
    const country: Country | null = code
      ? {
          code,
          name: { ar: code, en: code },
          currency: 'SAR',
          currency_decimals: 2,
          dial_code: '',
          status: 'live',
          is_main: false,
          vat_rate: null,
          languages: ['en'],
        }
      : null
    return (
      <QueryClientProvider client={client}>
        <DashboardCountry.Provider value={country}>{child}</DashboardCountry.Provider>
      </QueryClientProvider>
    )
  }
  return { view, requests, client }
}

it('isolates scoped cities and regions across switches, preserving filters and backend pagination', async () => {
  const { view, requests, client } = setup()
  const ui = render(view('SA'))
  for (const { code, id } of directory) {
    ui.rerender(view(code))
    expect(screen.queryByText(/^(SA|AE|KW)2$/)).toBeNull()
    await screen.findByText(code + '1')
    act(() => screen.getByText('More').click())
    await screen.findByText(code + '2')
    expect(screen.getByText('More')).toBeDisabled()
    expect(
      requests('/dashboard/cities')
        .slice(-2)
        .map((config) => [config.headers.get('X-Country'), config.params])
    ).toEqual([1, 2].map((page) => [code, { country_id: id, page, is_active: 0, sort_by: 'name', sort_dir: 'desc' }]))
    const region = requests('/dashboard/regions').at(-1)!
    expect(region.headers.get('X-Country')).toBe(code)
    expect(region.params).toMatchObject({ country_id: id, page: 1 })
    expect(client.getQueryData(['cities', 'country', code, 'list', filters, id])).toBeDefined()
  }
  expect(requests('/dashboard/countries')).toHaveLength(1)
})

it.each(['failure', 'missing record'])(
  'waits for the directory and retries a %s without a global read',
  async (scenario) => {
    const { view, requests } = setup()
    let finish!: () => void
    adapter.mockImplementationOnce(
      (config) =>
        new Promise((resolve, reject) => {
          finish = () =>
            scenario === 'failure'
              ? reject(new Error('Forbidden'))
              : resolve({ config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: [] } })
        })
    )
    render(view('KW'))
    await screen.findByText('loading')
    expect(requests('/dashboard/cities')).toHaveLength(0)
    await act(async () => finish())
    await screen.findByText('error')
    expect(requests('/dashboard/cities')).toHaveLength(0)
    act(() => screen.getByText('Retry').click())
    await screen.findByText('KW1')
    expect(requests('/dashboard/cities')).toHaveLength(1)
    expect(requests('/dashboard/cities')[0].params.country_id).toBe(56)
  }
)

it('supports an intentional global list without a directory lookup', async () => {
  const { view, requests } = setup()
  render(view())
  await screen.findByText('global1')
  expect(requests('/dashboard/countries')).toHaveLength(0)
  const [request] = requests('/dashboard/cities')
  expect(request.headers.has('X-Country')).toBe(false)
  expect(request.params).not.toHaveProperty('country_id')
})

it('invalidates only the originating country city lists after a successful mutation', async () => {
  const { client, view } = setup()
  const keys = directory.map(({ code, id }) => ['cities', 'country', code, 'list', filters, id])
  keys.forEach((key) => client.setQueryData(key, {}))
  const previous = useAuth.getState()
  useAuth.setState({ isAuthenticated: true, countryProfile: 'legacy' })
  const remove = vi.spyOn(citiesService, 'delete').mockResolvedValue({ success: true, message: 'deleted' })
  function Remove() {
    const mutation = useDeleteCity()
    return <button onClick={() => mutation.mutate(7)}>Delete</button>
  }
  try {
    render(view('AE', <Remove />))
    act(() => screen.getByText('Delete').click())
    await waitFor(() =>
      expect(keys.map((key) => client.getQueryState(key)?.isInvalidated)).toEqual([false, true, false])
    )
  } finally {
    remove.mockRestore()
    useAuth.setState(previous)
  }
})

it.each(['create', 'edit'] as const)('loads scoped city options for warehouse %s', async (mode) => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  const { view, requests } = setup()
  render(
    view(
      'AE',
      <WarehouseForm
        formId="warehouse"
        mode={mode}
        initialCities={[]}
        initialValues={EMPTY_WAREHOUSE_FORM_VALUES}
        resetValuesKey={mode}
        isSubmitting={false}
        onDirtyChange={() => {}}
        onSubmit={() => {}}
      />
    )
  )
  await waitFor(() => expect(requests('/dashboard/cities')).toHaveLength(1))
  const [request] = requests('/dashboard/cities')
  expect(request.headers.get('X-Country')).toBe('AE')
  expect(request.params).toEqual({ country_id: 34, page: 1 })
})
