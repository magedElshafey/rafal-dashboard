import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { warehousesService } from '@/modules/warehouses/api/warehouses.service'
import { warehousesKeys } from '@/modules/warehouses/queries/warehouses.keys'
import type { WarehouseCreatePayload } from '@/modules/warehouses/types/warehouse.types'
import { isWarehouseCityConflict } from '@/modules/warehouses/utils/warehouse-error.utils'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useCreateWarehouse() {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: (payload: WarehouseCreatePayload) => (code ? warehousesService.create(payload, code) : warehousesService.create(payload)),
    onSuccess: async (response) => {
      queryClient.setQueryData(scopedKey(warehousesKeys.detail(response.data.id), code), response)
      await queryClient.invalidateQueries({ queryKey: scopedKey(warehousesKeys.lists(), code) })
      toast.success(t('warehouses.feedback.created'))
    },
    onError: (error) =>
      toastApiError(
        error,
        t(isWarehouseCityConflict(error) ? 'warehouses.errors.cityConflict' : 'warehouses.feedback.createError')
      ),
  })
}
