import type { BaseSyntheticEvent } from 'react'
import { useMemo } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { useQuery } from '@tanstack/react-query'
import type { UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { FormWrapper } from '@/components/core/FormWrapper'
import { FormInput } from '@/components/form/FormInput'
import { FormMultiSelect } from '@/components/form/FormMultiSelect'
import { FormPasswordInput } from '@/components/form/FormPasswordInput'
import { FormSwitch } from '@/components/form/FormSwitch'
import { listAssignableCountries } from '@/modules/countries/countries.service'
import { useRoles } from '@/modules/roles/hooks/useRoles'
import type { Role } from '@/modules/roles/types/role.types'
import { createAdminSchema } from '@/modules/admins/schemas/admin.schema'
import type { Admin, AdminFormValues } from '@/modules/admins/types/admin.types'
import { applyApiValidationErrors } from '@/utils/apply-api-validation-errors'

export type AdminSubmitIntent = 'create' | 'create-another' | 'edit'

type AdminFormProps = {
  assignmentsEnabled: boolean
  formId: string
  mode: 'create' | 'edit'
  admin?: Admin
  isSubmitting: boolean
  onDirtyChange: (isDirty: boolean) => void
  onSubmit: (
    values: AdminFormValues,
    intent: AdminSubmitIntent,
    methods: UseFormReturn<AdminFormValues>
  ) => Promise<void>
}

export const EMPTY_ADMIN_FORM_VALUES: AdminFormValues = {
  allCountries: false,
  countryCodes: [],
  name: '',
  email: '',
  password: '',
  passwordConfirmation: '',
  roles: [],
}

function AssignmentFields({ disabled }: { disabled: boolean }) {
  const { t } = useTranslation()
  const { control } = useFormContext<AdminFormValues>()
  const all = useWatch({ control, name: 'allCountries' })
  const selected = useWatch({ control, name: 'countryCodes' })
  const countries = useQuery({
    queryKey: ['countries', 'assignable'],
    queryFn: ({ signal }) => listAssignableCountries(signal),
    enabled: !all,
    retry: false,
  })
  const options = (countries.data ?? []).map(({ code, name }) => ({ code, label: name.ar }))
  for (const code of selected) {
    if (!options.some((option) => option.code === code)) options.push({ code, label: code })
  }
  return (
    <>
      <FormSwitch name="allCountries" label={t('admins.countries.all')} disabled={disabled} />
      {!all && (
        <FormMultiSelect
          name="countryCodes"
          label={t('admins.countries.label')}
          data={options}
          valueKey="code"
          labelKey="label"
          showSelectAll={false}
          disabled={disabled}
          isLoading={countries.isLoading}
          isError={countries.isError}
          isRetrying={countries.isFetching}
          onRetry={countries.refetch}
          errorMessage={t('admins.countries.loadError')}
          retryLabel={t('admins.form.rolesRetry')}
        />
      )}
    </>
  )
}

export function AdminForm({
  assignmentsEnabled,
  formId,
  mode,
  admin,
  isSubmitting,
  onDirtyChange,
  onSubmit,
}: AdminFormProps) {
  const { t } = useTranslation()
  const rolesQuery = useRoles()
  const roles = useMemo(() => rolesQuery.data?.pages.flatMap((page) => page.items) ?? [], [rolesQuery.data])
  const schema = useMemo(
    () =>
      createAdminSchema(
        mode,
        {
          nameRequired: t('admins.validation.nameRequired'),
          emailRequired: t('admins.validation.emailRequired'),
          emailInvalid: t('admins.validation.emailInvalid'),
          passwordRequired: t('admins.validation.passwordRequired'),
          passwordConfirmationRequired: t('admins.validation.passwordConfirmationRequired'),
          passwordMismatch: t('admins.validation.passwordMismatch'),
          rolesRequired: t('admins.validation.rolesRequired'),
          countriesRequired: t('admins.countries.required'),
        },
        assignmentsEnabled
      ),
    [mode, t, assignmentsEnabled]
  )
  const resetValues = useMemo<AdminFormValues>(
    () =>
      admin
        ? {
            ...EMPTY_ADMIN_FORM_VALUES,
            name: admin.name,
            email: admin.email,
            roles: admin.roles,
            allCountries: admin.country_access?.mode === 'all',
            countryCodes: admin.country_access?.mode === 'specific' ? admin.country_access.country_codes : [],
          }
        : EMPTY_ADMIN_FORM_VALUES,
    [admin]
  )

  const handleSubmit = async (
    values: AdminFormValues,
    methods: UseFormReturn<AdminFormValues>,
    event?: BaseSyntheticEvent
  ) => {
    const submitter = (event?.nativeEvent as SubmitEvent | undefined)?.submitter as HTMLButtonElement | null
    const intent = (submitter?.dataset.submitIntent ?? mode) as AdminSubmitIntent
    const normalized: AdminFormValues = {
      ...values,
      name: values.name.trim(),
      email: values.email.trim(),
      roles: [...new Set(values.roles)],
      countryCodes: [...new Set(values.countryCodes)],
    }

    try {
      await onSubmit(normalized, intent, methods)
    } catch (error) {
      applyApiValidationErrors(error, methods.setError, {
        password_confirmation: 'passwordConfirmation',
        'country_access.mode': 'allCountries',
        'country_access.country_codes': 'countryCodes',
        'country_access.country_codes.*': 'countryCodes',
      })
    }
  }

  return (
    <FormWrapper<AdminFormValues>
      schema={schema}
      defaultValues={EMPTY_ADMIN_FORM_VALUES}
      resetValues={resetValues}
      resetValuesKey={admin?.id ?? 'create'}
      formId={formId}
      className="space-y-7"
      submissionDisabled={isSubmitting}
      onFormStateChange={({ isDirty }) => onDirtyChange(isDirty)}
      onSubmit={handleSubmit}
    >
      <FormInput
        name="name"
        label={t('admins.name')}
        placeholder={t('admins.form.namePlaceholder')}
        autoComplete="name"
        required
        autoFocus
      />
      <FormInput
        name="email"
        label={t('admins.email')}
        placeholder={t('admins.form.emailPlaceholder')}
        type="email"
        autoComplete="email"
        inputMode="email"
        dir="ltr"
        className="normal-case"
        required
      />

      {mode === 'create' ? (
        <>
          <FormPasswordInput name="password" label={t('admins.password')} autoComplete="new-password" required />
          <FormPasswordInput
            name="passwordConfirmation"
            label={t('admins.passwordConfirmation')}
            autoComplete="new-password"
            required
          />
        </>
      ) : null}

      <FormMultiSelect<Role, AdminFormValues>
        name="roles"
        label={t('admins.roles')}
        data={roles}
        valueKey="name"
        labelKey="name"
        placeholder={t('admins.form.rolesPlaceholder')}
        searchable={false}
        showSelectAll={false}
        maxCount={2}
        disabled={isSubmitting}
        isLoading={rolesQuery.isLoading}
        isFetchingNextPage={rolesQuery.isFetchingNextPage}
        isError={rolesQuery.isError}
        isRetrying={rolesQuery.isFetching}
        hasNextPage={rolesQuery.hasNextPage}
        onLoadMore={rolesQuery.fetchNextPage}
        onRetry={rolesQuery.refetch}
        emptyMessage={t('admins.form.rolesEmpty')}
        loadingMessage={t('admins.form.rolesLoading')}
        loadMoreMessage={t('admins.form.rolesLoadMore')}
        errorMessage={t('admins.form.rolesError')}
        retryLabel={t('admins.form.rolesRetry')}
        clearLabel={t('admins.form.rolesClear')}
      />
      {assignmentsEnabled && <AssignmentFields disabled={isSubmitting} />}
    </FormWrapper>
  )
}
