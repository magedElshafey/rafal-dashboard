import { useState } from 'react'
import { LaravelReturnWorkspace } from '../components/LaravelReturnWorkspace'
import FiltersWrapper from '@/components/filters/FiltersWrapper'
import QueryProvider from '@/store/queryContext/queryContext'
import { useQuery as useFilterQuery } from '@/store/queryContext/useQueryContext'
import { useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { DashboardPageHeader } from '@/components/shared/dashboard/atoms/DashboardPageHeader'
import { QueryStateBoundary } from '@/components/shared/query-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { useAuth } from '@/store/auth'
import { useLaravelList } from '../hooks/usePartialReturns'
import { isReturnScopeCurrent, returnScope } from '../queries/partial-returns.keys'
import { hasStaffPermission } from '@/modules/auth/utils/staff-authorization'
import { NegotiatedReturnsList } from '../components/NegotiatedReturnsList'
import { ReturnRequestsListSkeleton } from '../components/ReturnRequestsList'

export default function NegotiatedReturnsPage({ expected = false }: { expected?: boolean }) {
  const { id } = useParams()
  const warehouseId = expected ? Number(id) : undefined
  const code = useDashboardCountry()?.code ?? ''
  const actor = useAuth()
  const { t } = useTranslation()
  if (
    !hasStaffPermission(actor, expected ? 'returns.receive' : 'returns.view') ||
    !isReturnScopeCurrent(returnScope(code)) ||
    (expected && (!Number.isSafeInteger(warehouseId) || Number(warehouseId) < 1))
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
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const [selected, setSelected] = useState<number | null>(null)
  const raw = Object.fromEntries(params)
  const [invalidDraft, setInvalidDraft] = useState(false)
  const parsed = readFilters(raw, warehouseId)
  // An invalid URL is shown as validation, not silently interpreted as a different filter.
  const query = useLaravelList(code, !!warehouseId, parsed.data, parsed.success)
  const row = warehouseId ? query.data?.items.find((r) => r.id === selected) : undefined
  const update = (name: string, value: string) => {
    const next = new URLSearchParams(params)
    value ? next.set(name, value) : next.delete(name)
    if (name !== 'page') next.delete('page')
    setParams(next)
  }
  return (
    <main className="space-y-4" dir={t('returnRequests.direction')}>
      <DashboardPageHeader title={t(warehouseId ? 'returnRequests.receipt.expected' : 'returnRequests.title')} />
      <FiltersWrapper
        showSearch={false}
        filterNames={warehouseId ? ['search', 'per_page'] : filterNames}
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
          {!!query.data?.invalidRows && <p role="alert">{t('returnRequests.invalidRows')}</p>}
          {query.data?.items.length === 0 && !query.data.invalidRows && <p>{t('returnRequests.empty')}</p>}
          <NegotiatedReturnsList
            items={query.data?.items ?? []}
            countryCode={code}
            expected={!!warehouseId}
            onSelect={warehouseId ? setSelected : undefined}
          />
          {row &&
            (row.items?.length ? (
              <LaravelReturnWorkspace
                key={JSON.stringify(row)}
                detail={{ ...row, items: row.items }}
                country={code}
                disabled={query.isFetching || query.isError || query.isPaused}
                warehouse
              />
            ) : (
              <p role="status">{t('returnRequests.unavailable')}</p>
            ))}
          {query.data && (
            <nav aria-label={t('returnRequests.review.pagination')} className="flex items-center gap-3">
              <Button
                variant="outline"
                disabled={query.data.meta.current_page <= 1 || query.isFetching}
                onClick={() => update('page', String(query.data!.meta.current_page - 1))}
              >
                {t('returnRequests.review.previous')}
              </Button>
              <span>{t('returnRequests.laravel.page', { page: query.data.meta.current_page })}</span>
              <Button
                variant="outline"
                disabled={!query.data.meta.has_more_pages || query.isFetching}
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

const filterNames = ['status', 'warehouse_id', 'order_number', 'search', 'date_from', 'date_to', 'per_page']
function readFilters(raw: Record<string, string>, warehouseId?: number) {
  const names = warehouseId ? ['page', 'per_page', 'search'] : ['page', ...filterNames]
  const data = Object.fromEntries(names.filter((key) => raw[key]).map((key) => [key, raw[key]]))
  const success =
    ['page', 'per_page', 'warehouse_id'].every((k) => !data[k] || /^[1-9]\d*$/.test(data[k])) &&
    !(data.date_from && data.date_to && data.date_from > data.date_to)
  return { data, success }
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
        {
          <label className="block">
            {t('returnRequests.receipt.search')}
            <Input maxLength={100} value={raw.search ?? ''} onChange={(e) => update('search', e.target.value)} />
          </label>
        }
        {!expected && (
          <>
            <label>
              {t('returnRequests.fields.status')}
              <select
                className="block w-full rounded-md border bg-background p-2"
                value={raw.status ?? ''}
                onChange={(e) => update('status', e.target.value)}
              >
                <option value="">{t('returnRequests.filters.all')}</option>
                {['requested', 'approved', 'partially_approved', 'rejected', 'received', 'refunded', 'cancelled'].map(
                  (status) => (
                    <option key={status} value={status}>
                      {t(`returnRequests.status.${status}`)}
                    </option>
                  )
                )}
              </select>
            </label>
            {['order_number', 'warehouse_id', 'date_from', 'date_to'].map((name) => (
              <label key={name}>
                {name === 'order_number'
                  ? t('returnRequests.fields.order')
                  : t(`returnRequests.review.filters.${name}`)}
                <Input
                  type={name === 'order_number' ? 'text' : name.endsWith('_id') ? 'number' : 'date'}
                  min={name.endsWith('_id') ? 1 : undefined}
                  value={raw[name] ?? ''}
                  onChange={(e) => update(name, e.target.value)}
                />
              </label>
            ))}
          </>
        )}
        <label>
          {t('returnRequests.review.pageSize')}
          <select
            className="block w-full rounded-md border bg-background p-2"
            value={raw.per_page ?? '15'}
            onChange={(e) => update('per_page', e.target.value)}
          >
            {[10, 15, 20, 50, 100].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      </section>
      {invalid && <p role="alert">{t('returnRequests.review.invalidFilters')}</p>}
    </>
  )
}
