import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { citiesService } from '@/modules/cities/api/cities.service'
import { citiesKeys } from '@/modules/cities/queries/cities.keys'
import { regionsKeys } from '@/modules/regions/queries/regions.keys'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useDeleteCity() {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: (id: number) => (code ? citiesService.delete(id, code) : citiesService.delete(id)),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: scopedKey(citiesKeys.lists(), code) }),
        queryClient.invalidateQueries({ queryKey: scopedKey(regionsKeys.lists(), code) }),
      ])
      toast.success(t('cities.feedback.deleted'))
    },
    onError: (error) => toastApiError(error, t('cities.feedback.deleteError')),
  })
}
