import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import type { ReactNode } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useBanners } from '@/modules/banners/hooks/useBanners'
import { bannersService } from '@/modules/banners/api/banners.service'
import { laravelCountriesService, type LaravelCountry } from './laravel-countries.service'
import { DashboardCountry } from './dashboard-country'
import type { Country } from './country-contract'

const sa = { code: 'SA', name: { ar: 'السعودية', en: 'Saudi Arabia' } } as Country
const record = {
  id: 1,
  code: 'SA',
  name: sa.name,
  currency: { code: 'SAR', symbol: 'ر.س', decimals: 2 },
} as LaravelCountry
const empty = {
  items: [],
  paginate: {
    current_page: 1,
    total_pages: 1,
    per_page: 15,
    total: 0,
    count: 0,
    next_page_url: null,
    prev_page_url: null,
  },
  extra: null,
}

let client: QueryClient
function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DashboardCountry.Provider value={sa}>{children}</DashboardCountry.Provider>
      </MemoryRouter>
    </QueryClientProvider>
  )
}

beforeEach(() => {
  vi.restoreAllMocks()
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
})

it('uses the exact numeric filter and never fetches an unfiltered list after a country-directory error', async () => {
  const directory = vi
    .spyOn(laravelCountriesService, 'list')
    .mockRejectedValueOnce(new Error('Forbidden'))
    .mockResolvedValue([record])
  const list = vi.spyOn(bannersService, 'list').mockResolvedValue(empty)
  const { result } = renderHook(() => useBanners(), { wrapper })
  await waitFor(() => expect(result.current.isError).toBe(true))
  expect(list).not.toHaveBeenCalled()
  expect(directory).toHaveBeenCalledTimes(1)
  await act(async () => {
    await result.current.refetch()
  })
  await waitFor(() => expect(list).toHaveBeenCalledWith(1, expect.any(AbortSignal), expect.anything(), 'SA', 1))
  expect(directory).toHaveBeenCalledTimes(2)
})
