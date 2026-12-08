import { useAuth } from '@/store/auth'
import { hasStaffPermission } from '@/modules/auth/utils/staff-authorization'

export const canManageCountries = (state: ReturnType<typeof useAuth.getState>) =>
  hasStaffPermission(state, 'countries.manage')
export const useCanManageCountries = () => useAuth(canManageCountries)
