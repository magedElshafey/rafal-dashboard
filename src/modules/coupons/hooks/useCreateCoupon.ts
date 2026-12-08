import { useQueryClient } from '@tanstack/react-query'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { couponsService } from '@/modules/coupons/api/coupons.service'
import { couponsKeys } from '@/modules/coupons/queries/coupons.keys'
import type { CouponCreatePayload } from '@/modules/coupons/types/coupon.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useCreateCoupon() {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: (payload: CouponCreatePayload) =>
      code ? couponsService.create(payload, code) : couponsService.create(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: scopedKey(couponsKeys.lists(), code) })
      toast.success(t('coupons.feedback.created'))
    },
    onError: (error) => toastApiError(error, t('coupons.feedback.createError')),
  })
}
