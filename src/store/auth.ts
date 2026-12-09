import { create } from 'zustand'
import { clearQueryClientAtAuthBoundary, queryClient } from '@/lib/react-query/query-client'

import { loginRequest } from '@/modules/auth/service/login.service'
import type { AuthAdmin, AuthSession, LoginPayload } from '@/modules/auth/types/auth.types'
import { normalizeClaims, sameClaims } from '@/modules/auth/utils/staff-authorization'
import type { CountryProfile } from '@/modules/countries/country-contract'
import { clearCountryTabPreference } from '@/modules/countries/country-preference'
import { returnAccessSchema } from '@/modules/return-requests/schemas/partial-return.schema'
import type { ReturnAccess } from '@/modules/return-requests/types/partial-return.types'

interface Actions {
  setVerifiedReturnAccess: (expectedToken: string, access: unknown, expectedRevision?: number) => void
  setVerifiedIdentity: (
    expectedToken: string,
    roles: unknown,
    permissions: unknown,
    adminRoles?: unknown,
    expectedRevision?: number
  ) => void
  revokeIdentity: (expectedToken: string) => void
  setVerifiedPermissions: (expectedToken: string, permissions: readonly string[] | null) => void
  login: (data: LoginPayload) => Promise<AuthSession>
  logout: () => void
  syncFromStorage: () => void
}

interface State {
  returnAccess: ReturnAccess | null
  returnAuthorizationGeneration: number
  countryProfile: CountryProfile | 'legacy' | 'error' | 'managed-error' | null
  verifiedRoles: readonly string[] | null
  sessionVersion: number
  identityRevision: number
  effectivePermissions: readonly string[] | null
  token: string | null
  admin: AuthAdmin | null
  isAuthenticated: boolean
}

export const AUTH_STORAGE_KEY = 'rafal_auth_session'
const LEGACY_AUTH_STORAGE_KEY = 'auth_session'

const emptyAuthState: State = {
  returnAccess: null,
  returnAuthorizationGeneration: 0,
  countryProfile: null,
  verifiedRoles: null,
  sessionVersion: 0,
  identityRevision: 0,
  effectivePermissions: null,
  token: null,
  admin: null,
  isAuthenticated: false,
}

function clearStoredAuth(): void {
  localStorage.removeItem(AUTH_STORAGE_KEY)
  localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY)
}

function isStoredSession(value: unknown): value is AuthSession {
  if (typeof value !== 'object' || value === null) return false

  const session = value as Partial<AuthSession>
  const hasValidToken = typeof session.token === 'string' && session.token.trim().length > 0
  const admin = session.admin as Partial<AuthAdmin> | undefined
  const hasValidAdmin =
    typeof admin?.id === 'number' &&
    typeof admin.name === 'string' &&
    typeof admin.email === 'string' &&
    Array.isArray(admin.roles) &&
    admin.roles.every((role) => typeof role === 'string')

  return hasValidToken && hasValidAdmin
}

function readStoredAuth(): AuthSession | null {
  const rawValue = localStorage.getItem(AUTH_STORAGE_KEY)
  if (!rawValue) return null

  try {
    const parsedValue: unknown = JSON.parse(rawValue)
    if (!isStoredSession(parsedValue)) {
      clearStoredAuth()
      return null
    }
    return parsedValue
  } catch {
    clearStoredAuth()
    return null
  }
}

function toAuthState(session: AuthSession | null): State {
  if (!session) return emptyAuthState
  return { ...emptyAuthState, token: session.token, admin: session.admin, isAuthenticated: true }
}

function persistAuthSession(session: AuthSession): void {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session))
}

function getInitialAuthState(): State {
  localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY)
  return toAuthState(readStoredAuth())
}

function invalidateChangedGrants(previous: State['effectivePermissions'], next: State['effectivePermissions']) {
  if (
    previous === next ||
    (previous !== null &&
      next !== null &&
      previous.length === next.length &&
      previous.every((grant) => next.includes(grant)))
  )
    return false
  clearIdentityDependentQueries()
  return true
}

function clearReturnOrderQueries() {
  // These writers use the return authorization generation; do not advance the
  // global epoch for each domain or disturb unrelated mutation lifecycles.
  const filter = {
    predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
      queryKey[0] === 'return-requests' || queryKey[0] === 'orders',
  }
  void queryClient.cancelQueries(filter, { silent: true })
  queryClient
    .getQueryCache()
    .findAll(filter)
    .forEach((query) => query.reset())
  queryClient.removeQueries(filter)
}
function clearIdentityDependentQueries() {
  clearQueryClientAtAuthBoundary(['affiliates'])
  clearReturnOrderQueries()
}

export const useAuth = create<State & Actions>((set, get) => ({
  ...getInitialAuthState(),
  setVerifiedReturnAccess(expectedToken, access, expectedRevision) {
    const state = get()
    if (
      !state.isAuthenticated ||
      state.token !== expectedToken ||
      (expectedRevision !== undefined && state.identityRevision !== expectedRevision)
    )
      return
    const parsed = returnAccessSchema.safeParse(access)
    const returnAccess = parsed.success
      ? { ...parsed.data, warehouse_ids: [...new Set(parsed.data.warehouse_ids)].sort((a, b) => a - b) }
      : null
    if (JSON.stringify(state.returnAccess) === JSON.stringify(returnAccess)) return
    set({ returnAccess, returnAuthorizationGeneration: state.returnAuthorizationGeneration + 1 })
    clearReturnOrderQueries()
  },
  setVerifiedIdentity(expectedToken, roles, permissions, adminRoles, expectedRevision) {
    const state = get()
    if (
      !state.isAuthenticated ||
      state.token !== expectedToken ||
      (expectedRevision !== undefined && state.identityRevision !== expectedRevision)
    )
      return
    let verifiedRoles = normalizeClaims(roles)
    if (adminRoles !== undefined && !sameClaims(verifiedRoles, normalizeClaims(adminRoles))) verifiedRoles = null
    const effectivePermissions = normalizeClaims(permissions)
    if (sameClaims(state.verifiedRoles, verifiedRoles) && sameClaims(state.effectivePermissions, effectivePermissions))
      return
    set({ verifiedRoles, effectivePermissions, returnAuthorizationGeneration: state.returnAuthorizationGeneration + 1 })
    clearIdentityDependentQueries()
  },
  revokeIdentity(expectedToken) {
    if (get().token !== expectedToken) return
    set({
      verifiedRoles: null,
      effectivePermissions: null,
      returnAccess: null,
      returnAuthorizationGeneration: get().returnAuthorizationGeneration + 1,
      identityRevision: get().identityRevision + 1,
    })
    clearIdentityDependentQueries()
  },
  // Integration seam only: call after parsing the authoritative current-staff source.
  // Never hydrate from roles, a catalog, or persisted browser values.
  setVerifiedPermissions(expectedToken, permissions) {
    if (!get().isAuthenticated || get().token !== expectedToken) return
    const valid =
      Array.isArray(permissions) &&
      permissions.every((value) => typeof value === 'string' && value.trim() === value && value.length > 0)
    const effectivePermissions = valid ? [...new Set(permissions)] : null
    if (!invalidateChangedGrants(get().effectivePermissions, effectivePermissions)) return
    set({ effectivePermissions, returnAuthorizationGeneration: get().returnAuthorizationGeneration + 1 })
  },

  async login(data) {
    if (get().isAuthenticated || readStoredAuth()) {
      throw new Error('You are already logged in. Please log out before signing in with another account.')
    }

    const version = get().sessionVersion
    const responseData = await loginRequest(data)
    if (get().sessionVersion !== version || get().isAuthenticated) throw new Error('Session changed during login')
    if (!responseData || typeof responseData.token !== 'string' || !responseData.token.trim()) {
      throw new Error('Invalid login response')
    }

    const session: AuthSession = {
      token: responseData.token,
      admin: {
        id: responseData.admin.id,
        name: responseData.admin.name,
        email: responseData.admin.email,
        roles: responseData.admin.roles,
      },
    }
    clearCountryTabPreference(session.admin.id)
    persistAuthSession(session)
    clearReturnOrderQueries()
    set({
      ...session,
      countryProfile: null,
      returnAccess: null,
      returnAuthorizationGeneration: get().returnAuthorizationGeneration + 1,
      isAuthenticated: true,
      effectivePermissions: null,
      verifiedRoles: null,
      sessionVersion: version + 1,
      identityRevision: get().identityRevision + 1,
    })
    get().setVerifiedIdentity(session.token, responseData.roles, responseData.permissions, responseData.admin.roles)
    return session
  },

  logout() {
    clearStoredAuth()
    set({ ...emptyAuthState, sessionVersion: get().sessionVersion + 1, identityRevision: get().identityRevision + 1 })
    clearIdentityDependentQueries()
  },

  syncFromStorage() {
    const hadClaims = get().verifiedRoles !== null || get().effectivePermissions !== null
    set({
      ...toAuthState(readStoredAuth()),
      sessionVersion: get().sessionVersion + 1,
      identityRevision: get().identityRevision + 1,
    })
    if (hadClaims) clearQueryClientAtAuthBoundary(['affiliates'])
    clearReturnOrderQueries()
  },
}))
