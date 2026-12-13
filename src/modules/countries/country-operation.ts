import { useMutation, type UseMutationOptions } from '@tanstack/react-query'
import { useRef } from 'react'
import { useAuth } from '@/store/auth'
import { authorizedCountries } from './country-contract'

export function scopedKey<T extends readonly [string, ...unknown[]]>(key: T, code?: string) {
  return code ? [key[0], 'country', code, ...key.slice(1)] : key
}

export const countryRequest = (countryCode?: string) =>
  countryCode ? { countryCode, suppressForbiddenRedirect: true } : {}

export function useCountryOperationMutation<TData, TError, TVariables, TContext>(
  code: string | undefined,
  options: UseMutationOptions<TData, TError, TVariables, TContext>
) {
  const session = useRef(useAuth((state) => state.sessionVersion)).current
  const canReconcile = () => {
    const state = useAuth.getState()
    return (
      state.sessionVersion === session &&
      (!code ||
        (state.isAuthenticated &&
          (state.countryProfile === 'legacy' ||
            (state.countryProfile !== null &&
              typeof state.countryProfile === 'object' &&
              authorizedCountries(state.countryProfile).some((country) => country.code === code)))))
    )
  }
  return useMutation({
    ...options,
    mutationKey: options.mutationKey ?? ['country-operation', code, session],
    mutationFn: (...args) => {
      if (!canReconcile() || !options.mutationFn) return Promise.reject(new Error('Country access changed'))
      return options.mutationFn(...args)
    },
    onSuccess: (...args) => (canReconcile() ? options.onSuccess?.(...args) : undefined),
    onError: (...args) => (canReconcile() ? options.onError?.(...args) : undefined),
  })
}
