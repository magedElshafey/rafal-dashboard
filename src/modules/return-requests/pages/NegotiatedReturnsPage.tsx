import { useState } from 'react'
import FiltersWrapper from '@/components/filters/FiltersWrapper'
import QueryProvider from '@/store/queryContext/queryContext'
import { useQuery as useFilterQuery } from '@/store/queryContext/useQueryContext'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Routes } from '@/routes/routes'
import { withCountry } from '@/modules/countries/dashboard-country'
import { useTranslation } from 'react-i18next'
import { DashboardPageHeader } from '@/components/shared/dashboard/atoms/DashboardPageHeader'
import { QueryStateBoundary } from '@/components/shared/query-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { useAuth } from '@/store/auth'
import { usePartialReturns } from '../hooks/usePartialReturns'
import { isReturnScopeCurrent, returnScope } from '../queries/partial-returns.keys'
import { canReadReturns, canReceiveReturns } from '../utils/partial-return-access'
import { partialReturnFiltersSchema, returnStatusSchema } from '../schemas/partial-return.commands'
import { NegotiatedReturnsList } from '../components/NegotiatedReturnsList'
import { ReturnRequestsListSkeleton } from '../components/ReturnRequestsList'

export default function NegotiatedReturnsPage({ expected = false }: { expected?: boolean }) {
  const { id } = useParams()
  const warehouseId = expected ? Number(id) : undefined
  const code = useDashboardCountry()?.code ?? ''
  const actor = useAuth()
  const { t } = useTranslation()
  if (
    !canReadReturns(actor) ||
    !isReturnScopeCurrent(returnScope(code)) ||
    (expected && (!warehouseId || !canReceiveReturns(actor, warehouseId)))
  )
    return (
      <main>
        <DashboardPageHeader title={t('returnRequests.title')} />
        <p role="alert">{t('returnRequests.review.unauthorized')}</p>
      </main>
    )
  return (
    <QueryProvider resetQueryNamesOnChange={['page']}>
      <Content key={JSON.stringify([returnScope(code), warehouseId])} code={code} warehouseId={warehouseId} />
    </QueryProvider>
  )
}
function Content({ code, warehouseId }: { code: string; warehouseId?: number }) {
  const actor = useAuth()
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const raw = Object.fromEntries(params)
  const [invalidDraft, setInvalidDraft] = useState(false)
  const parsed = readFilters(raw, warehouseId)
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
      <DashboardPageHeader title={t(warehouseId ? 'returnRequests.receipt.expected' : 'returnRequests.title')} />
      {warehouseId ? (
        <p>
          {t('returnRequests.review.filters.warehouse_id')}: {warehouseId}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {actor.returnAccess?.warehouse_ids
            .filter((id) => canReceiveReturns(actor, id))
            .map((id) => (
              <Button key={id} asChild variant="outline">
                <Link to={Routes.warehouseExpectedReturnsPath(id) + withCountry('', code)}>
                  {t('returnRequests.receipt.expectedWarehouse', { id })}
                </Link>
              </Button>
            ))}
        </div>
      )}
      <FiltersWrapper
        showSearch={false}
        filterNames={warehouseId ? [...filterNames.filter((name) => name !== 'warehouse_id'), 'q'] : filterNames}
        resetQueryNamesOnChange={['page']}
        dialogTitle={t('returnRequests.filters.title')}
        onReset={() => setInvalidDraft(false)}
        onApply={(draft) => {
          const valid = readFilters(draft ?? {}, warehouseId).success
          setInvalidDraft(!valid)
          return valid ? undefined : false
        }}
      >
        <ReviewFilters invalid={invalidDraft} expected={!!warehouseId} />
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
          <NegotiatedReturnsList items={query.data?.items ?? []} countryCode={code} expected={!!warehouseId} />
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
function readFilters(raw: Record<string, string>, warehouseId?: number) {
  return partialReturnFiltersSchema.safeParse({
    page: Number(raw.page || 1),
    per_page: Number(raw.per_page || 20),
    sort_by: raw.sort_by || 'created_at',
    sort_dir: raw.sort_dir || 'asc',
    ...(raw.status ? { status: raw.status.split(',') } : {}),
    ...Object.fromEntries(['order_id', 'warehouse_id'].filter((key) => raw[key]).map((key) => [key, Number(raw[key])])),
    ...Object.fromEntries(['date_from', 'date_to'].filter((key) => raw[key]).map((key) => [key, raw[key]])),
    ...(warehouseId ? { view: 'expected', warehouse_id: warehouseId, ...(raw.q ? { q: raw.q.trim() } : {}) } : {}),
  })
}
function ReviewFilters({ invalid, expected }: { invalid: boolean; expected: boolean }) {
  const { t } = useTranslation()
  const { forwardQuery, forwardAddQuery } = useFilterQuery()
  const raw = forwardQuery ?? {}
  const update = (name: string, value: string) => forwardAddQuery({ [name]: value })
  return (
    <>
      {' '}
      <section aria-label={t('returnRequests.filters.title')} className="space-y-4">
        {expected && (
          <label className="block">
            {t('returnRequests.receipt.search')}
            <Input maxLength={100} value={raw.q ?? ''} onChange={(e) => update('q', e.target.value)} />
          </label>
        )}
        <label>
          {t('returnRequests.fields.status')}
          <select
            className="block w-full rounded-md border bg-background p-2"
            value={raw.status ?? ''}
            onChange={(e) => update('status', e.target.value)}
          >
            <option value="">{t('returnRequests.filters.all')}</option>
            {returnStatusSchema.options
              .filter((status) => !expected || ['approved', 'partially_approved'].includes(status))
              .map((status) => (
                <option key={status} value={status}>
                  {t(`returnRequests.status.${status}`)}
                </option>
              ))}
          </select>
        </label>
        {['order_id', ...(!expected ? ['warehouse_id'] : []), 'date_from', 'date_to'].map((name) => (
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
