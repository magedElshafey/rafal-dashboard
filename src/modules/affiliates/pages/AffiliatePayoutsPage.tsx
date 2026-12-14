import { useDashboardCountryScope } from '@/modules/countries/useDashboardCountryRecord'
import { useAffiliateAccess } from '../config/affiliate-access'
import { useSearchParams, Link } from 'react-router-dom'
import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { useRtl } from '@/hooks/useRtl'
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
import { affiliatePayoutsService } from '../api/affiliate-review.service'
export default function AffiliatePayoutsPage() {
  const allowed = useAffiliateAccess('payouts')
  const { t } = useTranslation()
  const { isRtl } = useRtl()
  const client = useQueryClient()
  const [params, setParams] = useSearchParams()
  const value = params.get('status')
  const status = ['pending', 'paid', 'rejected'].includes(value ?? '') ? value! : 'pending'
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
  const scope = useDashboardCountryScope(allowed)
  const query = useInfinitePaginatedQuery({
    queryKey: ['affiliates', 'payouts', status, ...scope.key],
    queryFn: (page, signal) => affiliatePayoutsService.list(page, signal, status, ...scope.requestIds()),
    enabled: scope.resolved && allowed,
    retry: false,
  })
  const rows = query.data?.pages.flatMap((p) => p.items) ?? []
  const columns = ['name', 'code', 'amount', 'iban', 'status'].map((key) => ({
    id: key,
    header: t('affiliates.payouts.' + key),
  }))
  if (!allowed) return null
  return (
    <main className="space-y-5">
      <DashboardPageHeader title={t('affiliates.payouts.title')} />
      <div className="w-full sm:max-w-xs">
        <Label htmlFor="payout-status" className="mb-2">
          {t('affiliates.fields.status')}
        </Label>
        <Select
          dir={isRtl ? 'rtl' : 'ltr'}
          value={status}
          onValueChange={(nextStatus) => {
            if (nextStatus === status) return
            client.removeQueries({ queryKey: ['affiliates', 'payouts', nextStatus, ...scope.key], exact: true })
            setParams((previous) => {
              const next = new URLSearchParams(previous)
              next.delete('page')
              next.set('status', nextStatus)
              return next
            })
          }}
        >
          <SelectTrigger id="payout-status" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent dir={isRtl ? 'rtl' : 'ltr'}>
            {['pending', 'paid', 'rejected'].map((s) => (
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
        <ResponsiveDataLayout
          header={null}
          isEmpty={!rows.length}
          empty={<EmptyState title={t('affiliates.payouts.emptyStatus.' + status)} />}
        >
          <ResponsiveDataDesktop>
            <ResponsiveDataTable columns={columns} aria-label={t('affiliates.payouts.title')}>
              {rows.map((row) => (
                <ResponsiveDataTableRow key={row.id}>
                  {columns.map((col) => (
                    <ResponsiveDataTableCell key={col.id}>
                      <bdi>
                        {col.id === 'name' ? (
                          <Link
                            className="underline focus-visible:outline-ring"
                            to={Routes.affiliatePayoutDetailPath(row.id)}
                          >
                            {row.affiliate.name}
                          </Link>
                        ) : col.id === 'status' ? (
                          t('affiliates.reviewStatus.' + row.status)
                        ) : col.id === 'amount' ? (
                          row.amount == null ? (
                            t('affiliates.summary.unavailable')
                          ) : (
                            `${row.amount} ${row.currency ?? ''}`
                          )
                        ) : col.id === 'iban' ? (
                          row.iban_masked || t('affiliates.summary.unavailable')
                        ) : (
                          row.affiliate[col.id as 'name' | 'code']
                        )}
                      </bdi>
                    </ResponsiveDataTableCell>
                  ))}
                </ResponsiveDataTableRow>
              ))}
            </ResponsiveDataTable>
          </ResponsiveDataDesktop>
          <ResponsiveDataMobileCards>
            {rows.map((row) => (
              <ResponsiveDataMobileCard
                key={row.id}
                title={
                  <Link to={Routes.affiliatePayoutDetailPath(row.id)} className="underline focus-visible:outline-ring">
                    {row.affiliate.name}
                  </Link>
                }
                facts={
                  <>
                    {columns.slice(1).map((col) => (
                      <ResponsiveDataFact key={col.id} label={col.header}>
                        <bdi>
                          {col.id === 'status'
                            ? t('affiliates.reviewStatus.' + row.status)
                            : col.id === 'amount'
                              ? row.amount == null
                                ? t('affiliates.summary.unavailable')
                                : `${row.amount} ${row.currency ?? ''}`
                              : col.id === 'iban'
                                ? row.iban_masked || t('affiliates.summary.unavailable')
                                : row.affiliate.code}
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
