import { useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/store/auth'
import { hasStaffPermission } from '@/modules/auth/utils/staff-authorization'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { useCountryOperationMutation } from '@/modules/countries/country-operation'
import { ContentLanguageFields } from '@/modules/countries/ContentLanguageFields'
import { ContentCountryLabel } from '@/modules/countries/ContentCountryLabel'
import { ContentCopyDialog } from '@/modules/countries/ContentCopyDialog'
import { DashboardPageHeader } from '@/components/shared/dashboard/atoms/DashboardPageHeader'
import { FormWrapper } from '@/components/core/FormWrapper'
import { FormInput } from '@/components/form/FormInput'
import { FormSwitch } from '@/components/form/FormSwitch'
import { Button } from '@/components/ui/button'
import { QueryStateNotice } from '@/components/shared/query-state/components/QueryStateNotice'
import { RouteLoadingFallback } from '@/components/shared/RouteLoadingFallback'
import { announcementInput, announcementService, type AnnouncementInput } from './announcement.service'

export default function AnnouncementPage() {
  const { t } = useTranslation()
  const country = useDashboardCountry()
  const client = useQueryClient()
  const lock = useRef(false)
  const allowed = useAuth((state) => hasStaffPermission(state, 'announcements.manage'))
  const key = ['announcements', 'country', country?.code, 'detail']
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => announcementService.get(country!.code, signal),
    enabled: allowed && !!country,
    retry: false,
  })
  const mutation = useCountryOperationMutation(country?.code, {
    mutationFn: (value: AnnouncementInput) => {
      if (!country || !hasStaffPermission(useAuth.getState(), 'announcements.manage'))
        throw new Error('Announcement access changed')
      return announcementService.update(country.code, value)
    },
    onSuccess: (value) => {
      if (hasStaffPermission(useAuth.getState(), 'announcements.manage')) client.setQueryData(key, value)
    },
  })
  if (!allowed || !country) return <p role="alert">{t('dashboard.content.forbidden')}</p>
  return (
    <main className="space-y-5">
      <DashboardPageHeader title={t('dashboard.content.types.announcements')} />
      <ContentCountryLabel />
      {query.isPending ? (
        <RouteLoadingFallback />
      ) : query.isError ? (
        <QueryStateNotice kind="loading-error" isRetrying={query.isFetching} onRetry={() => void query.refetch()} />
      ) : (
        <>
          {query.data && <ContentCopyDialog type="announcements" id={query.data.id} />}
          <FormWrapper<AnnouncementInput>
            defaultValues={query.data ?? { text: { ar: '', en: '' }, link_url: '', is_active: false }}
            className="space-y-5"
            submissionDisabled={mutation.isPending}
            onSubmit={async (values, methods) => {
              if (lock.current) return
              const parsed = announcementInput.safeParse(values)
              if (!parsed.success) {
                for (const issue of parsed.error.issues)
                  methods.setError(issue.path.join('.') as 'text.ar' | 'link_url', {
                    message: t('validations.required'),
                  })
                return
              }
              lock.current = true
              try {
                const saved = await mutation.mutateAsync(parsed.data)
                methods.reset(saved)
              } catch {
                /* Inline feedback. */
              } finally {
                lock.current = false
              }
            }}
          >
            <ContentLanguageFields
              arabic={
                <FormInput name="text.ar" label={t('dashboard.content.ar')} required disabled={mutation.isPending} />
              }
              english={
                <FormInput name="text.en" label={t('dashboard.content.en')} dir="ltr" disabled={mutation.isPending} />
              }
            />
            <FormInput name="link_url" label={t('dashboard.content.link')} dir="ltr" disabled={mutation.isPending} />
            <FormSwitch name="is_active" label={t('dashboard.content.visible')} disabled={mutation.isPending} />
            {mutation.isError && <p role="alert">{t('dashboard.content.error')}</p>}
            <Button type="submit" disabled={mutation.isPending}>
              {t('dashboard.content.save')}
            </Button>
          </FormWrapper>
        </>
      )}
    </main>
  )
}
