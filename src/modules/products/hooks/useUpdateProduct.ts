import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { productsService } from '@/modules/products/api/products.service'
import { productsKeys } from '@/modules/products/queries/products.keys'
import type { ProductUpdatePayload } from '@/modules/products/types/product.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'
import { ProductLoyaltyUpdateUnconfirmedError } from '../utils/product-error.utils'

export function useUpdateProduct(id: number) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    retry: false,
    mutationFn: (payload: ProductUpdatePayload) => productsService.update(id, payload),
    onSuccess: async (product) => {
      queryClient.setQueryData(productsKeys.detail(product.id), product)
      await queryClient.invalidateQueries({ queryKey: productsKeys.lists() })
      toast.success(t('products.feedback.updated'))
    },
    onError: (error) => {
      if (error instanceof ProductLoyaltyUpdateUnconfirmedError) toast.warning(t('products.loyalty.updateUnconfirmed'))
      else toastApiError(error, t('products.feedback.updateError'))
    },
  })
}
