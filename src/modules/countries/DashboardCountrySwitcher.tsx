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
  if (countries.length < 2) return null
  const selected = new URLSearchParams(location.search).get('country')?.toUpperCase()
  const country = countries.find(({ code }) => code === selected)
  const label = (item: Country) => (
    <span className="inline-flex items-center gap-1">
      <CircleFlag countryCode={item.code.toLowerCase()} width={18} height={18} aria-hidden="true" /> {item.name.ar}
    </span>
  )
  return (
    <Select
      dir="rtl"
      value={country?.code ?? ''}
      onValueChange={(code) => {
        if (countries.some((item) => item.code === code)) {
          const search = new URLSearchParams(location.search)
          if ([Routes.banners, Routes.coupons, Routes.shippingMethods].some((path) => path === location.pathname))
            search.delete('edit')
          navigate({ pathname: location.pathname, search: withCountry(search.toString(), code), hash: location.hash })
        }
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label={
          country ? t('dashboard.country.selection', { name: country.name.ar }) : t('dashboard.country.label')
        }
        className="h-9 w-auto min-w-0 max-w-36 gap-1 px-2 sm:max-w-60"
      >
        <span className="truncate">
          {t('dashboard.country.label')}
          {country && <>: {label(country)}</>}
        </span>
      </SelectTrigger>
      <SelectContent>
        {countries.map((item) => (
          <SelectItem key={item.code} value={item.code} textValue={item.name.ar}>
            {label(item)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
