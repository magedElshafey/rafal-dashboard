import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => {
  const requestUse = vi.fn()
  const responseUse = vi.fn()
  return {
    requestUse,
    responseUse,
    createAxios: vi.fn(() => ({
      interceptors: { request: { use: requestUse }, response: { use: responseUse } },
    })),
    isCancel: vi.fn(() => false),
    clearQueryClientAtAuthBoundary: vi.fn(),
    getState: vi.fn(),
    logout: vi.fn(),
    revokeIdentity: vi.fn(),
    notifyErrorResponse: vi.fn(),
  }
})

vi.mock('axios', () => ({
  default: { create: mocks.createAxios, isCancel: mocks.isCancel },
}))
vi.mock('@/config/axios.helpers', () => ({
  applyCommonHeaders: vi.fn(),
  notifyErrorResponse: mocks.notifyErrorResponse,
  notifySuccessResponse: vi.fn(),
}))
vi.mock('@/lib/react-query/query-client', () => ({
  clearQueryClientAtAuthBoundary: mocks.clearQueryClientAtAuthBoundary,
}))
vi.mock('@/store/auth', () => ({ useAuth: { getState: mocks.getState } }))
vi.mock('./env', () => ({ default: { API_BASE: 'https://api.test' } }))

import './axios'

type ResponseErrorHandler = (error: {
  code?: string
  config?: { url?: string; headers: { get: (name: string) => unknown }; suppressForbiddenRedirect?: boolean }
  response?: { status: number }
}) => Promise<never>

const responseErrorHandler = mocks.responseUse.mock.calls[0]?.[1] as ResponseErrorHandler

describe('shared axios auth boundary', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/')
    mocks.clearQueryClientAtAuthBoundary.mockClear()
    mocks.getState.mockReset()
    mocks.logout.mockClear()
    mocks.revokeIdentity.mockClear()
    mocks.isCancel.mockClear()
    mocks.notifyErrorResponse.mockClear()
  })

  it('uses the single neutral API base URL', () => {
    expect(mocks.createAxios).toHaveBeenCalledTimes(1)
    expect(mocks.createAxios).toHaveBeenCalledWith({ baseURL: 'https://api.test' })
  })

  it('clears the authenticated session and redirects to /login on a current-token 401', async () => {
    mocks.getState.mockReturnValue({
      isAuthenticated: true,
      logout: mocks.logout,
      token: 'current-token',
    })
    const error = {
      config: { headers: { get: () => 'Bearer current-token' } },
      response: { status: 401 },
    }

    await expect(responseErrorHandler(error)).rejects.toBe(error)

    expect(mocks.clearQueryClientAtAuthBoundary).toHaveBeenCalledOnce()
    expect(mocks.logout).toHaveBeenCalledOnce()
  })

  it('allows a feature to own a documented domain 403 without a global redirect', async () => {
    mocks.getState.mockReturnValue({ token: 'current-token', isAuthenticated: true })
    const error = {
      config: { headers: { get: () => 'Bearer current-token' }, suppressForbiddenRedirect: true },
      response: { status: 403 },
    }

    await expect(responseErrorHandler(error)).rejects.toBe(error)

    expect(mocks.notifyErrorResponse).toHaveBeenCalledWith(error)
    expect(mocks.clearQueryClientAtAuthBoundary).not.toHaveBeenCalled()
    expect(mocks.logout).not.toHaveBeenCalled()
    expect(window.location.pathname).toBe('/')
  })
  it('ignores stale-session 403 responses without notification or session disruption', async () => {
    mocks.getState.mockReturnValue({ token: 'new-token', isAuthenticated: true })
    const error = { config: { headers: { get: () => 'Bearer old-token' } }, response: { status: 403 } }
    await expect(responseErrorHandler(error)).rejects.toBe(error)
    expect(mocks.notifyErrorResponse).not.toHaveBeenCalled()
    expect(mocks.logout).not.toHaveBeenCalled()
    expect(window.location.pathname).toBe('/')
  })
  it('revokes current verified identity on an authorization 403, including Super Admin', async () => {
    mocks.getState.mockReturnValue({
      token: 'current-token',
      isAuthenticated: true,
      revokeIdentity: mocks.revokeIdentity,
    })
    const error = {
      config: { url: '/dashboard/affiliates', headers: { get: () => 'Bearer current-token' } },
      response: { status: 403 },
    }
    await expect(responseErrorHandler(error)).rejects.toBe(error)
    expect(mocks.revokeIdentity).toHaveBeenCalledWith('current-token')
  })
  it.each(['/dashboard/orders/1', '/dashboard/roles/1', '/dashboard/affiliate-program-other', undefined])(
    'does not revoke Affiliate identity for unrelated 403 at %s',
    async (url) => {
      mocks.getState.mockReturnValue({
        token: 'current-token',
        isAuthenticated: true,
        revokeIdentity: mocks.revokeIdentity,
      })
      for (const suppressForbiddenRedirect of [true, false]) {
        const error = {
          config: { url, headers: { get: () => 'Bearer current-token' }, suppressForbiddenRedirect },
          response: { status: 403 },
        }
        await expect(responseErrorHandler(error)).rejects.toBe(error)
      }
      expect(mocks.revokeIdentity).not.toHaveBeenCalled()
      expect(mocks.clearQueryClientAtAuthBoundary).not.toHaveBeenCalled()
    }
  )
  it.each([
    '/dashboard/auth/profile',
    '/dashboard/affiliate-settings',
    '/dashboard/affiliate-applications/1/reject',
    '/dashboard/affiliate-payouts/1',
    'https://api.test/api/v1/dashboard/affiliates?status=active',
  ])('revokes claims for current Affiliate/Profile 403 at %s even with local redirect handling', async (url) => {
    mocks.getState.mockReturnValue({
      token: 'current-token',
      isAuthenticated: true,
      revokeIdentity: mocks.revokeIdentity,
    })
    const error = {
      config: { url, headers: { get: () => 'Bearer current-token' }, suppressForbiddenRedirect: true },
      response: { status: 403 },
    }
    await expect(responseErrorHandler(error)).rejects.toBe(error)
    expect(mocks.revokeIdentity).toHaveBeenCalledWith('current-token')
  })
})
