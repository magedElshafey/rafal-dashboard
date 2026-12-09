import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/store/auth'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { QueryStateBoundary } from '@/components/shared/query-state'
import { usePartialReturn } from '../hooks/usePartialReturns'
import { returnScope, isReturnScopeCurrent } from '../queries/partial-returns.keys'
import { canReadReturns } from '../utils/partial-return-access'
import { normalizeReturnRequest } from '../utils/return-request-normalizers'
import { ReturnRequestBackLink, ReturnRequestWorkspace } from '../components/ReturnRequestWorkspace'
import { PartialReturnWorkspace } from '../components/PartialReturnWorkspace'

export default function NegotiatedReturnDetailPage() {
  const { id } = useParams()
  const code = useDashboardCountry()?.code ?? ''
  const actor = useAuth()
  const { t } = useTranslation()
  if (!canReadReturns(actor) || !isReturnScopeCurrent(returnScope(code)))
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
  const query = usePartialReturn(code, id)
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
        {detail &&
          (detail.contract_kind === 'legacy_return_v0' ? (
            <ReturnRequestWorkspace request={normalizeReturnRequest(detail)} negotiated={detail} disabled={disabled} />
          ) : (
            <PartialReturnWorkspace detail={detail} countryCode={code} disabled={disabled} refetch={query.refetch} />
          ))}
      </QueryStateBoundary>
    </main>
  )
}
