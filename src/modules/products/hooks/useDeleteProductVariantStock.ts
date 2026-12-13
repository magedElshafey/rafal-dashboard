import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { productVariantStocksService } from '@/modules/products/api/product-variant-stocks.service'
import { productsKeys } from '@/modules/products/queries/products.keys'
import { inventoryKeys } from '@/modules/inventory/queries/inventory.keys'
import type { ProductDetail } from '@/modules/products/types/product.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'

export type DeleteProductVariantStockVariables = { variantId: number; warehouseId: number }

export function useDeleteProductVariantStock(productId: number) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const code = useDashboardCountry()?.code
  const detailKey = code ? ['products', 'country', code, 'stock-detail', productId] : productsKeys.detail(productId)
  const inventoryKey = scopedKey(inventoryKeys.all, code)
  return useCountryOperationMutation(code, {
    mutationFn: ({ variantId, warehouseId }: DeleteProductVariantStockVariables) =>
      code
        ? productVariantStocksService.delete(productId, variantId, warehouseId, code)
        : productVariantStocksService.delete(productId, variantId, warehouseId),
    onSuccess: async (_response, variables) => {
      queryClient.setQueryData<ProductDetail>(detailKey, (product) =>
        product
          ? {
              ...product,
              variants: product.variants.map((variant) =>
                variant.id === variables.variantId
                  ? {
                      ...variant,
                      warehouseStocks: variant.warehouseStocks.filter(
                        (stock) => stock.warehouseId !== variables.warehouseId
                      ),
                    }
                  : variant
              ),
            }
          : product
      )
      await queryClient.cancelQueries({ queryKey: inventoryKey })
      await queryClient.invalidateQueries({ queryKey: inventoryKey })
      toast.success(t('products.variants.stock.feedback.deleted'))
    },
    onError: (error) => toastApiError(error, t('products.variants.stock.feedback.deleteError')),
  })
}
