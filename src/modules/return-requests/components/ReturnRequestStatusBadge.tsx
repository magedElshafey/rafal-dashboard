import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { returnRequestStatusLabel } from '../utils/return-request-presentation'

export function ReturnRequestStatusBadge({ value, label }: { value: string; label?: string }) {
  const { t } = useTranslation()
  const variant =
    value === 'approved' ? 'success' : value === 'pending' ? 'warning' : value === 'rejected' ? 'error' : 'outline'
  return (
    <Badge variant={variant}>
      <bdi>{label ?? returnRequestStatusLabel(value, t)}</bdi>
    </Badge>
  )
}
