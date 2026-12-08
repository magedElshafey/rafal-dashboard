import { act, render, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { queryClient } from '@/lib/react-query/query-client'
import { AUTH_STORAGE_KEY, useAuth } from '@/store/auth'
import { AuthProfileSync } from './AuthProfileSync'
import { rememberManagedCountryAccess } from '@/modules/countries/country-preference'
import type { Country } from '@/modules/countries/country-contract'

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
  localStorage.clear()
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: 'synthetic', admin }))
  useAuth.getState().syncFromStorage()
})
afterEach(() => queryClient.clear())

it('blocks a legacy response for a staff identity previously verified as country-managed', async () => {
  rememberManagedCountryAccess(admin.id)
  request.mockResolvedValue(profile)
  mount()
  await waitFor(() => expect(useAuth.getState().countryProfile).toBe('error'))
  expect(useAuth.getState().verifiedRoles).toBeNull()
})

it('ends the session and clears scoped data when all assignments are revoked', async () => {
  request.mockResolvedValue({
    ...profile,
    country_access: { mode: 'specific', country_codes: [] },
    assigned_countries: [],
    default_country_code: null,
  })
  queryClient.setQueryData(['orders', 'country', 'SA', 'detail', 1], 'private')
  mount()
  await waitFor(() => expect(useAuth.getState().isAuthenticated).toBe(false))
  expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
  expect(queryClient.getQueryData(['orders', 'country', 'SA', 'detail', 1])).toBeUndefined()
})

it('evicts only revoked country data and discards a response still pending at profile refresh', async () => {
  const sa: Country = {
    code: 'SA',
    name: { ar: 'السعودية', en: 'Saudi Arabia' },
    currency: 'SAR',
    currency_decimals: 2,
    dial_code: '+966',
    status: 'live',
    is_main: true,
    vat_rate: null,
    languages: ['ar', 'en'],
  }
  const ae: Country = { ...sa, code: 'AE', currency: 'AED' }
  const claims = {
    ...profile,
    country_access: { mode: 'all' },
    assigned_countries: [sa, ae],
    default_country_code: 'SA',
  }
  request.mockResolvedValue(claims)
  mount()
  await waitFor(() => expect(useAuth.getState().countryProfile).toMatchObject({ assigned_countries: [sa, ae] }))
  const saKey = ['orders', 'country', 'SA', 'detail', 1]
  const aeKey = ['orders', 'country', 'AE', 'detail', 1]
  queryClient.setQueryData(saKey, 'Saudi order')
  queryClient.setQueryData(aeKey, 'UAE order')
  queryClient.setQueryData(['roles', 'list'], 'Shared')
  let finish!: (value: string) => void
  const pending = queryClient
    .fetchQuery({
      queryKey: aeKey,
      staleTime: 0,
      queryFn: () =>
        new Promise<string>((resolve) => {
          finish = resolve
        }),
    })
    .catch(() => null)

  request.mockResolvedValue({ ...claims, assigned_countries: [sa] })
  await act(() => queryClient.refetchQueries({ queryKey: ['staff-profile'] }))
  finish('Late UAE response')
  await pending
  expect(queryClient.getQueryData(aeKey)).toBeUndefined()
  expect(queryClient.getQueryData(saKey)).toBe('Saudi order')
  expect(queryClient.getQueryData(['roles', 'list'])).toBe('Shared')
  expect(useAuth.getState().isAuthenticated).toBe(true)
})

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
