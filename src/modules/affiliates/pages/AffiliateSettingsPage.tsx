import { useAffiliateAccess } from '../config/affiliate-access'
import { useTranslation } from 'react-i18next'

import { DashboardPageHeader } from '@/components/shared/dashboard/atoms/DashboardPageHeader'
import { QueryStateBoundary } from '@/components/shared/query-state'
import { AffiliateSettingsForm } from '@/modules/affiliates/components/AffiliateSettingsForm'
import { AffiliateSettingsSkeleton } from '@/modules/affiliates/components/AffiliateSettingsSkeleton'
import { useAffiliateSettings } from '@/modules/affiliates/hooks/useAffiliateSettings'
import { useUpdateAffiliateSettings } from '@/modules/affiliates/hooks/useUpdateAffiliateSettings'

export default function AffiliateSettingsPage() {
  const allowed = useAffiliateAccess('settingsRead')
  const { t } = useTranslation()
  const query = useAffiliateSettings()
  const update = useUpdateAffiliateSettings()
  const canWrite = useAffiliateAccess('settingsWrite')
  if (!allowed) return null
  return (
    <main className="min-w-0 space-y-5">
      <QueryStateBoundary
        loadingFallback={<AffiliateSettingsSkeleton />}
        isLoading={query.isLoading}
        isLoadingError={query.isError && !query.data}
        isRefetchError={query.isRefetchError}
        isPaused={query.isPaused}
        isFetching={query.isFetching}
        hasData={Boolean(query.data)}
        onRetry={query.refetch}
      >
        {query.data ? (
          <>
            <AffiliateSettingsForm
              settings={query.data}
              canWrite={canWrite}
              isSubmitting={update.isPending}
              onSubmit={update.mutateAsync}
            />
            {Boolean(query.data.minPayouts?.length) && (
              <section className="rounded-xl border p-4">
                <h2 className="font-semibold">{t('affiliates.settings.fields.minimumPayoutAmount')}</h2>
                <dl>
                  {query.data.minPayouts?.map((row) => (
                    <div key={row.countryId} className="flex justify-between gap-4">
                      <dt>{row.countryCode}</dt>
                      <dd>
                        <bdi>
                          {row.amount} {row.currency.code}
                        </bdi>
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </>
        ) : (
          <DashboardPageHeader title={t('affiliates.settings.title')} />
        )}
      </QueryStateBoundary>
    </main>
  )
}
