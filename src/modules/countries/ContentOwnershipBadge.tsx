import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'

export function ContentOwnershipBadge({
  countryId,
  country,
}: {
  countryId: number | null | undefined
  country?: { code: string; name?: string | { ar: string; en: string } } | null
}) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language.startsWith('ar') ? 'ar' : 'en'
  return (
    <Badge variant="outline">
      {countryId === null || countryId === undefined
        ? t('dashboard.content.shared')
        : ((typeof country?.name === 'string' ? country.name : country?.name?.[locale]) ??
          country?.code ??
          String(countryId))}
    </Badge>
  )
}
