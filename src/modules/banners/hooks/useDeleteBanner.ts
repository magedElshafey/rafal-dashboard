import { useQueryClient } from '@tanstack/react-query'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { bannersService } from '@/modules/banners/api/banners.service'
import { bannersKeys } from '@/modules/banners/queries/banners.keys'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useDeleteBanner() {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: (id: number) => (code ? bannersService.delete(id, code) : bannersService.delete(id)),
    onSuccess: async (_response, id) => {
      queryClient.removeQueries({ queryKey: scopedKey(bannersKeys.detail(id), code), exact: true })
      await queryClient.invalidateQueries({ queryKey: scopedKey(bannersKeys.lists(), code) })
      toast.success(t('banners.feedback.deleted'))
    },
    onError: (error) => toastApiError(error, t('banners.feedback.deleteError')),
  })
}
