import { useTranslation } from 'react-i18next'
import { useDashboardCountry } from './dashboard-country'

export function ContentCountryLabel() {
  const country = useDashboardCountry()
  const { t } = useTranslation()
  return country ? (
    <p className="text-sm font-medium">{t('dashboard.content.appearsIn', { name: country.name.ar })}</p>
  ) : null
}
