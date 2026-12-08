import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { citiesService } from '@/modules/cities/api/cities.service'
import { citiesKeys } from '@/modules/cities/queries/cities.keys'
import type { CityUpdatePayload } from '@/modules/cities/types/city.types'
import { regionsKeys } from '@/modules/regions/queries/regions.keys'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useUpdateCity(id: number | null) {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: (payload: CityUpdatePayload) => {
      if (id === null) throw new Error('Cannot update a City without an ID')
      return (code ? citiesService.update(id, payload, code) : citiesService.update(id, payload))
    },
    onSuccess: async (_, payload) => {
      const invalidations = [queryClient.invalidateQueries({ queryKey: scopedKey(citiesKeys.lists(), code) })]
      if (payload.regionId !== undefined) {
        invalidations.push(queryClient.invalidateQueries({ queryKey: scopedKey(regionsKeys.lists(), code) }))
      }
      await Promise.all(invalidations)
      toast.success(t('cities.feedback.updated'))
    },
    onError: (error) => toastApiError(error, t('cities.feedback.updateError')),
  })
}
