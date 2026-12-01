import { afterEach, expect, it, vi } from 'vitest'
import type { RouteObject } from 'react-router-dom'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
  vi.clearAllMocks()
})

it.each([true, false])(
  'includes all Affiliate routes/navigation with DEV=%s without environment opt-ins',
  async (dev) => {
    vi.stubEnv('DEV', dev)
    vi.stubEnv('MODE', dev ? 'development' : 'production')
    vi.resetModules()
    const { PrivateRoutes } = await import('@/routes/privateRoutes')
    const { dashboardNavigation } = await import('@/modules/dashboard/layout/dashboard-navigation')
    const { Routes } = await import('@/routes/routes')
    const paths = (routes: RouteObject[]): (string | undefined)[] =>
      routes.flatMap((r) => [r.path, ...paths(r.children ?? [])])
    for (const route of [
      Routes.affiliates,
      Routes.affiliateApplications,
      Routes.affiliateSettings,
      Routes.affiliatePayouts,
    ]) {
      expect(paths(PrivateRoutes)).toContain(route)
      expect(dashboardNavigation.some((item) => item.to === route)).toBe(true)
    }
    for (const route of [Routes.affiliateDetail, Routes.affiliateApplicationDetail, Routes.affiliatePayoutDetail])
      expect(paths(PrivateRoutes)).toContain(route)
  }
)

it('retains real centralized authorization for every available action and service', async () => {
  const { useAuth } = await import('@/store/auth')
  const { canAccessAffiliate } = await import('./affiliate-access')
  const { affiliatesService } = await import('../api/affiliates.service')
  const { affiliateApplicationsService, affiliatePayoutsService } = await import('../api/affiliate-review.service')
  const actions = ['view', 'manage', 'settingsRead', 'settingsWrite', 'payouts', 'payoutDecision'] as const
  useAuth.setState({
    token: 'synthetic',
    isAuthenticated: true,
    verifiedRoles: null,
    effectivePermissions: ['affiliates.manage', 'affiliates.settings.manage', 'affiliates.payouts.process'],
  })
  for (const action of actions) expect(canAccessAffiliate(action)).toBe(false)
  useAuth.setState({ verifiedRoles: ['Staff'], effectivePermissions: ['affiliates.view', 'affiliates.manage.extra'] })
  expect(canAccessAffiliate('view')).toBe(true)
  for (const action of ['manage', 'settingsWrite', 'payouts', 'payoutDecision'] as const)
    expect(canAccessAffiliate(action)).toBe(false)
  const blocked = [
    () => affiliatesService.update(901, { name: 'Synthetic' }),
    () => affiliatesService.resetPassword(901),
    () => affiliateApplicationsService.approve(901, 'CODE1'),
    () => affiliateApplicationsService.reject(901, 'Synthetic reason'),
    () => affiliatePayoutsService.paid(901, { transfer_reference: 'synthetic', transferred_at: '2026-12-01' }),
    () => affiliatePayoutsService.reject(901, 'Synthetic reason'),
  ]
  for (const operation of blocked) await expect(operation()).rejects.toThrow()
  expect(http.post).not.toHaveBeenCalled()
  expect(http.put).not.toHaveBeenCalled()
  useAuth.setState({
    effectivePermissions: ['affiliates.manage', 'affiliates.settings.manage', 'affiliates.payouts.process'],
  })
  for (const action of ['manage', 'settingsWrite', 'payouts', 'payoutDecision'] as const)
    expect(canAccessAffiliate(action)).toBe(true)
  expect(canAccessAffiliate('view')).toBe(false)
  useAuth.setState({ verifiedRoles: ['Super Admin'], effectivePermissions: [] })
  for (const action of actions) expect(canAccessAffiliate(action)).toBe(true)
  http.put.mockResolvedValue({ data: { success: true, message: 'ok', data: null } })
  await affiliatesService.update(901, { name: 'Synthetic' })
  expect(http.put).toHaveBeenCalledOnce()
  useAuth.setState({ isAuthenticated: false })
  for (const action of actions) expect(canAccessAffiliate(action)).toBe(false)
})
