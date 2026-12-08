import { Fragment, useLayoutEffect, type ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/store/auth'
import { RouteLoadingFallback } from '@/components/shared/RouteLoadingFallback'
import { Button } from '@/components/ui/button'
import { QueryStateNotice } from '@/components/shared/query-state/components/QueryStateNotice'
import { authorizedCountries } from './country-contract'
import { readCountryPreferences, rememberCountry } from './country-preference'
import { allowsDashboardRoute, DashboardCountry, isOperationalCountryRoute, withCountry } from './dashboard-country'

export function DashboardCountryBoundary({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const location = useLocation()
  const client = useQueryClient()
  const isRetrying = useIsFetching({ queryKey: ['staff-profile'] }) > 0
  const profile = useAuth((state) => state.countryProfile)
  const staffId = useAuth((state) => state.admin?.id)
  const values = new URLSearchParams(location.search).getAll('country')
  const explicit = values[0]
  const countries = profile && typeof profile === 'object' ? authorizedCountries(profile) : []
  const [tabPreference, savedPreference] = staffId === undefined ? [] : readCountryPreferences(staffId)
  const defaultCode = profile && typeof profile === 'object' ? profile.default_country_code : null
  const fallback =
    countries.find(({ code }) => code === tabPreference) ??
    countries.find(({ code }) => code === savedPreference) ??
    countries.find(({ code }) => code === defaultCode) ??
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
  if (profile === 'legacy' && explicit === undefined) return children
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
        <Fragment key={isOperationalCountryRoute(location.pathname) ? selected.code : undefined}>{children}</Fragment>
      ) : (
        <p role="status">{t('dashboard.country.unavailable')}</p>
      )}
    </DashboardCountry.Provider>
  )
}
