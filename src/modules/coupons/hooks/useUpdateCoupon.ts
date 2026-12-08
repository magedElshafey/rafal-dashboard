import { useQueryClient } from '@tanstack/react-query'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { couponsService } from '@/modules/coupons/api/coupons.service'
import { couponsKeys } from '@/modules/coupons/queries/coupons.keys'
import type { CouponUpdatePayload } from '@/modules/coupons/types/coupon.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useUpdateCoupon(id: number | null) {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: (payload: CouponUpdatePayload) => {
      if (id === null) throw new Error('Cannot update a Coupon without an ID')
      return code ? couponsService.update(id, payload, code) : couponsService.update(id, payload)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: scopedKey(['coupons', 'detail', id], code), exact: true })
      await queryClient.invalidateQueries({ queryKey: scopedKey(couponsKeys.lists(), code) })
      toast.success(t('coupons.feedback.updated'))
    },
    onError: (error) => toastApiError(error, t('coupons.feedback.updateError')),
  })
}
