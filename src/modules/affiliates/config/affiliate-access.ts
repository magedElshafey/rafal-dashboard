import { useAuth } from '@/store/auth'
import { canAccessStaffAction } from '@/modules/auth/utils/staff-authorization'
import {
  isAffiliateFeatureEnabled,
  isAffiliatePayoutFeatureEnabled,
  isAffiliatePayoutDecisionReady,
  isAffiliateSettingsWriteReady,
  isAffiliateQaReadOnly,
} from './affiliate-feature'

export type AffiliateAction = 'view' | 'manage' | 'settingsRead' | 'settingsWrite' | 'payouts' | 'payoutDecision'
const requiredPermissions: Record<AffiliateAction, readonly string[]> = {
  view: ['affiliates.view'],
  manage: ['affiliates.manage'],
  settingsRead: ['affiliates.view', 'affiliates.settings.manage'],
  settingsWrite: ['affiliates.settings.manage'],
  payouts: ['affiliates.payouts.process'],
  payoutDecision: ['affiliates.payouts.process'],
}
export function permitsAffiliateAction(grants: readonly string[] | null, action: AffiliateAction): boolean {
  return requiredPermissions[action].some((permission) => grants?.includes(permission) === true)
}
export function affiliateActionReleased(action: AffiliateAction) {
  return (
    isAffiliateFeatureEnabled &&
    (action !== 'manage' || !isAffiliateQaReadOnly) &&
    (!['payouts', 'payoutDecision'].includes(action) || isAffiliatePayoutFeatureEnabled) &&
    (action !== 'payoutDecision' || isAffiliatePayoutDecisionReady) &&
    (action !== 'settingsWrite' || isAffiliateSettingsWriteReady)
  )
}
export function canAccessAffiliate(action: AffiliateAction) {
  const state = useAuth.getState()
  return state.isAuthenticated && affiliateActionReleased(action) && permitsStaffAffiliateAction(state, action)
}
export function useAffiliateAccess(action: AffiliateAction) {
  return useAuth(
    (state) => state.isAuthenticated && affiliateActionReleased(action) && permitsStaffAffiliateAction(state, action)
  )
}

function permitsStaffAffiliateAction(state: ReturnType<typeof useAuth.getState>, action: AffiliateAction) {
  return requiredPermissions[action].some((permission) => canAccessStaffAction(state, permission))
}
