import { useQuery } from '@tanstack/react-query'
import { getI18n } from 'react-i18next'
import { toast } from 'sonner'
import { clearQueryClientAtAuthBoundary, queryClient } from '@/lib/react-query/query-client'
import { authorizedCountries, countryProfileSchema } from '@/modules/countries/country-contract'
import { previouslyManagedCountryAccess, rememberManagedCountryAccess } from '@/modules/countries/country-preference'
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
    initialData: () => (useAuth.getState().countryProfile !== null ? true : undefined),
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
        const current = useAuth.getState()
        if (
          signal.aborted ||
          current.sessionVersion !== version ||
          current.identityRevision !== snapshot.identityRevision
        )
          return false
        if (profile.admin.id !== snapshot.admin?.id) throw new Error('Unexpected staff identity')
        const scope = profile.country_access === undefined ? 'legacy' : countryProfileSchema.parse(profile)
        if (
          scope === 'legacy' &&
          (current.countryProfile === 'managed-error' ||
            (current.countryProfile && typeof current.countryProfile === 'object') ||
            previouslyManagedCountryAccess(profile.admin.id))
        )
          throw new Error('Missing staff country claims')
        if (scope !== 'legacy') {
          rememberManagedCountryAccess(profile.admin.id)
          const codes = new Set(authorizedCountries(scope).map(({ code }) => code))
          if (!codes.size) {
            current.logout()
            clearQueryClientAtAuthBoundary()
            toast.error(getI18n().t('dashboard.country.noAccess'))
            return false
          }
          const revoked = {
            predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
              queryKey[1] === 'country' && typeof queryKey[2] === 'string' && !codes.has(queryKey[2]),
          }
          void queryClient.cancelQueries(revoked)
          queryClient.removeQueries(revoked)
        }
        useAuth.setState({ countryProfile: scope })
        useAuth.getState().setVerifiedReturnAccess(token, profile.return_access, snapshot.identityRevision)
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
        ) {
          const lastProfile = useAuth.getState().countryProfile
          const managed = lastProfile === 'managed-error' || (lastProfile !== null && typeof lastProfile === 'object')
          useAuth.setState({ countryProfile: managed ? 'managed-error' : 'error' })
          useAuth.getState().revokeIdentity(token)
        }
        throw error
      }
    },
  })
  return null
}
