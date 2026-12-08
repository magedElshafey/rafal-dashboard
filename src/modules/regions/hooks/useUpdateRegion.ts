import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { regionsService } from '@/modules/regions/api/regions.service'
import { regionsKeys } from '@/modules/regions/queries/regions.keys'
import type { RegionPayload } from '@/modules/regions/types/region.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useUpdateRegion(id: number | null) {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: (payload: RegionPayload) => (code ? regionsService.update(id as number, payload, code) : regionsService.update(id as number, payload)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: scopedKey(regionsKeys.lists(), code) })
      toast.success(t('regions.feedback.updated'))
    },
    onError: (error) => toastApiError(error, t('regions.feedback.updateError')),
  })
}
