// Implemented Dashboard capabilities are available in every build.
// Verified authorization and backend enforcement remain independent of availability.
export const isAffiliateFeatureEnabled = true
export const isAffiliatePayoutFeatureEnabled = true
export const isAffiliatePayoutDecisionReady = true
export const isAffiliateSettingsWriteReady = true

export type AffiliatePermission =
  'affiliates.view' | 'affiliates.manage' | 'affiliates.settings.manage' | 'affiliates.payouts.process'

export function hasAffiliatePermission(grants: readonly string[] | null, permission: AffiliatePermission) {
  return grants?.includes(permission) === true
}

export function canReadAffiliateSettings(grants: readonly string[] | null) {
  return (
    hasAffiliatePermission(grants, 'affiliates.view') || hasAffiliatePermission(grants, 'affiliates.settings.manage')
  )
}
