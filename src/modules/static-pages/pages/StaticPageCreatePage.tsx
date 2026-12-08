import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

import { DashboardPageHeader } from '@/components/shared/dashboard/atoms/DashboardPageHeader'
import { StaticPageForm } from '@/modules/static-pages/components/StaticPageForm'
import { useCreateStaticPage } from '@/modules/static-pages/hooks/useCreateStaticPage'
import { Routes } from '@/routes/routes'
import { useCountryLink } from '@/modules/countries/dashboard-country'

function StaticPageCreatePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const back = useCountryLink(Routes.staticPages)
  const create = useCreateStaticPage()
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  return (
    <main className="min-w-0">
      <DashboardPageHeader title={t('staticPages.create.title')} description={t('staticPages.create.description')} />
      <StaticPageForm
        mode="create"
        isSubmitting={create.isPending}
        onSubmit={async (payload) => {
          const created = await create.mutateAsync(payload)
          if (mounted.current) navigate(back)
          return created
        }}
      />
    </main>
  )
}

export default StaticPageCreatePage
