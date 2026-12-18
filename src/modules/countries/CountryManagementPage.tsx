import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { isAxiosError } from 'axios'
import { CircleFlag } from 'react-circle-flags'
import { FormWrapper } from '@/components/core/FormWrapper'
import { FormInput } from '@/components/form/FormInput'
import { FormCheckbox } from '@/components/form/FormCheckbox'
import { FormSelect } from '@/components/form/FormSelect'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { TableCell, TableRow } from '@/components/ui/table'
import { DashboardCard } from '@/components/shared/dashboard/atoms/DashboardCard'
import { DashboardPageHeader } from '@/components/shared/dashboard/atoms/DashboardPageHeader'
import { ResponsiveDataTable, ResponsiveDataTableRow } from '@/components/shared/data-display/ResponsiveDataLayout'
import { QueryStateNotice } from '@/components/shared/query-state/components/QueryStateNotice'
import { RouteLoadingFallback } from '@/components/shared/RouteLoadingFallback'
import { canAccessStaffAction } from '@/modules/auth/utils/staff-authorization'
import { useAuth } from '@/store/auth'
import { Routes } from '@/routes/routes'
import { getApiErrorMessage } from '@/utils/error/api-error.helpers'
import { laravelCountriesService as service, type CountryWrite, type LaravelCountry } from './laravel-countries.service'
import { dashboardCountryRecordsKey, useDashboardCountryRecords } from './useDashboardCountryRecord'

type FormValues = Omit<CountryWrite, 'vat_rate' | 'sort_order'> & { vat_rate: string; sort_order: string }
const currencies = ['SAR', 'AED', 'KWD', 'BHD', 'OMR', 'QAR', 'JOD', 'EGP']
const initial: FormValues = {
  code: '',
  name: { ar: '', en: '' },
  currency_code: 'SAR',
  dial_code: '',
  timezone: '',
  default_locale: 'ar',
  vat_rate: '0',
  free_shipping_enabled: false,
  cod_enabled: false,
  cod_fee: '0',
  cod_max_order_amount: null,
  free_shipping_threshold: null,
  gift_wrap_enabled: false,
  gift_wrap_fee: null,
  affiliate_min_payout: '0.00',
  is_active: false,
  is_default: false,
  sort_order: '0',
}
const valuesFrom = (country: LaravelCountry): FormValues => ({
  ...country,
  vat_rate: String(country.vat_rate),
  sort_order: String(country.sort_order),
})
const toWrite = (values: FormValues): CountryWrite => ({
  ...values,
  code: values.code.toUpperCase().trim(),
  name: { ar: values.name.ar.trim(), en: values.name.en.trim() },
  dial_code: values.dial_code.trim(),
  timezone: values.timezone.trim(),
  vat_rate: values.vat_rate.trim() === '' ? Number.NaN : Number(values.vat_rate),
  sort_order: values.sort_order.trim() === '' ? Number.NaN : Number(values.sort_order),
  free_shipping_threshold: values.free_shipping_threshold || null,
  ...(values.cod_max_order_amount !== undefined
    ? { cod_max_order_amount: values.cod_max_order_amount === '' ? null : values.cod_max_order_amount }
    : {}),
  gift_wrap_fee: values.gift_wrap_fee || null,
})

function ErrorText({ error }: { error: unknown }) {
  const { t } = useTranslation()
  if (!error) return null
  return (
    <p role="alert" className="text-destructive">
      {getApiErrorMessage(
        error,
        t('dashboard.countryManagement.error'),
        isAxiosError(error) && [409, 422].includes(error.response?.status ?? 0)
      )}
    </p>
  )
}

function CountryForm({ country, onSaved }: { country?: LaravelCountry; onSaved: (value: LaravelCountry) => void }) {
  const { t } = useTranslation()
  const codAvailable =
    country &&
    typeof country.cod_enabled === 'boolean' &&
    typeof country.cod_fee === 'string' &&
    (country.cod_max_order_amount === null || typeof country.cod_max_order_amount === 'string')
  const client = useQueryClient()
  const canWrite = useAuth((state) => canAccessStaffAction(state, country ? 'countries.update' : 'countries.create'))
  const session = useAuth((state) => state.sessionVersion)
  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      const current = useAuth.getState()
      if (
        current.sessionVersion !== session ||
        !canAccessStaffAction(current, country ? 'countries.update' : 'countries.create')
      )
        throw new Error('Country permission changed')
      return country ? service.update(country.id, toWrite(values), country) : service.create(toWrite(values))
    },
    onSuccess: (saved) => {
      if (useAuth.getState().sessionVersion !== session) return
      client.setQueryData(['laravel-countries', 'detail', saved.id], saved)
      void client.invalidateQueries({ queryKey: dashboardCountryRecordsKey })
      void client.invalidateQueries({ queryKey: ['countries', 'directory'] })
      void client.invalidateQueries({ queryKey: ['countries', 'assignable'] })
      onSaved(saved)
    },
  })
  return (
    <FormWrapper<FormValues>
      defaultValues={country ? valuesFrom(country) : initial}
      submissionDisabled={!canWrite || mutation.isPending}
      onSubmit={async (values, methods) => {
        const result = await mutation.mutateAsync(values).catch(() => null)
        if (result) methods.reset(valuesFrom(result))
      }}
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput
          name="code"
          label={t('dashboard.countryManagement.code')}
          required
          maxLength={2}
          disabled={Boolean(country) || mutation.isPending}
          dir="ltr"
        />
        <FormSelect
          name="currency_code"
          label={t('dashboard.countryManagement.currency')}
          required
          data={currencies.map((code) => ({ code, label: code }))}
          valueKey="code"
          labelKey="label"
          disabled={Boolean(country) || mutation.isPending}
        />
        <FormInput
          name="name.ar"
          label={t('dashboard.countryManagement.nameAr')}
          required
          disabled={mutation.isPending}
        />
        <FormInput
          name="name.en"
          label={t('dashboard.countryManagement.nameEn')}
          required
          disabled={mutation.isPending}
          dir="ltr"
        />
        <FormInput
          name="dial_code"
          label={t('dashboard.countryManagement.dialCode')}
          required
          disabled={mutation.isPending}
          dir="ltr"
        />
        <FormInput
          name="timezone"
          label={t('dashboard.countryManagement.timezone')}
          required
          disabled={mutation.isPending}
          dir="ltr"
        />
        <FormSelect
          name="default_locale"
          label={t('dashboard.countryManagement.defaultLocale')}
          required
          data={[
            { code: 'ar', label: t('dashboard.countryManagement.ar') },
            { code: 'en', label: t('dashboard.countryManagement.en') },
          ]}
          valueKey="code"
          labelKey="label"
          disabled={mutation.isPending}
        />
        <FormInput
          name="vat_rate"
          label={t('dashboard.countryManagement.vat')}
          type="number"
          min={0}
          max={100}
          step="any"
          required
          disabled={mutation.isPending}
          dir="ltr"
        />
        <FormInput
          name="free_shipping_threshold"
          label={t('dashboard.countryManagement.freeShippingThreshold')}
          inputMode="decimal"
          disabled={mutation.isPending}
          dir="ltr"
        />
        <FormInput
          name="gift_wrap_fee"
          label={t('dashboard.countryManagement.giftWrapFee')}
          inputMode="decimal"
          disabled={mutation.isPending}
          dir="ltr"
        />
        <FormInput
          name="affiliate_min_payout"
          label={t('dashboard.countryManagement.affiliateMinPayout')}
          inputMode="decimal"
          required
          disabled={mutation.isPending}
          dir="ltr"
        />
        <FormInput
          name="sort_order"
          label={t('dashboard.countryManagement.sortOrder')}
          type="number"
          min={0}
          step={1}
          required
          disabled={mutation.isPending}
          dir="ltr"
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormCheckbox
          name="free_shipping_enabled"
          label={t('dashboard.countryManagement.freeShippingEnabled')}
          disabled={mutation.isPending}
        />
        <FormCheckbox
          name="gift_wrap_enabled"
          label={t('dashboard.countryManagement.giftWrapEnabled')}
          disabled={mutation.isPending}
        />
        <FormCheckbox
          name="is_active"
          label={t('dashboard.countryManagement.active')}
          disabled={mutation.isPending || country?.is_default}
        />
        <FormCheckbox
          name="is_default"
          label={t('dashboard.countryManagement.default')}
          disabled={mutation.isPending}
        />
      </div>
      {codAvailable ? (
        <section className="space-y-4" aria-labelledby="country-cod-title">
          <h2 id="country-cod-title" className="font-semibold">
            {t('dashboard.countryManagement.codSection')}
          </h2>
          <FormCheckbox
            name="cod_enabled"
            label={t('dashboard.countryManagement.codEnabled')}
            disabled={mutation.isPending}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput
              name="cod_fee"
              label={t('dashboard.countryManagement.codFee')}
              description={t('dashboard.countryManagement.codFeeHelp')}
              inputMode="decimal"
              required
              disabled={mutation.isPending}
              dir="ltr"
            />
            <FormInput
              name="cod_max_order_amount"
              label={t('dashboard.countryManagement.codMaximum')}
              description={t('dashboard.countryManagement.codMaximumHelp')}
              inputMode="decimal"
              disabled={mutation.isPending}
              dir="ltr"
            />
          </div>
        </section>
      ) : country ? (
        <p role="alert">{t('dashboard.countryManagement.codUnavailable')}</p>
      ) : null}
      <ErrorText error={mutation.error} />
      {canWrite && (
        <Button type="submit" disabled={mutation.isPending}>
          {t(country ? 'dashboard.content.save' : 'dashboard.countryManagement.create')}
        </Button>
      )}
    </FormWrapper>
  )
}

function CountryList() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const canCreate = useAuth((state) => canAccessStaffAction(state, 'countries.create'))
  const query = useDashboardCountryRecords()
  const navigate = useNavigate()
  return (
    <main className="space-y-4">
      <DashboardPageHeader
        title={t('dashboard.countryManagement.title')}
        actions={
          canCreate && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button>{t('dashboard.countryManagement.create')}</Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
                <DialogTitle>{t('dashboard.countryManagement.create')}</DialogTitle>
                <DialogDescription>{t('dashboard.countryManagement.createDetails')}</DialogDescription>
                <CountryForm onSaved={() => setOpen(false)} />
              </DialogContent>
            </Dialog>
          )
        }
      />
      {query.isPending ? (
        <RouteLoadingFallback />
      ) : query.isError ? (
        <QueryStateNotice kind="loading-error" isRetrying={query.isFetching} onRetry={() => void query.refetch()} />
      ) : (
        <ResponsiveDataTable
          aria-label={t('dashboard.countryManagement.title')}
          columns={['name', 'code', 'currency', 'active', 'default', 'details'].map((field) => ({
            id: field,
            header: t(`dashboard.countryManagement.${field}`),
          }))}
        >
          {!query.data.length && (
            <TableRow>
              <TableCell colSpan={6}>{t('dashboard.countryManagement.empty')}</TableCell>
            </TableRow>
          )}
          {query.data.map((country) => (
            <ResponsiveDataTableRow key={country.id}>
              <TableCell>
                <span className="inline-flex items-center gap-2">
                  <CircleFlag countryCode={country.code.toLowerCase()} width={22} height={22} aria-hidden="true" />
                  {country.name.ar}
                </span>
              </TableCell>
              <TableCell>
                <bdi>{country.code}</bdi>
              </TableCell>
              <TableCell>
                <bdi>{country.currency.code}</bdi>
              </TableCell>
              <TableCell>
                {t(country.is_active ? 'dashboard.countryManagement.yes' : 'dashboard.countryManagement.no')}
              </TableCell>
              <TableCell>
                {t(country.is_default ? 'dashboard.countryManagement.yes' : 'dashboard.countryManagement.no')}
              </TableCell>
              <TableCell>
                <Button variant="outline" onClick={() => navigate(Routes.countryDetailPath(String(country.id)))}>
                  {t('dashboard.countryManagement.details')}
                </Button>
              </TableCell>
            </ResponsiveDataTableRow>
          ))}
        </ResponsiveDataTable>
      )}
    </main>
  )
}

function CountryDetail({ id }: { id: number }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const canDelete = useAuth((state) => canAccessStaffAction(state, 'countries.delete'))
  const session = useAuth((state) => state.sessionVersion)
  const navigate = useNavigate()
  const query = useQuery({
    queryKey: ['laravel-countries', 'detail', id],
    queryFn: ({ signal }) => service.detail(id, signal),
  })
  const mutation = useMutation({
    mutationFn: () => {
      const current = useAuth.getState()
      if (current.sessionVersion !== session || !canAccessStaffAction(current, 'countries.delete'))
        throw new Error('Country permission changed')
      return service.delete(id)
    },
    onSuccess: async () => {
      if (useAuth.getState().sessionVersion !== session) return
      const list = { queryKey: dashboardCountryRecordsKey, exact: true }
      await client.cancelQueries(list)
      if (useAuth.getState().sessionVersion !== session) return
      client.setQueryData<LaravelCountry[]>(dashboardCountryRecordsKey, (rows) =>
        rows?.filter((country) => country.id !== id)
      )
      client.removeQueries({ queryKey: ['laravel-countries', 'detail', id] })
      void client.invalidateQueries(list)
      void client.invalidateQueries({ queryKey: ['countries', 'directory'] })
      void client.invalidateQueries({ queryKey: ['countries', 'assignable'] })
      navigate(Routes.countries)
    },
  })
  const [confirm, setConfirm] = useState(false)
  if (query.isPending) return <RouteLoadingFallback />
  if (query.isError || !query.data)
    return <QueryStateNotice kind="loading-error" isRetrying={query.isFetching} onRetry={() => void query.refetch()} />
  const country = query.data
  return (
    <main className="space-y-5">
      <DashboardPageHeader
        title={country.name.ar}
        actions={
          <Button asChild variant="outline">
            <Link to={Routes.countries}>{t('dashboard.countryManagement.title')}</Link>
          </Button>
        }
      />
      <DashboardCard padding="lg">
        <CountryForm key={country.id} country={country} onSaved={() => undefined} />
      </DashboardCard>
      {canDelete && !country.is_default && (
        <Dialog open={confirm} onOpenChange={setConfirm}>
          <DialogTrigger asChild>
            <Button variant="destructive">{t('dashboard.countryManagement.delete')}</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogTitle>{t('dashboard.countryManagement.delete')}</DialogTitle>
            <DialogDescription>
              {t('dashboard.countryManagement.deleteConfirm', { name: country.name.ar })}
            </DialogDescription>
            <ErrorText error={mutation.error} />
            <Button variant="destructive" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
              {t('dashboard.countryManagement.delete')}
            </Button>
          </DialogContent>
        </Dialog>
      )}
    </main>
  )
}

export default function CountryManagementPage() {
  const { t } = useTranslation()
  const canView = useAuth((state) => canAccessStaffAction(state, 'countries.view'))
  const { code } = useParams()
  if (!canView) return <p role="alert">{t('dashboard.countryManagement.forbidden')}</p>
  if (code === undefined) return <CountryList />
  const id = Number(code)
  return Number.isSafeInteger(id) && id > 0 ? (
    <CountryDetail id={id} />
  ) : (
    <p role="alert">{t('dashboard.countryManagement.error')}</p>
  )
}
