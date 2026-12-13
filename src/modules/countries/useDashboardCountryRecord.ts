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
  return { ...directory, country }
}
