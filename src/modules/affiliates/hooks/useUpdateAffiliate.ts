import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { getQueryClientAuthBoundaryEpoch } from '@/lib/react-query/query-client'
import { affiliatesService } from '../api/affiliates.service'
import { affiliatesKeys } from '../queries/affiliates.keys'
import type { UpdateAffiliatePayload } from '../types/affiliate.types'
import { affiliateMessage, toastAffiliateError } from '../utils/affiliate-feedback'
import { isAmbiguousAffiliateCreateError } from './useCreateAffiliate'
export function useUpdateAffiliate(id: number) {
  const client = useQueryClient()
  const { t } = useTranslation()
  return useMutation({
    retry: false,
    onMutate: () => getQueryClientAuthBoundaryEpoch(),
    mutationFn: (payload: UpdateAffiliatePayload) => affiliatesService.update(id, payload),
    onSuccess: async (result, _payload, epoch) => {
      if (epoch !== getQueryClientAuthBoundaryEpoch()) return
      await Promise.all([
        client.cancelQueries({ queryKey: affiliatesKeys.detail(id) }),
        client.cancelQueries({ queryKey: affiliatesKeys.lists() }),
      ])
      if (epoch !== getQueryClientAuthBoundaryEpoch()) return
      await Promise.all([
        client.invalidateQueries({ queryKey: affiliatesKeys.detail(id) }),
        client.invalidateQueries({ queryKey: affiliatesKeys.lists() }),
      ])
      if (epoch === getQueryClientAuthBoundaryEpoch())
        toast.success(affiliateMessage(result) || t('affiliates.feedback.updated'))
    },
    onError: async (error, _payload, epoch) => {
      if (epoch !== getQueryClientAuthBoundaryEpoch()) return
      if (!isAmbiguousAffiliateCreateError(error)) {
        toastAffiliateError(error, t('affiliates.feedback.updateError'), true)
        return
      }
      toast.warning(t('affiliates.feedback.mutationUnconfirmed'))
      await Promise.all([
        client.cancelQueries({ queryKey: affiliatesKeys.detail(id) }),
        client.cancelQueries({ queryKey: affiliatesKeys.lists() }),
      ])
      if (epoch !== getQueryClientAuthBoundaryEpoch()) return
      await Promise.all([
        client.invalidateQueries({ queryKey: affiliatesKeys.detail(id) }),
        client.invalidateQueries({ queryKey: affiliatesKeys.lists() }),
      ])
    },
  })
}
