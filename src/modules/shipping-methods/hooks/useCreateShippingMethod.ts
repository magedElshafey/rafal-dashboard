import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { shippingMethodsService } from '@/modules/shipping-methods/api/shipping-methods.service'
import { shippingMethodsKeys } from '@/modules/shipping-methods/queries/shipping-methods.keys'
import type { ShippingMethodCreatePayload } from '@/modules/shipping-methods/types/shipping-method.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useCreateShippingMethod() {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: (payload: ShippingMethodCreatePayload) => (code ? shippingMethodsService.create(payload, code) : shippingMethodsService.create(payload)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: scopedKey(shippingMethodsKeys.lists(), code) })
      toast.success(t('shippingMethods.feedback.created'))
    },
    onError: (error) => toastApiError(error, t('shippingMethods.feedback.createError')),
  })
}
