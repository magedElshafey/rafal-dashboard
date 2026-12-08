import { useQueryClient } from '@tanstack/react-query'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { couponsService } from '@/modules/coupons/api/coupons.service'
import { couponsKeys } from '@/modules/coupons/queries/coupons.keys'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useDeleteCoupon() {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: (id: number) => (code ? couponsService.delete(id, code) : couponsService.delete(id)),
    onSuccess: async (_data, id) => {
      queryClient.removeQueries({ queryKey: scopedKey(['coupons', 'detail', id], code), exact: true })
      await queryClient.invalidateQueries({ queryKey: scopedKey(couponsKeys.lists(), code) })
      toast.success(t('coupons.feedback.deleted'))
    },
    onError: (error) => toastApiError(error, t('coupons.feedback.deleteError')),
  })
}
