import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { getQueryClientAuthBoundaryEpoch } from '@/lib/react-query/query-client'
import { affiliatesService } from '../api/affiliates.service'
import { affiliatesKeys } from '../queries/affiliates.keys'
import type { UpdateAffiliateSettingsPayload } from '../types/affiliate.types'
import { affiliateMessage, toastAffiliateError } from '../utils/affiliate-feedback'
import { isAmbiguousAffiliateCreateError } from './useCreateAffiliate'
export function useUpdateAffiliateSettings() {
  const client = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    retry: false,
    onMutate: () => getQueryClientAuthBoundaryEpoch(),
    mutationFn: (payload: UpdateAffiliateSettingsPayload) => affiliatesService.updateSettings(payload),
    onSuccess: async (result, _payload, epoch) => {
      if (epoch !== getQueryClientAuthBoundaryEpoch()) return
      await client.cancelQueries({ queryKey: affiliatesKeys.settings(), exact: true })
      if (epoch !== getQueryClientAuthBoundaryEpoch()) return
      const { message, ...settings } = result
      client.setQueryData(affiliatesKeys.settings(), settings)
      toast.success(affiliateMessage(message) || t('affiliates.settings.feedback.updated'))
    },
    onError: async (error, _payload, epoch) => {
      if (epoch !== getQueryClientAuthBoundaryEpoch()) return
      if (!isAmbiguousAffiliateCreateError(error)) {
        toastAffiliateError(error, t('affiliates.settings.feedback.updateError'), true)
        return
      }
      toast.warning(t('affiliates.feedback.mutationUnconfirmed'))
      await client.cancelQueries({ queryKey: affiliatesKeys.settings(), exact: true })
      if (epoch !== getQueryClientAuthBoundaryEpoch()) return
      await client.invalidateQueries({ queryKey: affiliatesKeys.settings(), exact: true })
    },
  })
}
