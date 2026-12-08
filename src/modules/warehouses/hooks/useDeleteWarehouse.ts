import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { warehousesService } from '@/modules/warehouses/api/warehouses.service'
import { warehousesKeys } from '@/modules/warehouses/queries/warehouses.keys'
import { isWarehouseStockConflict } from '@/modules/warehouses/utils/warehouse-error.utils'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useDeleteWarehouse() {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: (id: number) => (code ? warehousesService.delete(id, code) : warehousesService.delete(id)),
    onSuccess: async (_response, id) => {
      queryClient.removeQueries({ queryKey: scopedKey(warehousesKeys.detail(id), code), exact: true })
      await queryClient.invalidateQueries({ queryKey: scopedKey(warehousesKeys.lists(), code) })
      toast.success(t('warehouses.feedback.deleted'))
    },
    onError: (error) =>
      toastApiError(
        error,
        t(isWarehouseStockConflict(error) ? 'warehouses.errors.stockConflict' : 'warehouses.feedback.deleteError')
      ),
  })
}
