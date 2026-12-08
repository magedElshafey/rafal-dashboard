import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { citiesService } from '@/modules/cities/api/cities.service'
import { citiesKeys } from '@/modules/cities/queries/cities.keys'
import type { CityPayload } from '@/modules/cities/types/city.types'
import { regionsKeys } from '@/modules/regions/queries/regions.keys'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useCreateCity() {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: (payload: CityPayload) => (code ? citiesService.create(payload, code) : citiesService.create(payload)),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: scopedKey(citiesKeys.lists(), code) }),
        queryClient.invalidateQueries({ queryKey: scopedKey(regionsKeys.lists(), code) }),
      ])
      toast.success(t('cities.feedback.created'))
    },
    onError: (error) => toastApiError(error, t('cities.feedback.createError')),
  })
}
