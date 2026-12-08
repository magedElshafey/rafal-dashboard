import { useQueryClient } from '@tanstack/react-query'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { staticPagesService } from '@/modules/static-pages/api/static-pages.service'
import { staticPagesKeys } from '@/modules/static-pages/queries/static-pages.keys'
import type { StaticPageCreatePayload } from '@/modules/static-pages/types/static-page.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useCreateStaticPage() {
  const code = useDashboardCountry()?.code
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: (payload: StaticPageCreatePayload) =>
      code ? staticPagesService.create(payload, code) : staticPagesService.create(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: scopedKey(staticPagesKeys.lists(), code) })
      toast.success(t('staticPages.feedback.created'))
    },
    onError: (error) => toastApiError(error, t('staticPages.feedback.createError')),
  })
}
