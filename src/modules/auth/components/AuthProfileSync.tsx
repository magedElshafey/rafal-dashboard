import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/store/auth'
import { profileRequest } from '../service/profile.service'

// One root observer owns restoration and focus/reconnect refresh. No credentials in query keys or data.
export function AuthProfileSync() {
  const token = useAuth((s) => s.token)
  const version = useAuth((s) => s.sessionVersion)
  const authenticated = useAuth((s) => s.isAuthenticated)
  useQuery({
    queryKey: ['staff-profile', version],
    enabled: authenticated && Boolean(token),
    initialData: () => (useAuth.getState().verifiedRoles !== null ? true : undefined),
    staleTime: 60_000,
    gcTime: 0,
    retry: false,
    refetchOnMount: true,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    queryFn: async ({ signal }) => {
      const snapshot = useAuth.getState()
      if (!token || snapshot.token !== token || snapshot.sessionVersion !== version) return false
      try {
        const profile = await profileRequest(signal)
        if (signal.aborted || useAuth.getState().sessionVersion !== version) return false
        if (profile.admin.id !== snapshot.admin?.id) throw new Error('Unexpected staff identity')
        useAuth
          .getState()
          .setVerifiedIdentity(
            token,
            profile.roles,
            profile.permissions,
            profile.admin.roles,
            snapshot.identityRevision
          )
        return true
      } catch (error) {
        if (
          !signal.aborted &&
          useAuth.getState().sessionVersion === version &&
          useAuth.getState().identityRevision === snapshot.identityRevision
        )
          useAuth.getState().revokeIdentity(token)
        throw error
      }
    },
  })
  return null
}
