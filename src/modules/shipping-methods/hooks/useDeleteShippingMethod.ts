import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { shippingMethodsService } from '@/modules/shipping-methods/api/shipping-methods.service'
import { shippingMethodsKeys } from '@/modules/shipping-methods/queries/shipping-methods.keys'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useDeleteShippingMethod() {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: (id: number) => (code ? shippingMethodsService.delete(id, code) : shippingMethodsService.delete(id)),
    onSuccess: async (_data, id) => {
      queryClient.removeQueries({ queryKey: scopedKey(['shipping-methods', 'detail', id], code), exact: true })
      await queryClient.invalidateQueries({ queryKey: scopedKey(shippingMethodsKeys.lists(), code) })
      toast.success(t('shippingMethods.feedback.deleted'))
    },
    onError: (error) => toastApiError(error, t('shippingMethods.feedback.deleteError')),
  })
}
