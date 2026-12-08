import { Pencil } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { DashboardCardActions } from '@/components/shared/dashboard/molecules/DashboardCardAction/DashboardCardAction'
import type { StaticPage } from '@/modules/static-pages/types/static-page.types'
import { ContentCopyDialog } from '@/modules/countries/ContentCopyDialog'

type Props = {
  page: StaticPage
  title: string
  onEdit: (page: StaticPage) => void
}

export function StaticPageActions({ page, title, onEdit }: Props) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ContentCopyDialog type="pages" id={page.id} />
      <DashboardCardActions
        triggerLabel={t('staticPages.actions.forPage', { title })}
        actions={[
          {
            id: 'edit',
            label: t('staticPages.actions.edit'),
            accessibleLabel: t('staticPages.actions.editNamed', { title }),
            icon: Pencil,
            onClick: () => onEdit(page),
          },
        ]}
      />
    </div>
  )
}
