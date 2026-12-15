import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { useAuth } from '@/store/auth'
import { useQuery } from '@tanstack/react-query'
import type { Country } from './country-contract'
import { listSelectableCountries } from './countries.service'
import { withCountry } from './dashboard-country'
import { CircleFlag } from 'react-circle-flags'
import { Routes } from '@/routes/routes'
import { queryTimes } from '@/lib/react-query/query-times'

export function DashboardCountrySwitcher() {
  const profile = useAuth((state) => state.countryProfile)
  const { t, i18n } = useTranslation()
  const directory = useQuery({
    queryKey: ['countries', 'directory', i18n.language],
    queryFn: ({ signal }) => listSelectableCountries(signal),
    enabled: profile !== null && profile !== 'error' && profile !== 'managed-error',
    staleTime: queryTimes.long,
  })
  const location = useLocation()
  const navigate = useNavigate()
  const countries = directory.data ?? []
  if (!countries.length || !directory.isEnabled) return null
  const selected = new URLSearchParams(location.search).get('country')?.toUpperCase()
  const country = countries.find(({ code }) => code === selected)
  const name = (item: Country) => item.name[i18n.dir() === 'rtl' ? 'ar' : 'en']
  const label = (item: Country) => (
    <span className="inline-flex min-w-0 items-center gap-2">
      <CircleFlag
        countryCode={item.code.toLowerCase()}
        width={18}
        height={18}
        className="size-5 shrink-0"
        aria-hidden="true"
      />{' '}
      <bdi className="shrink-0 font-medium">{item.code}</bdi>
      <span className="truncate" title={name(item)}>
        {name(item)}
      </span>
      <bdi className="shrink-0 text-xs text-muted-foreground">{item.currency}</bdi>
    </span>
  )
  if (countries.length === 1) {
    return country ? <span className="inline-flex min-w-0 max-w-44 sm:max-w-60">{label(country)}</span> : null
  }
  return (
    <Select
      dir={i18n.dir()}
      value={country?.code ?? ''}
      onValueChange={(code) => {
        if (countries.some((item) => item.code === code)) {
          const search = new URLSearchParams(location.search)
          if (location.pathname === Routes.warehouses && search.has('city_id')) {
            search.delete('city_id')
            search.delete('page')
          }
          if ([Routes.banners, Routes.coupons, Routes.shippingMethods].some((path) => path === location.pathname))
            search.delete('edit')
          navigate({ pathname: location.pathname, search: withCountry(search.toString(), code), hash: location.hash })
        }
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label={country ? t('dashboard.country.selection', { name: name(country) }) : t('dashboard.country.label')}
        className="h-9 w-auto min-w-0 max-w-44 gap-2 px-2 sm:max-w-60"
      >
        {country ? label(country) : t('dashboard.country.label')}
      </SelectTrigger>
      <SelectContent>
        {countries.map((item) => (
          <SelectItem key={item.code} value={item.code} textValue={name(item)}>
            {label(item)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
