import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { settingsService } from '@/modules/settings/api/settings.service'
import { settingsKeys } from '@/modules/settings/queries/settings.keys'
import type { SettingsUpdatePayload } from '@/modules/settings/types/settings.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useUpdateSettings() {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()

  return useCountryOperationMutation(code, {
    mutationFn: (payload: SettingsUpdatePayload) => (code ? settingsService.update(payload, code) : settingsService.update(payload)),
    onSuccess: (settings) => {
      queryClient.setQueryData(scopedKey(settingsKeys.detail(), code), settings)
      toast.success(t('settings.feedback.updated'))
    },
    onError: (error) => toastApiError(error, t('settings.feedback.updateError')),
  })
}
