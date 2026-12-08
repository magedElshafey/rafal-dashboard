import { useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { FormWrapper } from '@/components/core/FormWrapper'
import { FormInput } from '@/components/form/FormInput'
import { Button } from '@/components/ui/button'
import { DashboardCard } from '@/components/shared/dashboard/atoms/DashboardCard'
import { QueryStateNotice } from '@/components/shared/query-state/components/QueryStateNotice'
import { RouteLoadingFallback } from '@/components/shared/RouteLoadingFallback'
import { useAuth } from '@/store/auth'
import { canManageCountries } from './country-management-access'
import { useCountryOperationMutation } from './country-operation'
import { countryContactInput, countryContactService, type CountryContact } from './country-contact.service'
import { authorizedCountries } from './country-contract'

export function CountryContactForm({ code }: { code: string }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const lock = useRef(false)
  const session = useAuth((state) => state.sessionVersion)
  const canEdit = (state: ReturnType<typeof useAuth.getState>) =>
    canManageCountries(state) &&
    state.isAuthenticated &&
    !!state.countryProfile &&
    typeof state.countryProfile === 'object' &&
    authorizedCountries(state.countryProfile).some((country) => country.code === code)
  const allowed = useAuth(canEdit)
  const key = ['country-contact', 'country', code, session]
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => countryContactService.get(code, signal),
    enabled: allowed,
    retry: false,
  })
  const mutation = useCountryOperationMutation(code, {
    mutationFn: (values: CountryContact) => {
      if (!canEdit(useAuth.getState())) throw new Error('Country access changed')
      return countryContactService.update(code, values)
    },
    onSuccess: (values) => {
      if (!canEdit(useAuth.getState())) return
      client.setQueryData(key, values)
      void client.invalidateQueries({ queryKey: ['country-management', 'detail', code, 'checklist'] })
    },
  })
  if (!allowed) return null
  return (
    <DashboardCard padding="lg" className="space-y-4">
      <h2 className="font-semibold">{t('dashboard.completion.contact')}</h2>
      {query.isPending ? (
        <RouteLoadingFallback />
      ) : query.isError ? (
        <QueryStateNotice kind="loading-error" isRetrying={query.isFetching} onRetry={() => void query.refetch()} />
      ) : (
        <FormWrapper<CountryContact>
          defaultValues={query.data}
          className="space-y-4"
          submissionDisabled={mutation.isPending}
          onSubmit={async (values, methods) => {
            if (lock.current) return
            const parsed = countryContactInput.safeParse(values)
            if (!parsed.success) {
              for (const issue of parsed.error.issues)
                methods.setError(issue.path[0] as keyof CountryContact, {
                  message: t(`dashboard.completion.${issue.path[0]}Invalid`),
                })
              return
            }
            lock.current = true
            const origin = useAuth.getState().sessionVersion
            try {
              const saved = await mutation.mutateAsync(parsed.data)
              if (origin === useAuth.getState().sessionVersion && canEdit(useAuth.getState())) methods.reset(saved)
            } catch {
              /* Inline error */
            } finally {
              lock.current = false
            }
          }}
        >
          <FormInput
            name="email"
            type="email"
            dir="ltr"
            label={t('dashboard.completion.email')}
            required
            disabled={mutation.isPending}
          />
          <FormInput
            name="phone"
            type="tel"
            dir="ltr"
            label={t('dashboard.completion.phone')}
            required
            disabled={mutation.isPending}
          />
          {mutation.isError && <p role="alert">{t('dashboard.content.error')}</p>}
          {mutation.isSuccess && <p role="status">{t('dashboard.completion.saved')}</p>}
          <Button type="submit" disabled={mutation.isPending}>
            {t('dashboard.content.save')}
          </Button>
        </FormWrapper>
      )}
    </DashboardCard>
  )
}
