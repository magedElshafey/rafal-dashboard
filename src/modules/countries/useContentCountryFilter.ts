import { useSearchParams } from 'react-router-dom'
import { useDashboardCountry } from './dashboard-country'
import { useDashboardCountryRecord } from './useDashboardCountryRecord'

export function useContentCountryFilter(forceAll = false) {
  const [params] = useSearchParams()
  const code = useDashboardCountry()?.code
  const all = forceAll || params.get('content_scope') === 'all'
  const directory = useDashboardCountryRecord(!all)
  return {
    code,
    all,
    countryId: all ? undefined : directory.country?.id,
    enabled: !code || all || Boolean(directory.country),
    pending: Boolean(code) && !all && directory.isPending,
    directoryError: Boolean(code) && !all && directory.isError,
    retryDirectory: directory.refetch,
  }
}
