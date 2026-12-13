import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { categoriesService } from '@/modules/categories/api/categories.service'
import { affectedCategoryList } from '@/modules/categories/queries/categories.keys'
import type { CategoryPayload } from '@/modules/categories/types/category.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useCreateCategory() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    mutationFn: (payload: CategoryPayload) => categoriesService.create(payload),
    onSuccess: async (_response, payload) => {
      await queryClient.invalidateQueries({ predicate: (query) => affectedCategoryList(query, [payload.country_id]) })
      toast.success(t('categories.feedback.created'))
    },
    onError: (error) => toastApiError(error, t('categories.feedback.createError')),
  })
}
