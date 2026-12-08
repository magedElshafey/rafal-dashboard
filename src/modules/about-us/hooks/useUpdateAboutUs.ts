import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { aboutUsService } from '@/modules/about-us/api/about-us.service'
import { aboutUsKeys } from '@/modules/about-us/queries/about-us.keys'
import type { AboutUsUpdatePayload } from '@/modules/about-us/types/about-us.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useUpdateAboutUs() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const code = useDashboardCountry()?.code
  return useCountryOperationMutation(code, {
    mutationFn: (payload: AboutUsUpdatePayload) =>
      code ? aboutUsService.update(payload, code) : aboutUsService.update(payload),
    onSuccess: (aboutUs) => {
      queryClient.setQueryData(scopedKey(aboutUsKeys.detail(), code), aboutUs)
      toast.success(t('aboutUs.feedback.updated'))
    },
    onError: (error) => toastApiError(error, t('aboutUs.feedback.updateError')),
  })
}
