import { useQuery } from '@tanstack/react-query'
import { laravelCountriesService } from './laravel-countries.service'
import { useDashboardCountry } from './dashboard-country'
import { queryTimes } from '@/lib/react-query/query-times'

export const dashboardCountryRecordsKey = ['laravel-countries', 'list'] as const

export function useDashboardCountryRecords(enabled = true) {
  return useQuery({
    queryKey: dashboardCountryRecordsKey,
    queryFn: ({ signal }) => laravelCountriesService.list(signal),
    enabled,
    staleTime: queryTimes.long,
  })
}

export function useDashboardCountryRecord(enabled = true) {
  const code = useDashboardCountry()?.code
  const directory = useDashboardCountryRecords(Boolean(code) && enabled)
  const country = directory.data?.find((row) => row.code === code)
  return { ...directory, country, code }
}

// A missing selected country must never share a key or request with the global list.
export function useDashboardCountryScope(enabled = true) {
  const { code, country, isError, isPending, refetch } = useDashboardCountryRecord(enabled)
  const resolved = !code || (!!country && !isError)
  return {
    country: resolved ? country : undefined,
    resolved,
    pending: Boolean(code) && isPending,
    retryDirectory: refetch,
    key: code ? [code, resolved ? country?.id : null] : [],
    requestIds(): [] | [number] {
      if (!resolved) throw new Error('Country directory is unavailable')
      return country ? [country.id] : []
    },
  }
}
