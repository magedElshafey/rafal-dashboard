import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { useAuth } from '@/store/auth'
import { authorizedCountries, type Country } from './country-contract'
import { withCountry } from './dashboard-country'

const flag = (code: string) => String.fromCodePoint(...Array.from(code, (letter) => letter.charCodeAt(0) + 127397))

export function DashboardCountrySwitcher() {
  const profile = useAuth((state) => state.countryProfile)
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const countries = profile && typeof profile === 'object' ? authorizedCountries(profile) : []
  if (countries.length < 2) return null
  const selected = new URLSearchParams(location.search).get('country')?.toUpperCase()
  const country = countries.find(({ code }) => code === selected)
  const label = (item: Country) => (
    <>
      <span aria-hidden="true">{flag(item.code)}</span> {item.name.ar}
    </>
  )
  return (
    <Select
      dir="rtl"
      value={country?.code ?? ''}
      onValueChange={(code) => {
        if (countries.some((item) => item.code === code))
          navigate({ pathname: location.pathname, search: withCountry(location.search, code), hash: location.hash })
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
