import { useDashboardCountryRecord } from '@/modules/countries/useDashboardCountryRecord'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { QueryStateNotice } from '@/components/shared/query-state/components/QueryStateNotice'
import { RouteLoadingFallback } from '@/components/shared/RouteLoadingFallback'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useCustomerLoyalty } from '@/modules/loyalty/hooks/useCustomerLoyalty'
import { useQuery } from '@/store/queryContext/useQueryContext'
import { readLoyaltyLedgerFilters } from '@/modules/loyalty/utils/loyalty-ledger'
import { readLoyaltyPage } from '@/modules/loyalty/utils/loyalty-pagination'
import { CustomerLoyaltyAdjustmentDialog } from './CustomerLoyaltyAdjustmentDialog'
import { CustomerLoyaltyFilters } from './CustomerLoyaltyFilters'
import { CustomerLoyaltyLedger } from './CustomerLoyaltyLedger'
import { CustomerLoyaltySummary } from './CustomerLoyaltySummary'

export function CustomerLoyaltyWorkspace({ customerId }: { customerId: number }) {
  const code = useDashboardCountry()?.code
  const directory = useDashboardCountryRecord()
  if (code && directory.isPending) return <RouteLoadingFallback />
  if (code && (directory.isError || !directory.country))
    return (
      <QueryStateNotice
        kind="loading-error"
        onRetry={() => void directory.refetch()}
        isRetrying={directory.isFetching}
      />
    )
  return <CustomerWallet customerId={customerId} />
}

function CustomerWallet({ customerId }: { customerId: number }) {
  const { t } = useTranslation()
  const { forwardAddQuery, forwardQuery } = useQuery()
  const [adjustmentOpen, setAdjustmentOpen] = useState(false)
  const adjustmentTriggerRef = useRef<HTMLButtonElement>(null)
  const filters = readLoyaltyLedgerFilters(forwardQuery)
  const rawPage = forwardQuery?.page
  const page = readLoyaltyPage(rawPage)
  useEffect(() => {
    if (rawPage !== undefined && rawPage !== String(page)) {
      forwardAddQuery({ page: String(page) }, { replace: true })
    }
  }, [forwardAddQuery, page, rawPage])
  const summaryQuery = useCustomerLoyalty(customerId, true)
  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button ref={adjustmentTriggerRef} onClick={() => setAdjustmentOpen(true)}>
          {t('loyalty.customer.adjustment.action')}
        </Button>
      </div>
      <CustomerLoyaltySummary query={summaryQuery} />
      <CustomerLoyaltyFilters filters={filters} />
      <CustomerLoyaltyLedger customerId={customerId} filters={filters} page={page} />
      <CustomerLoyaltyAdjustmentDialog
        customerId={customerId}
        summary={summaryQuery.data}
        open={adjustmentOpen}
        onOpenChange={setAdjustmentOpen}
        triggerRef={adjustmentTriggerRef}
      />
    </div>
  )
}
