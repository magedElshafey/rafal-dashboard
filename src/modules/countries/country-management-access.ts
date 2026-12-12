import { useAuth } from '@/store/auth'
import { canAccessStaffAction } from '@/modules/auth/utils/staff-authorization'

export const canManageCountries = (state: ReturnType<typeof useAuth.getState>) =>
  canAccessStaffAction(state, 'countries.view')
export const useCanManageCountries = () => useAuth(canManageCountries)
