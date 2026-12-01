import { act, render, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { queryClient } from '@/lib/react-query/query-client'
import { AUTH_STORAGE_KEY, useAuth } from '@/store/auth'
import { AuthProfileSync } from './AuthProfileSync'

const request = vi.hoisted(() => vi.fn())
vi.mock('../service/profile.service', () => ({ profileRequest: request }))
const admin = { id: 1, name: 'Staff', email: 'staff@example.test', roles: ['Super Admin'] }
const profile = { admin, roles: ['Super Admin'], permissions: [] }
function mount() {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProfileSync />
    </QueryClientProvider>
  )
}
beforeEach(() => {
  queryClient.clear()
  request.mockReset()
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: 'synthetic', admin }))
  useAuth.getState().syncFromStorage()
})
afterEach(() => queryClient.clear())

it('restores authoritative claims once, ignoring persisted roles until Profile resolves', async () => {
  request.mockResolvedValue(profile)
  expect(useAuth.getState().verifiedRoles).toBeNull()
  mount()
  await waitFor(() => expect(useAuth.getState().verifiedRoles).toEqual(['Super Admin']))
  expect(request).toHaveBeenCalledTimes(1)
  expect(useAuth.getState().effectivePermissions).toEqual([])
})

it('reconciles a role downgrade and evicts protected data even with unchanged permissions', async () => {
  useAuth.getState().setVerifiedIdentity('synthetic', ['Super Admin'], [])
  request.mockResolvedValue({ ...profile, roles: ['Staff'], admin: { ...admin, roles: ['Staff'] } })
  mount()
  queryClient.setQueryData(['affiliates', 'list'], ['private'])
  await act(async () => {
    await queryClient.refetchQueries({ queryKey: ['staff-profile'] })
  })
  expect(useAuth.getState().verifiedRoles).toEqual(['Staff'])
  expect(queryClient.getQueryData(['affiliates', 'list'])).toBeUndefined()
})

it.each(['logout', 'switch', 'forbidden'] as const)('rejects a late Profile after %s', async (boundary) => {
  let finish!: (value: typeof profile) => void
  request.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const view = mount()
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1))
  act(() => {
    if (boundary === 'logout') useAuth.getState().logout()
    else if (boundary === 'forbidden') useAuth.getState().revokeIdentity('synthetic')
    else {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: 'replacement', admin }))
      useAuth.getState().syncFromStorage()
    }
  })
  if (boundary !== 'forbidden') view.unmount()
  await act(async () => {
    finish(profile)
    await Promise.resolve()
  })
  expect(useAuth.getState().verifiedRoles).toBeNull()
})

it('fails closed on refresh failure and never trusts a mismatched staff identity', async () => {
  useAuth.getState().setVerifiedIdentity('synthetic', ['Super Admin'], [])
  request.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ ...profile, admin: { ...admin, id: 2 } })
  mount()
  await act(async () => {
    await queryClient.refetchQueries({ queryKey: ['staff-profile'] })
  })
  expect(useAuth.getState().verifiedRoles).toBeNull()
  await act(async () => {
    await queryClient.refetchQueries({ queryKey: ['staff-profile'] })
  })
  expect(useAuth.getState().verifiedRoles).toBeNull()
})
