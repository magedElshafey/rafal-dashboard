import { useDashboardCountryRecord } from './useDashboardCountryRecord'
import { Routes } from '@/routes/routes'
import { matchPath } from 'react-router-dom'
import { Fragment, useLayoutEffect, type ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/store/auth'
import { RouteLoadingFallback } from '@/components/shared/RouteLoadingFallback'
import { Button } from '@/components/ui/button'
import { QueryStateNotice } from '@/components/shared/query-state/components/QueryStateNotice'
import { listSelectableCountries } from './countries.service'
import { readCountryPreferences, rememberCountry } from './country-preference'
import { queryTimes } from '@/lib/react-query/query-times'
import { allowsDashboardRoute, DashboardCountry, isOperationalCountryRoute, withCountry } from './dashboard-country'

function AffiliateCountryBoundary({ children }: { children: ReactNode }) {
  const directory = useDashboardCountryRecord()
  if (directory.isPending) return <RouteLoadingFallback />
  if (directory.isError || !directory.country)
    return (
      <QueryStateNotice
        kind="loading-error"
        onRetry={() => void directory.refetch()}
        isRetrying={directory.isFetching}
      />
    )
  return children
}

export function DashboardCountryBoundary({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation()
  const location = useLocation()
  const client = useQueryClient()
  const isRetrying = useIsFetching({ queryKey: ['staff-profile'] }) > 0
  const profile = useAuth((state) => state.countryProfile)
  const directory = useQuery({
    queryKey: ['countries', 'directory', i18n.language],
    queryFn: ({ signal }) => listSelectableCountries(signal),
    enabled: profile !== null && profile !== 'error' && profile !== 'managed-error',
    staleTime: queryTimes.long,
  })
  const staffId = useAuth((state) => state.admin?.id)
  const values = new URLSearchParams(location.search).getAll('country')
  const explicit = values[0]
  const countries = directory.data ?? []
  const [tabPreference, savedPreference] = staffId === undefined ? [] : readCountryPreferences(staffId)
  const fallback =
    countries.find(({ code }) => code === tabPreference) ??
    countries.find(({ code }) => code === savedPreference) ??
    countries.find(({ is_main }) => is_main) ??
    countries[0]
  const selected =
    explicit === undefined
      ? fallback
      : countries.find(
          ({ code }) => values.length === 1 && /^[A-Za-z]{2}$/.test(explicit) && code === explicit.toUpperCase()
        )
  const target = (code: string) => ({
    pathname: location.pathname,
    search: withCountry(location.search, code),
    hash: location.hash,
  })

  const needsAffiliateCountry =
    [Routes.affiliates, Routes.affiliateDetail, Routes.affiliatePayouts].some((path) =>
      matchPath(path, location.pathname)
    ) && location.pathname !== Routes.affiliateSettings
  const code = selected?.code
  useLayoutEffect(() => {
    if (code && staffId !== undefined) rememberCountry(staffId, code)
  }, [code, staffId])

  if (profile === null) return <RouteLoadingFallback />
  if (profile === 'error' || profile === 'managed-error')
    return (
      <QueryStateNotice
        kind="loading-error"
        isRetrying={isRetrying}
        onRetry={() => void client.refetchQueries({ queryKey: ['staff-profile'] })}
      />
    )
  if (directory.isPending) return <RouteLoadingFallback />
  if (directory.isError)
    return (
      <QueryStateNotice
        kind="loading-error"
        isRetrying={directory.isFetching}
        onRetry={() => void directory.refetch()}
      />
    )
  if (!selected)
    return (
      <div className="space-y-3">
        <p role="alert">{t('dashboard.country.denied')}</p>
        {fallback && (
          <Button asChild variant="outline">
            <Link to={target(fallback.code)}>{t('dashboard.country.recover', { name: fallback.name.ar })}</Link>
          </Button>
        )}
      </div>
    )
  if (explicit !== selected.code.toLowerCase()) return <Navigate replace to={target(selected.code)} />
  return (
    <DashboardCountry.Provider value={selected}>
      {allowsDashboardRoute(location.pathname, selected.code) ? (
        <Fragment key={isOperationalCountryRoute(location.pathname) ? selected.code : undefined}>
          {needsAffiliateCountry ? <AffiliateCountryBoundary>{children}</AffiliateCountryBoundary> : children}
        </Fragment>
      ) : (
        <p role="status">{t('dashboard.country.unavailable')}</p>
      )}
    </DashboardCountry.Provider>
  )
}
