import { useState } from 'react'
import FiltersWrapper from '@/components/filters/FiltersWrapper'
import QueryProvider from '@/store/queryContext/queryContext'
import { useQuery as useFilterQuery } from '@/store/queryContext/useQueryContext'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { DashboardPageHeader } from '@/components/shared/dashboard/atoms/DashboardPageHeader'
import { QueryStateBoundary } from '@/components/shared/query-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { useAuth } from '@/store/auth'
import { usePartialReturns } from '../hooks/usePartialReturns'
import { isReturnScopeCurrent, returnScope } from '../queries/partial-returns.keys'
import { canReadReturns } from '../utils/partial-return-access'
import { partialReturnFiltersSchema, returnStatusSchema } from '../schemas/partial-return.commands'
import { NegotiatedReturnsList } from '../components/NegotiatedReturnsList'
import { ReturnRequestsListSkeleton } from '../components/ReturnRequestsList'

export default function NegotiatedReturnsPage() {
  const code = useDashboardCountry()?.code ?? ''
  const actor = useAuth()
  const { t } = useTranslation()
  if (!canReadReturns(actor) || !isReturnScopeCurrent(returnScope(code)))
    return (
      <main>
        <DashboardPageHeader title={t('returnRequests.title')} />
        <p role="alert">{t('returnRequests.review.unauthorized')}</p>
      </main>
    )
  return (
    <QueryProvider resetQueryNamesOnChange={['page']}>
      <Content key={JSON.stringify(returnScope(code))} code={code} />
    </QueryProvider>
  )
}
function Content({ code }: { code: string }) {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const raw = Object.fromEntries(params)
  const [invalidDraft, setInvalidDraft] = useState(false)
  const parsed = readFilters(raw)
  // An invalid URL is shown as validation, not silently interpreted as a different filter.
  const query = usePartialReturns(code, parsed.success ? parsed.data : {}, parsed.success)
  const update = (name: string, value: string) => {
    const next = new URLSearchParams(params)
    value ? next.set(name, value) : next.delete(name)
    if (name !== 'page') next.delete('page')
    setParams(next)
  }
  return (
    <main className="space-y-4" dir={t('returnRequests.direction')}>
      <DashboardPageHeader title={t('returnRequests.title')} />
      <FiltersWrapper
        showSearch={false}
        filterNames={filterNames}
        resetQueryNamesOnChange={['page']}
        dialogTitle={t('returnRequests.filters.title')}
        onReset={() => setInvalidDraft(false)}
        onApply={(draft) => {
          const valid = readFilters(draft ?? {}).success
          setInvalidDraft(!valid)
          return valid ? undefined : false
        }}
      >
        <ReviewFilters invalid={invalidDraft} />
      </FiltersWrapper>
      {!parsed.success ? (
        <p role="alert">{t('returnRequests.review.invalidFilters')}</p>
      ) : (
        <QueryStateBoundary
          isPaused={query.isPaused}
          isLoading={query.isLoading}
          loadingFallback={<ReturnRequestsListSkeleton />}
          isLoadingError={query.isError && !query.data}
          isRefetchError={query.isRefetchError}
          hasData={!!query.data}
          isFetching={query.isFetching}
          onRetry={query.refetch}
        >
          {!!query.data?.invalidRows.length && <p role="alert">{t('returnRequests.invalidRows')}</p>}
          {query.data?.items.length === 0 && !query.data.invalidRows.length && <p>{t('returnRequests.empty')}</p>}
          <NegotiatedReturnsList items={query.data?.items ?? []} countryCode={code} />
          {query.data && (
            <nav aria-label={t('returnRequests.review.pagination')} className="flex items-center gap-3">
              <Button
                variant="outline"
                disabled={query.data.meta.current_page <= 1 || query.isFetching}
                onClick={() => update('page', String(query.data!.meta.current_page - 1))}
              >
                {t('returnRequests.review.previous')}
              </Button>
              <span>
                {t('returnRequests.review.page', {
                  page: query.data.meta.current_page,
                  total: query.data.meta.last_page,
                })}
              </span>
              <Button
                variant="outline"
                disabled={query.data.meta.current_page >= query.data.meta.last_page || query.isFetching}
                onClick={() => update('page', String(query.data!.meta.current_page + 1))}
              >
                {t('returnRequests.review.next')}
              </Button>
            </nav>
          )}
        </QueryStateBoundary>
      )}
    </main>
  )
}

const filterNames = ['status', 'order_id', 'warehouse_id', 'date_from', 'date_to', 'sort_by', 'sort_dir', 'per_page']
function readFilters(raw: Record<string, string>) {
  return partialReturnFiltersSchema.safeParse({
    page: Number(raw.page || 1),
    per_page: Number(raw.per_page || 20),
    sort_by: raw.sort_by || 'created_at',
    sort_dir: raw.sort_dir || 'asc',
    ...(raw.status ? { status: raw.status.split(',') } : {}),
    ...Object.fromEntries(['order_id', 'warehouse_id'].filter((key) => raw[key]).map((key) => [key, Number(raw[key])])),
    ...Object.fromEntries(['date_from', 'date_to'].filter((key) => raw[key]).map((key) => [key, raw[key]])),
  })
}
function ReviewFilters({ invalid }: { invalid: boolean }) {
  const { t } = useTranslation()
  const { forwardQuery, forwardAddQuery } = useFilterQuery()
  const raw = forwardQuery ?? {}
  const update = (name: string, value: string) => forwardAddQuery({ [name]: value })
  return (
    <>
      {' '}
      <section aria-label={t('returnRequests.filters.title')} className="space-y-4">
        <label>
          {t('returnRequests.fields.status')}
          <select
            className="block w-full rounded-md border bg-background p-2"
            value={raw.status ?? ''}
            onChange={(e) => update('status', e.target.value)}
          >
            <option value="">{t('returnRequests.filters.all')}</option>
            {returnStatusSchema.options.map((status) => (
              <option key={status} value={status}>
                {t(`returnRequests.status.${status}`)}
              </option>
            ))}
          </select>
        </label>
        {['order_id', 'warehouse_id', 'date_from', 'date_to'].map((name) => (
          <label key={name}>
            {t(`returnRequests.review.filters.${name}`)}
            <Input
              type={name.endsWith('_id') ? 'number' : 'date'}
              min={name.endsWith('_id') ? 1 : undefined}
              value={raw[name] ?? ''}
              onChange={(e) => update(name, e.target.value)}
            />
          </label>
        ))}
        <label>
          {t('returnRequests.filters.sortBy')}
          <select
            className="block w-full rounded-md border bg-background p-2"
            value={raw.sort_by ?? 'created_at'}
            onChange={(e) => update('sort_by', e.target.value)}
          >
            {['created_at', 'status'].map((value) => (
              <option key={value} value={value}>
                {t(`returnRequests.filters.sort.${value}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('returnRequests.filters.sortDir')}
          <select
            className="block w-full rounded-md border bg-background p-2"
            value={raw.sort_dir ?? 'asc'}
            onChange={(e) => update('sort_dir', e.target.value)}
          >
            {['asc', 'desc'].map((value) => (
              <option key={value} value={value}>
                {t(`returnRequests.filters.direction.${value}`)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('returnRequests.review.pageSize')}
          <select
            className="block w-full rounded-md border bg-background p-2"
            value={raw.per_page ?? '20'}
            onChange={(e) => update('per_page', e.target.value)}
          >
            {[10, 20, 50, 100].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      </section>
      {invalid && <p role="alert">{t('returnRequests.review.invalidFilters')}</p>}
    </>
  )
}
