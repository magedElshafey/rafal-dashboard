import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { useDashboardCountryRecord } from '@/modules/countries/useDashboardCountryRecord'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { loyaltyService } from '@/modules/loyalty/api/loyalty.service'
import { loyaltyKeys } from '@/modules/loyalty/queries/loyalty.keys'
import type { LoyaltyAdjustmentPayload } from '@/modules/loyalty/types/loyalty.types'

export function useAdjustCustomerLoyalty(customerId: number) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()

  const code = useDashboardCountry()?.code
  const { country } = useDashboardCountryRecord()
  return useCountryOperationMutation(code, {
    retry: false,
    mutationFn: (payload: LoyaltyAdjustmentPayload) => {
      if (!country) throw new Error(t('dashboard.country.unavailable'))
      return loyaltyService.adjustCustomerPoints(customerId, payload, country.id)
    },
    onSuccess: async (summary) => {
      queryClient.setQueryData(scopedKey(loyaltyKeys.customerSummary(customerId), code), summary)
      await queryClient.invalidateQueries({
        queryKey: scopedKey(loyaltyKeys.customerLedgers(customerId), code),
        refetchType: 'active',
      })
      toast.success(t('loyalty.customer.adjustment.feedback.success'))
    },
  })
}
