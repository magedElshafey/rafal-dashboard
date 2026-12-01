import type { AffiliatePasswordReset } from '../types/affiliate.types'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { getQueryClientAuthBoundaryEpoch } from '@/lib/react-query/query-client'
import { affiliatesService } from '../api/affiliates.service'
import { affiliatesKeys } from '../queries/affiliates.keys'
import { affiliateMessage, toastAffiliateError } from '../utils/affiliate-feedback'
import { isAmbiguousAffiliateCreateError } from './useCreateAffiliate'
export type AffiliateManagementAction = 'suspend' | 'reactivate' | 'resetPassword'
export function isAffiliateStatusConflict(error: unknown) {
  return isAxiosError(error) && error.response?.status === 409
}
export function useAffiliateAction(id: number, action: AffiliateManagementAction) {
  const client = useQueryClient()
  const { t } = useTranslation()
  const reconcile = async (epoch: number | undefined) => {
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
  }
  return useMutation<AffiliatePasswordReset | string | void, unknown, string, number>({
    retry: false,
    onMutate: () => getQueryClientAuthBoundaryEpoch(),
    mutationFn: (reason: string) =>
      action === 'resetPassword' ? affiliatesService.resetPassword(id) : affiliatesService[action](id, reason),
    onSuccess: async (result, _reason, epoch) => {
      if (epoch !== getQueryClientAuthBoundaryEpoch()) return
      if (action !== 'resetPassword') await reconcile(epoch)
      if (epoch !== getQueryClientAuthBoundaryEpoch()) return
      const sms = typeof result === 'object' ? result : undefined
      toast.success(affiliateMessage(sms ? sms.message : result) || t(`affiliates.feedback.${action}`))
      if (sms && !sms.sms_sent) toast.warning(affiliateMessage(sms.sms_message) || t('affiliates.feedback.smsFailed'))
    },
    onError: async (error, _reason, epoch) => {
      if (epoch !== getQueryClientAuthBoundaryEpoch()) return
      if (isAmbiguousAffiliateCreateError(error)) {
        toast.warning(t('affiliates.feedback.mutationUnconfirmed'))
        await reconcile(epoch)
      } else {
        toastAffiliateError(error, t(`affiliates.feedback.${action}Error`), true)
        if (isAffiliateStatusConflict(error)) await reconcile(epoch)
      }
    },
  })
}
