import { useQueryClient } from '@tanstack/react-query'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { bannersService } from '@/modules/banners/api/banners.service'
import { bannersKeys } from '@/modules/banners/queries/banners.keys'
import type { BannerPayload } from '@/modules/banners/types/banner.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useUpdateBanner(id: number | null) {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: (payload: BannerPayload) =>
      code ? bannersService.update(id as number, payload, code) : bannersService.update(id as number, payload),
    onSuccess: async (response) => {
      queryClient.setQueryData(scopedKey(bannersKeys.detail(response.data.id), code), response)
      await queryClient.invalidateQueries({ queryKey: scopedKey(bannersKeys.lists(), code) })
      toast.success(t('banners.feedback.updated'))
    },
    onError: (error) => toastApiError(error, t('banners.feedback.updateError')),
  })
}
