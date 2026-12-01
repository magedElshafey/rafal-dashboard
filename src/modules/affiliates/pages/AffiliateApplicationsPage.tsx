import { useAffiliateAccess } from '../config/affiliate-access'
import { useSearchParams, Link, useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Eye } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { useRtl } from '@/hooks/useRtl'
import { DashboardCardActions } from '@/components/shared/dashboard/molecules/DashboardCardAction/DashboardCardAction'
import { Routes } from '@/routes/routes'
import { useTranslation } from 'react-i18next'
import { DashboardPageHeader } from '@/components/shared/dashboard/atoms/DashboardPageHeader'
import {
  ResponsiveDataLayout,
  ResponsiveDataDesktop,
  ResponsiveDataTable,
  ResponsiveDataTableRow,
  ResponsiveDataTableCell,
  ResponsiveDataMobileCards,
  ResponsiveDataMobileCard,
  ResponsiveDataFact,
} from '@/components/shared/data-display/ResponsiveDataLayout'
import { EmptyState } from '@/components/shared/empty-state'
import { QueryStateBoundary } from '@/components/shared/query-state'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { affiliateApplicationsService } from '../api/affiliate-review.service'
export default function AffiliateApplicationsPage() {
  const allowed = useAffiliateAccess('view')
  const { t } = useTranslation()
  const { isRtl } = useRtl()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [params, setParams] = useSearchParams()
  const value = params.get('status')
  const status = ['pending', 'approved', 'rejected'].includes(value ?? '') ? value! : 'pending'
  useEffect(() => {
    if (!allowed || value === status) return
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        next.set('status', status)
        next.delete('page')
        return next
      },
      { replace: true }
    )
  }, [allowed, value, status, setParams])
  const query = useInfinitePaginatedQuery({
    queryKey: ['affiliates', 'applications', status],
    queryFn: (page, signal) => affiliateApplicationsService.list(page, signal, status),
    enabled: allowed,
    retry: false,
  })
  const rows = query.data?.pages.flatMap((p) => p.items) ?? []
  const columns = ['name', 'phone', 'platform', 'followers_range', 'status'].map((key) => ({
    id: key,
    header: t('affiliates.applications.' + key),
  }))
  const viewAction = (id: number, name: string) => (
    <DashboardCardActions
      actions={[
        {
          id: 'view',
          label: t('affiliates.actions.view'),
          accessibleLabel: t('affiliates.actions.viewNamed', { name }),
          icon: Eye,
          onClick: () => navigate(Routes.affiliateApplicationDetailPath(id)),
        },
      ]}
    />
  )
  if (!allowed) return null
  return (
    <main className="space-y-5">
      <DashboardPageHeader title={t('affiliates.applications.title')} />
      <div className="w-full sm:max-w-xs">
        <Label htmlFor="application-status" className="mb-2">
          {t('affiliates.fields.status')}
        </Label>
        <Select
          dir={isRtl ? 'rtl' : 'ltr'}
          value={status}
          onValueChange={(nextStatus) => {
            if (nextStatus === status) return
            client.removeQueries({ queryKey: ['affiliates', 'applications', nextStatus], exact: true })
            setParams((previous) => {
              const next = new URLSearchParams(previous)
              next.delete('page')
              next.set('status', nextStatus)
              return next
            })
          }}
        >
          <SelectTrigger id="application-status" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent dir={isRtl ? 'rtl' : 'ltr'}>
            {['pending', 'approved', 'rejected'].map((s) => (
              <SelectItem key={s} value={s}>
                {t('affiliates.reviewStatus.' + s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <QueryStateBoundary
        loadingFallback={<Skeleton className="h-64 w-full" />}
        isLoading={query.isLoading}
        isLoadingError={query.isError && !query.data}
        isRefetchError={query.isRefetchError}
        isPaused={query.isPaused}
        isFetching={query.isFetching}
        hasData={Boolean(query.data)}
        onRetry={query.refetch}
      >
        {query.data ? (
          <p>{t('affiliates.applications.pendingCount', { count: query.data.pages.at(-1)!.extra.pendingCount })}</p>
        ) : null}
        <ResponsiveDataLayout
          header={
            query.data ? (
              <p>{t('affiliates.applications.total', { count: query.data.pages.at(-1)!.paginate.total })}</p>
            ) : null
          }
          isEmpty={!rows.length}
          empty={<EmptyState title={t('affiliates.applications.emptyStatus.' + status)} />}
        >
          <ResponsiveDataDesktop>
            <ResponsiveDataTable
              columns={[...columns, { id: 'actions', header: t('affiliates.actions.label'), className: 'w-20' }]}
              aria-label={t('affiliates.applications.title')}
            >
              {rows.map((row) => (
                <ResponsiveDataTableRow key={row.id}>
                  {columns.map((col) => (
                    <ResponsiveDataTableCell key={col.id}>
                      <bdi>
                        {col.id === 'name' ? (
                          <Link
                            className="underline focus-visible:outline-ring"
                            to={Routes.affiliateApplicationDetailPath(row.id)}
                          >
                            {row.name.trim() ? row.name : t('affiliates.applications.unnamed', { id: row.id })}
                          </Link>
                        ) : col.id === 'status' ? (
                          t('affiliates.reviewStatus.' + row.status)
                        ) : (
                          row[col.id as 'name' | 'phone' | 'platform' | 'followers_range']
                        )}
                      </bdi>
                    </ResponsiveDataTableCell>
                  ))}
                  <ResponsiveDataTableCell>
                    {viewAction(
                      row.id,
                      row.name.trim() ? row.name : t('affiliates.applications.unnamed', { id: row.id })
                    )}
                  </ResponsiveDataTableCell>
                </ResponsiveDataTableRow>
              ))}
            </ResponsiveDataTable>
          </ResponsiveDataDesktop>
          <ResponsiveDataMobileCards>
            {rows.map((row) => (
              <ResponsiveDataMobileCard
                key={row.id}
                title={
                  <Link
                    to={Routes.affiliateApplicationDetailPath(row.id)}
                    className="underline focus-visible:outline-ring"
                  >
                    {row.name.trim() ? row.name : t('affiliates.applications.unnamed', { id: row.id })}
                  </Link>
                }
                actions={viewAction(
                  row.id,
                  row.name.trim() ? row.name : t('affiliates.applications.unnamed', { id: row.id })
                )}
                facts={
                  <>
                    {columns.slice(1).map((col) => (
                      <ResponsiveDataFact key={col.id} label={col.header}>
                        <bdi>
                          {col.id === 'status'
                            ? t('affiliates.reviewStatus.' + row.status)
                            : row[col.id as 'phone' | 'platform' | 'followers_range']}
                        </bdi>
                      </ResponsiveDataFact>
                    ))}
                  </>
                }
              />
            ))}
          </ResponsiveDataMobileCards>
        </ResponsiveDataLayout>
        {query.hasNextPage ? (
          <Button disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
            {t(query.isFetchNextPageError ? 'affiliates.actions.retry' : 'affiliates.actions.loadMore')}
          </Button>
        ) : null}
      </QueryStateBoundary>
    </main>
  )
}
