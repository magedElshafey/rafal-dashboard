import { useEffect, useRef } from 'react'
import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { FormSelect } from '@/components/form'
import { QueryStateNotice } from '@/components/shared/query-state/components/QueryStateNotice'
import { useDashboardCountryRecords } from './useDashboardCountryRecord'
import { useDashboardCountry } from './dashboard-country'

export function CountryOwnershipField({
  required = false,
  disabled = false,
  defaultToSelected = false,
  onChange,
}: {
  required?: boolean
  disabled?: boolean
  defaultToSelected?: boolean
  onChange?: (value: number | null) => void
}) {
  const { t, i18n } = useTranslation()
  const selectedCode = useDashboardCountry()?.code
  const countries = useDashboardCountryRecords()
  const { getValues, setValue } = useFormContext<{ countryId: number | null }>()
  const initialized = useRef(false)
  useEffect(() => {
    if (!defaultToSelected || initialized.current || !selectedCode || !countries.data) return
    initialized.current = true
    const selected = countries.data.find((country) => country.code === selectedCode)
    if (selected && getValues('countryId') === null) {
      setValue('countryId', selected.id, { shouldValidate: true })
    }
  }, [countries.data, defaultToSelected, getValues, selectedCode, setValue])
  const locale = i18n.language.startsWith('ar') ? 'ar' : 'en'
  return (
    <>
      <FormSelect
        name="countryId"
        label={t('dashboard.content.country')}
        data={[
          ...(!required ? [{ id: 'shared', label: t('dashboard.content.shared') }] : []),
          ...(countries.data ?? []).map((country) => ({
            id: String(country.id),
            label: `${country.name[locale]} · ${country.code}`,
          })),
        ]}
        valueKey="id"
        labelKey="label"
        serializeValue={(value) => (value === null || value === undefined ? 'shared' : String(value))}
        deserializeValue={(value) => (value === 'shared' ? null : Number(value))}
        isLoading={countries.isPending}
        disabled={disabled || countries.isPending || countries.isError}
        required={required}
        onChange={(value) => onChange?.(value === 'shared' ? null : Number(value))}
      />
      {countries.isError && (
        <QueryStateNotice
          kind="loading-error"
          isRetrying={countries.isFetching}
          onRetry={() => void countries.refetch()}
        />
      )}
    </>
  )
}
