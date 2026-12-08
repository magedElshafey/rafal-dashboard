import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'

/** Only inspect fields present in a list projection; the report owns complete counts. */
export function MissingTranslationBadge({ values }: { values: readonly (string | null | undefined)[] }) {
  const { t } = useTranslation()
  if (
    values.every((value) =>
      Boolean(
        value
          ?.replace(/<[^>]*>/g, '')
          .replace(/&nbsp;|&#160;/g, ' ')
          .trim()
      )
    )
  )
    return null
  return (
    <Badge variant="outline" className="ms-2">
      {t('dashboard.content.missing')}
    </Badge>
  )
}
