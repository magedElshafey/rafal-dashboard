import { useQueryClient } from '@tanstack/react-query'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { productVariantStocksService } from '@/modules/products/api/product-variant-stocks.service'
import { productsKeys } from '@/modules/products/queries/products.keys'
import { inventoryKeys } from '@/modules/inventory/queries/inventory.keys'
import type { ProductDetail } from '@/modules/products/types/product.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export type PutProductVariantStockVariables = { variantId: number; warehouseId: number; quantity: number }

export function usePutProductVariantStock(
  productId: number,
  options?: { suppressForbiddenRedirect?: boolean; revalidateProduct?: boolean }
) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const code = useDashboardCountry()?.code
  const detailKey = code ? ['products', 'country', code, 'stock-detail', productId] : productsKeys.detail(productId)
  const inventoryKey = scopedKey(inventoryKeys.all, code)
  return useCountryOperationMutation(code, {
    mutationFn: ({ variantId, warehouseId, quantity }: PutProductVariantStockVariables) =>
      code
        ? productVariantStocksService.put(productId, variantId, warehouseId, quantity, { ...options, countryCode: code, suppressForbiddenRedirect: true })
        : options
        ? productVariantStocksService.put(productId, variantId, warehouseId, quantity, options)
        : productVariantStocksService.put(productId, variantId, warehouseId, quantity),
    onSuccess: async (stock, variables) => {
      if (options?.revalidateProduct)
        await queryClient.cancelQueries({ queryKey: detailKey, exact: true })
      queryClient.setQueryData<ProductDetail>(detailKey, (product) =>
        product
          ? {
              ...product,
              variants: product.variants.map((variant) => {
                if (variant.id !== variables.variantId) return variant
                const exists = variant.warehouseStocks.some((item) => item.warehouseId === stock.warehouseId)
                return {
                  ...variant,
                  warehouseStocks: exists
                    ? variant.warehouseStocks.map((item) => (item.warehouseId === stock.warehouseId ? stock : item))
                    : [...variant.warehouseStocks, stock],
                }
              }),
            }
          : product
      )
      // Status and update time are backend-owned; never infer them from the submitted quantity.
      await queryClient.cancelQueries({ queryKey: inventoryKey })
      await queryClient.invalidateQueries({ queryKey: inventoryKey })
      if (options?.revalidateProduct)
        await queryClient.invalidateQueries({ queryKey: detailKey, exact: true })
      toast.success(t('products.variants.stock.feedback.saved'))
    },
    onError: (error) => toastApiError(error, t('products.variants.stock.feedback.saveError')),
  })
}
