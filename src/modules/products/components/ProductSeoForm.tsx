import { useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/store/auth'
import { hasStaffPermission } from '@/modules/auth/utils/staff-authorization'
import { useCountryOperationMutation } from '@/modules/countries/country-operation'
import { ContentLanguageFields } from '@/modules/countries/ContentLanguageFields'
import { FormWrapper } from '@/components/core/FormWrapper'
import { FormInput } from '@/components/form/FormInput'
import { FormTextArea } from '@/components/form/FormTextArea'
import { DashboardCard } from '@/components/shared/dashboard/atoms/DashboardCard'
import { QueryStateNotice } from '@/components/shared/query-state/components/QueryStateNotice'
import { RouteLoadingFallback } from '@/components/shared/RouteLoadingFallback'
import { Button } from '@/components/ui/button'
import { productSeoService, type ProductSeo } from '../api/product-seo.service'

const canEdit = (state: ReturnType<typeof useAuth.getState>) =>
  hasStaffPermission(state, 'translations.manage') && hasStaffPermission(state, 'products.update')
export function ProductSeoForm({ id }: { id: number }) {
  const { t } = useTranslation()
  const allowed = useAuth(canEdit)
  const session = useAuth((state) => state.sessionVersion)
  const client = useQueryClient()
  const lock = useRef(false)
  const key = ['products', 'seo', id, session]
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => productSeoService.get(id, signal),
    enabled: allowed,
    retry: false,
  })
  const mutation = useCountryOperationMutation(undefined, {
    mutationFn: (values: ProductSeo) => {
      if (!canEdit(useAuth.getState())) throw new Error('SEO access changed')
      return productSeoService.update(id, values)
    },
    onSuccess: (values) => {
      if (canEdit(useAuth.getState())) {
        client.setQueryData(key, values)
        void client.invalidateQueries({ queryKey: ['translations'] })
      }
    },
  })
  if (!allowed) return null
  return (
    <DashboardCard padding="lg" className="mt-5 space-y-4">
      <h2 className="font-semibold">{t('dashboard.completion.seo')}</h2>
      {query.isPending ? (
        <RouteLoadingFallback />
      ) : query.isError ? (
        <QueryStateNotice kind="loading-error" isRetrying={query.isFetching} onRetry={() => void query.refetch()} />
      ) : (
        <FormWrapper<ProductSeo>
          defaultValues={query.data}
          submissionDisabled={mutation.isPending}
          className="space-y-4"
          onSubmit={async (values, methods) => {
            if (lock.current) return
            for (const field of ['meta_title', 'meta_description'] as const) {
              if (!values[field].ar.trim() && values[field].en.trim()) {
                methods.setError(`${field}.ar`, { message: t('validations.required') })
                return
              }
            }
            lock.current = true
            const origin = useAuth.getState().sessionVersion
            try {
              const saved = await mutation.mutateAsync(values)
              if (origin === useAuth.getState().sessionVersion && canEdit(useAuth.getState())) methods.reset(saved)
            } catch {
              /* Inline error */
            } finally {
              lock.current = false
            }
          }}
        >
          <ContentLanguageFields
            shared
            arabic={
              <>
                <FormInput
                  name="meta_title.ar"
                  label={t('dashboard.completion.metaTitle')}
                  disabled={mutation.isPending}
                />
                <FormTextArea
                  name="meta_description.ar"
                  label={t('dashboard.completion.metaDescription')}
                  disabled={mutation.isPending}
                />
              </>
            }
            english={
              <>
                <FormInput
                  name="meta_title.en"
                  label={t('dashboard.completion.metaTitle')}
                  dir="ltr"
                  disabled={mutation.isPending}
                />
                <FormTextArea
                  name="meta_description.en"
                  label={t('dashboard.completion.metaDescription')}
                  dir="ltr"
                  disabled={mutation.isPending}
                />
              </>
            }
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
