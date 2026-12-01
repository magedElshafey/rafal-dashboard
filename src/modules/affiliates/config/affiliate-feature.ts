// Operational release gates remain independent of verified staff authorization (ADR-012).
// Explicit local QA mode only. Production builds remain closed, even with --mode affiliate-qa.
export const isAffiliateQaReadOnly = import.meta.env.DEV && import.meta.env.MODE === 'affiliate-qa'
export const isAffiliateFeatureEnabled = isAffiliateQaReadOnly
export const isAffiliatePayoutFeatureEnabled = false
// Separate from read readiness: response interpretation and staging acceptance are unresolved.
export const isAffiliatePayoutDecisionReady = false
export const isAffiliateSettingsWriteReady = false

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
