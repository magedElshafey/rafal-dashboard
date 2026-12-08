export interface StaffClaims {
  verifiedRoles: readonly string[] | null
  effectivePermissions: readonly string[] | null
}

export function hasStaffPermission(state: StaffClaims & { isAuthenticated: boolean }, permission: string) {
  return state.isAuthenticated && state.effectivePermissions?.includes(permission) === true
}

export function normalizeClaims(values: unknown): readonly string[] | null {
  return Array.isArray(values) && values.every((v) => typeof v === 'string' && v.length > 0 && v.trim() === v)
    ? [...new Set<string>(values)]
    : null
}

export function sameClaims(a: readonly string[] | null, b: readonly string[] | null) {
  return a === b || (a !== null && b !== null && a.length === b.length && a.every((v) => b.includes(v)))
}

// Only authenticated server responses may populate verifiedRoles; stored admin roles are display data.
export function canAccessStaffAction(state: StaffClaims & { isAuthenticated: boolean }, permission: string) {
  if (!state.isAuthenticated || !state.verifiedRoles?.length) return false
  return state.verifiedRoles.includes('Super Admin') || hasStaffPermission(state, permission)
}
