import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { categoriesService } from '@/modules/categories/api/categories.service'
import { affectedCategoryList, categoriesKeys } from '@/modules/categories/queries/categories.keys'
import type { Category } from '@/modules/categories/types/category.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useDeleteCategory() {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    mutationFn: (category: Category) => categoriesService.delete(category.id),
    onSuccess: async (_response, category) => {
      queryClient.removeQueries({ queryKey: categoriesKeys.detail(category.id), exact: true })
      await queryClient.invalidateQueries({
        predicate: (query) => affectedCategoryList(query, [category.country_id]),
      })
      toast.success(t('categories.feedback.deleted'))
    },
    onError: (error) => toastApiError(error, t('categories.feedback.deleteError')),
  })
}
