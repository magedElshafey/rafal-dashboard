import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { categoriesService } from '@/modules/categories/api/categories.service'
import { affectedCategoryList, categoriesKeys } from '@/modules/categories/queries/categories.keys'
import type { CategoryPayload } from '@/modules/categories/types/category.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useUpdateCategory(id: number | null) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    mutationFn: (payload: CategoryPayload) => categoriesService.update(id as number, payload),
    onSuccess: async (response) => {
      const original = queryClient.getQueryData<typeof response>(categoriesKeys.detail(response.data.id))?.data
      queryClient.setQueryData(categoriesKeys.detail(response.data.id), response)
      await queryClient.invalidateQueries({
        predicate: (query) => affectedCategoryList(query, [original?.country_id, response.data.country_id]),
      })
      toast.success(t('categories.feedback.updated'))
    },
    onError: (error) => toastApiError(error, t('categories.feedback.updateError')),
  })
}
