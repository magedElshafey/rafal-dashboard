import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/store/auth'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { QueryStateBoundary } from '@/components/shared/query-state'
import { useLaravelDetail } from '../hooks/usePartialReturns'
import { returnScope, isReturnScopeCurrent } from '../queries/partial-returns.keys'
import { hasStaffPermission } from '@/modules/auth/utils/staff-authorization'
import { ReturnRequestBackLink, ReturnRequestWorkspace } from '../components/ReturnRequestWorkspace'
import { LaravelReturnWorkspace } from '../components/LaravelReturnWorkspace'

export default function NegotiatedReturnDetailPage() {
  const { id } = useParams()
  const code = useDashboardCountry()?.code ?? ''
  const actor = useAuth()
  const { t } = useTranslation()
  if (!hasStaffPermission(actor, 'returns.view') || !isReturnScopeCurrent(returnScope(code)))
    return (
      <main>
        <ReturnRequestBackLink />
        <p role="alert">{t('returnRequests.review.unauthorized')}</p>
      </main>
    )
  if (!/^[1-9]\d*$/.test(id ?? '') || !Number.isSafeInteger(Number(id)))
    return (
      <main>
        <ReturnRequestBackLink />
        <p role="alert">{t('returnRequests.invalidId')}</p>
      </main>
    )
  return <Content key={JSON.stringify([id, returnScope(code)])} id={Number(id)} code={code} />
}
function Content({ id, code }: { id: number; code: string }) {
  const query = useLaravelDetail(code, id)
  const { i18n } = useTranslation()
  const detail = query.data
  const disabled = query.isFetching || query.isError || query.isPaused
  return (
    <main className="min-w-0 space-y-4">
      <QueryStateBoundary
        isLoading={query.isLoading}
        loadingFallback={<ReturnRequestWorkspace />}
        isLoadingError={query.isError && !detail}
        isRefetchError={query.isRefetchError}
        hasData={!!detail}
        isFetching={query.isFetching}
        isPaused={query.isPaused}
        onRetry={query.refetch}
      >
        {detail && (
          <LaravelReturnWorkspace
            key={JSON.stringify([i18n.language, detail])}
            detail={detail}
            country={code}
            disabled={disabled}
          />
        )}
      </QueryStateBoundary>
    </main>
  )
}
