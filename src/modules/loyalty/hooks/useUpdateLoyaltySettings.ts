import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { useDashboardCountryRecord } from '@/modules/countries/useDashboardCountryRecord'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { isAxiosError } from 'axios'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { loyaltyService } from '@/modules/loyalty/api/loyalty.service'
import { loyaltyKeys } from '@/modules/loyalty/queries/loyalty.keys'
import type { LoyaltySettingsUpdatePayload } from '@/modules/loyalty/types/loyalty.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useUpdateLoyaltySettings() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()

  const code = useDashboardCountry()?.code
  const { country } = useDashboardCountryRecord()
  return useCountryOperationMutation(code, {
    mutationFn: (payload: LoyaltySettingsUpdatePayload) => {
      if (!country) throw new Error(t('dashboard.country.unavailable'))
      return loyaltyService.updateSettings(payload, country.id, country.currency.decimals)
    },
    onSuccess: async (settings) => {
      queryClient.setQueryData(scopedKey(loyaltyKeys.settings(), code), settings)
      await queryClient.invalidateQueries({ queryKey: scopedKey(loyaltyKeys.histories(), code), refetchType: 'active' })
      toast.success(t('loyalty.feedback.updated'))
    },
    onError: (error) => {
      if (isAxiosError(error) && error.response?.status === 409) return
      toastApiError(error, t('loyalty.feedback.updateError'))
    },
  })
}
