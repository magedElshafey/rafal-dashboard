import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { isAxiosError } from 'axios'
import { getQueryClientAuthBoundaryEpoch } from '@/lib/react-query/query-client'
import { affiliatesService } from '../api/affiliates.service'
import { affiliatesKeys } from '../queries/affiliates.keys'
import type { CreateAffiliatePayload } from '../types/affiliate.types'
import { affiliateMessage, toastAffiliateError } from '../utils/affiliate-feedback'
export function isAmbiguousAffiliateCreateError(error: unknown) {
  return error != null && (!isAxiosError(error) || !error.response || error.response.status >= 500)
}
export function useCreateAffiliate() {
  const client = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    retry: false,
    onMutate: () => getQueryClientAuthBoundaryEpoch(),
    mutationFn: (payload: CreateAffiliatePayload) => affiliatesService.create(payload),
    onSuccess: async (result, _payload, epoch) => {
      if (epoch !== getQueryClientAuthBoundaryEpoch()) return
      await client.cancelQueries({ queryKey: affiliatesKeys.lists() })
      if (epoch !== getQueryClientAuthBoundaryEpoch()) return
      await client.invalidateQueries({ queryKey: affiliatesKeys.lists() })
      if (epoch !== getQueryClientAuthBoundaryEpoch()) return
      toast.success(affiliateMessage(result.message) || t('affiliates.feedback.created'))
      if (!result.sms_sent) toast.warning(affiliateMessage(result.sms_message) || t('affiliates.feedback.smsFailed'))
    },
    onError: async (error, _payload, epoch) => {
      if (epoch !== getQueryClientAuthBoundaryEpoch()) return
      if (isAmbiguousAffiliateCreateError(error)) {
        toast.warning(t('affiliates.feedback.createUnconfirmed'))
        await client.cancelQueries({ queryKey: affiliatesKeys.lists() })
        if (epoch !== getQueryClientAuthBoundaryEpoch()) return
        await client.invalidateQueries({ queryKey: affiliatesKeys.lists() })
      } else toastAffiliateError(error, t('affiliates.feedback.createError'), true)
    },
  })
}
