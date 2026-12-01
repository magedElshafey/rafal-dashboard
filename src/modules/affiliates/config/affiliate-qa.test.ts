import { afterEach, expect, it, vi } from 'vitest'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
  vi.clearAllMocks()
})

it.each([
  [true, 'development', false],
  [true, 'affiliate-qa', true],
  [false, 'production', false],
  [false, 'affiliate-qa', false],
] as const)('exposes read-only QA only for DEV=%s mode=%s', async (dev, mode, enabled) => {
  vi.stubEnv('DEV', dev)
  vi.stubEnv('MODE', mode)
  vi.resetModules()
  const gates = await import('./affiliate-feature')
  expect(gates.isAffiliateFeatureEnabled).toBe(enabled)
  expect(gates.isAffiliateQaReadOnly).toBe(enabled)
  expect(gates.isAffiliateSettingsWriteReady).toBe(false)
  expect(gates.isAffiliatePayoutFeatureEnabled).toBe(false)
  expect(gates.isAffiliatePayoutDecisionReady).toBe(false)
})

it('retains verified authorization in QA and blocks every mutation before transport, even for Super Admin', async () => {
  vi.stubEnv('DEV', true)
  vi.stubEnv('MODE', 'affiliate-qa')
  vi.resetModules()
  const { useAuth } = await import('@/store/auth')
  const { canAccessAffiliate } = await import('./affiliate-access')
  const { affiliatesService } = await import('../api/affiliates.service')
  const { affiliateApplicationsService, affiliatePayoutsService } = await import('../api/affiliate-review.service')
  useAuth.setState({
    token: 'synthetic',
    isAuthenticated: true,
    verifiedRoles: null,
    effectivePermissions: ['affiliates.view'],
  })
  expect(canAccessAffiliate('view')).toBe(false)
  useAuth.getState().setVerifiedIdentity('synthetic', ['Staff'], ['affiliates.settings.manage'])
  expect(canAccessAffiliate('settingsRead')).toBe(true)
  expect(canAccessAffiliate('view')).toBe(false)
  useAuth.getState().setVerifiedIdentity('synthetic', ['Super Admin'], [])
  expect(canAccessAffiliate('view')).toBe(true)
  expect(canAccessAffiliate('settingsRead')).toBe(true)
  for (const action of ['manage', 'settingsWrite', 'payouts', 'payoutDecision'] as const)
    expect(canAccessAffiliate(action)).toBe(false)
  const blocked = [
    () =>
      affiliatesService.create({
        name: 'Synthetic',
        mobile: '0551234567',
        email: 'test@example.test',
        platform: 'instagram',
        username: 'test',
        code: 'TEST1',
      }),
    () => affiliatesService.update(1, { name: 'Synthetic' }),
    () => affiliatesService.suspend(1, 'Synthetic reason'),
    () => affiliatesService.reactivate(1, 'Synthetic reason'),
    () => affiliatesService.resetPassword(1),
    () => affiliatesService.generateCode('Synthetic'),
    () =>
      affiliatesService.updateSettings({
        programEnabled: false,
        applicationsEnabled: false,
        customerDiscountPercentage: 10,
        affiliateCommissionPercentage: 10,
        minimumPayoutAmount: '100',
        termsPageId: 1,
      }),
    () => affiliateApplicationsService.approve(1, 'TEST1'),
    () => affiliateApplicationsService.reject(1, 'Synthetic reason'),
    () => affiliatePayoutsService.paid(1, { transfer_reference: 'synthetic', transferred_at: '2026-12-01' }),
    () => affiliatePayoutsService.reject(1, 'Synthetic reason'),
  ]
  for (const operation of blocked) await expect(operation()).rejects.toThrow()
  expect(http.get).not.toHaveBeenCalled()
  expect(http.post).not.toHaveBeenCalled()
  expect(http.put).not.toHaveBeenCalled()
})
