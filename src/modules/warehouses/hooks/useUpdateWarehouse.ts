import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { warehousesService } from '@/modules/warehouses/api/warehouses.service'
import { warehousesKeys } from '@/modules/warehouses/queries/warehouses.keys'
import type { WarehouseUpdatePayload } from '@/modules/warehouses/types/warehouse.types'
import { isWarehouseCityConflict } from '@/modules/warehouses/utils/warehouse-error.utils'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useUpdateWarehouse(id: number | null) {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: (payload: WarehouseUpdatePayload) => {
      if (id === null) throw new Error('Cannot update a Warehouse without an ID')
      return (code ? warehousesService.update(id, payload, code) : warehousesService.update(id, payload))
    },
    onSuccess: async (response) => {
      queryClient.setQueryData(scopedKey(warehousesKeys.detail(response.data.id), code), response)
      await queryClient.invalidateQueries({ queryKey: scopedKey(warehousesKeys.lists(), code) })
      toast.success(t('warehouses.feedback.updated'))
    },
    onError: (error) =>
      toastApiError(
        error,
        t(isWarehouseCityConflict(error) ? 'warehouses.errors.cityConflict' : 'warehouses.feedback.updateError')
      ),
  })
}
