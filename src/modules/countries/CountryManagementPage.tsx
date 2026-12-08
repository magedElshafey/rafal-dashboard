import { useState, useRef, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { CircleFlag } from 'react-circle-flags'
import { Eye } from 'lucide-react'
import { DashboardCardActions } from '@/components/shared/dashboard/molecules/DashboardCardAction/DashboardCardAction'
import { DashboardCard } from '@/components/shared/dashboard/atoms/DashboardCard'
import {
  ResponsiveDataFact,
  ResponsiveDataTable,
  ResponsiveDataTableRow,
} from '@/components/shared/data-display/ResponsiveDataLayout'
import { useTranslation } from 'react-i18next'
import { isAxiosError } from 'axios'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { TableCell, TableRow } from '@/components/ui/table'
import { DashboardPageHeader } from '@/components/shared/dashboard/atoms/DashboardPageHeader'
import { QueryStateNotice } from '@/components/shared/query-state/components/QueryStateNotice'
import { RouteLoadingFallback } from '@/components/shared/RouteLoadingFallback'
import { FormWrapper } from '@/components/core/FormWrapper'
import { FormSelect } from '@/components/form/FormSelect'
import { FormTextArea } from '@/components/form/FormTextArea'
import { useAuth } from '@/store/auth'
import { Routes } from '@/routes/routes'
import { getApiErrorMessage } from '@/utils/error/api-error.helpers'
import { canManageCountries, useCanManageCountries } from './country-management-access'
import {
  countryManagementService as service,
  canLaunchCountry,
  pauseReasonSchema,
  type ManagedCountry,
  type CountryCommand,
} from './country-management.service'
import { useCountryLink, withCountry } from './dashboard-country'
import { authorizedCountries, countryCodeSchema } from './country-contract'
import { CountryContactForm } from './CountryContactForm'

function useRefreshCountry() {
  const client = useQueryClient()
  const session = useRef(useAuth((state) => state.sessionVersion)).current
  return (code: string) => {
    if (session !== useAuth.getState().sessionVersion || !canManageCountries(useAuth.getState()))
      return Promise.resolve()
    return Promise.all([
      client.invalidateQueries({ queryKey: ['country-management', 'list'] }),
      client.invalidateQueries({ queryKey: ['country-management', 'detail', code] }),
      client.invalidateQueries({ queryKey: ['countries', 'assignable'] }),
      client.invalidateQueries({ queryKey: ['staff-profile', session], exact: true }),
    ])
  }
}

function CountryStatus({ status }: { status: ManagedCountry['status'] }) {
  const { t } = useTranslation()
  return <Badge variant={status === 'live' ? 'success' : 'outline'}>{t(`dashboard.countryManagement.${status}`)}</Badge>
}

function CountryName({ country }: { country: ManagedCountry }) {
  return (
    <span className="inline-flex items-center gap-2">
      <CircleFlag countryCode={country.code.toLowerCase()} height={24} width={24} aria-label={country.name.ar} />
      {country.name.ar}
    </span>
  )
}

function RequestError({ error }: { error: unknown }) {
  const { t } = useTranslation()
  const useMessage = isAxiosError(error) && [409, 422].includes(error.response?.status ?? 0)
  return error ? (
    <p role="alert">{getApiErrorMessage(error, t('dashboard.countryManagement.error'), useMessage)}</p>
  ) : null
}

function CreateCountry({ countries }: { countries: ManagedCountry[] }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const lock = useRef(false)
  const refresh = useRefreshCountry()
  const supported = useQuery({
    queryKey: ['country-management', 'supported'],
    queryFn: ({ signal }) => service.supported(signal),
    enabled: open,
  })
  const choices = (supported.data ?? []).filter((option) => !countries.some(({ code }) => code === option.code))
  const mutation = useMutation({
    mutationFn: (code: string) => {
      if (!canManageCountries(useAuth.getState()) || !choices.some((choice) => choice.code === code))
        throw new Error('Country creation is unavailable')
      return service.create(code)
    },
    onSuccess: async (country) => {
      await refresh(country.code)
      setOpen(false)
    },
  })
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!lock.current) {
          mutation.reset()
          setOpen(value)
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>{t('dashboard.countryManagement.create')}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{t('dashboard.countryManagement.create')}</DialogTitle>
        <DialogDescription>{t('dashboard.countryManagement.createInfo')}</DialogDescription>
        {supported.isError && (
          <QueryStateNotice
            kind="loading-error"
            isRetrying={supported.isFetching}
            onRetry={() => void supported.refetch()}
          />
        )}
        <FormWrapper<{ code: string }>
          defaultValues={{ code: '' }}
          submissionDisabled={mutation.isPending}
          className="space-y-4"
          onSubmit={async ({ code }, methods) => {
            if (lock.current) return
            if (!choices.some((choice) => choice.code === code)) {
              methods.setError('code', { message: t('dashboard.countryManagement.choose') })
              return
            }
            lock.current = true
            try {
              await mutation.mutateAsync(code)
            } catch {
              /* Feedback is rendered inline. */
            } finally {
              lock.current = false
            }
          }}
        >
          <FormSelect
            name="code"
            valueKey="code"
            labelKey="label"
            label={t('dashboard.country.label')}
            required
            data={choices.map(({ code, name, currency }) => ({ code, label: `${name.ar} · ${code} · ${currency}` }))}
            isLoading={supported.isLoading}
            disabled={mutation.isPending || supported.isError}
          />
          <RequestError error={mutation.error} />
          <Button type="submit" disabled={!choices.length || mutation.isPending}>
            {t('dashboard.countryManagement.create')}
          </Button>
        </FormWrapper>
      </DialogContent>
    </Dialog>
  )
}

function CountryList() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const link = useCountryLink(Routes.countries)
  const query = useQuery({ queryKey: ['country-management', 'list'], queryFn: ({ signal }) => service.list(signal) })
  return (
    <main className="space-y-4">
      <DashboardPageHeader
        title={t('dashboard.countryManagement.title')}
        actions={query.data && !query.isError ? <CreateCountry countries={query.data} /> : null}
      />
      {query.isPending ? (
        <RouteLoadingFallback />
      ) : query.isError ? (
        <QueryStateNotice kind="loading-error" isRetrying={query.isFetching} onRetry={() => void query.refetch()} />
      ) : (
        <ResponsiveDataTable
          aria-label={t('dashboard.countryManagement.title')}
          columns={['name', 'code', 'currency', 'status', 'main', 'odoo', 'details'].map((field) => ({
            id: field,
            header: t(`dashboard.countryManagement.${field}`),
          }))}
        >
          {!query.data.length && (
            <TableRow>
              <TableCell colSpan={7}>{t('dashboard.countryManagement.empty')}</TableCell>
            </TableRow>
          )}
          {query.data.map((country) => (
            <ResponsiveDataTableRow key={country.code} className="[&>td]:text-start [&>td]:px-5 [&>td]:py-4">
              <TableCell>
                <CountryName country={country} />
              </TableCell>
              <TableCell>
                <bdi>{country.code}</bdi>
              </TableCell>
              <TableCell>
                <bdi>{country.currency}</bdi>
              </TableCell>
              <TableCell>
                <CountryStatus status={country.status} />
              </TableCell>
              <TableCell>{country.is_main ? t('dashboard.countryManagement.main') : '—'}</TableCell>
              <TableCell>
                {t(
                  country.odoo.mapping_complete && country.odoo.has_company
                    ? 'dashboard.countryManagement.complete'
                    : 'dashboard.countryManagement.incomplete'
                )}
              </TableCell>
              <TableCell>
                <DashboardCardActions
                  triggerLabel={t('dashboard.countryManagement.details')}
                  actions={[
                    {
                      id: 'view',
                      label: t('dashboard.countryManagement.details'),
                      accessibleLabel: t('dashboard.countryManagement.viewNamed', { name: country.name.ar }),
                      icon: Eye,
                      onClick: () => navigate(link.replace(Routes.countries, Routes.countryDetailPath(country.code))),
                    },
                  ]}
                />
              </TableCell>
            </ResponsiveDataTableRow>
          ))}
        </ResponsiveDataTable>
      )}
    </main>
  )
}

function Transition({
  country,
  command,
  disabled,
}: {
  country: ManagedCountry
  command: CountryCommand
  disabled: boolean
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const lock = useRef(false)
  const refresh = useRefreshCountry()
  const mutation = useMutation({
    mutationFn: ({ code, reason }: { code: string; reason: string }) => {
      if (!canManageCountries(useAuth.getState()) || disabled || (command === 'pause' && country.is_main))
        throw new Error('Country transition unavailable')
      return service.transition(code, command, reason)
    },
    onSuccess: async (_, { code }) => {
      await refresh(code)
      setOpen(false)
    },
  })
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!lock.current) {
          mutation.reset()
          setOpen(value)
        }
      }}
    >
      <DialogTrigger asChild>
        <Button disabled={disabled}>{t(`dashboard.countryManagement.${command}`)}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{t(`dashboard.countryManagement.${command}`)}</DialogTitle>
        <DialogDescription>
          {t(`dashboard.countryManagement.${command}Info`, { name: country.name.ar })}
        </DialogDescription>
        <FormWrapper<{ reason: string }>
          defaultValues={{ reason: '' }}
          className="space-y-4"
          submissionDisabled={mutation.isPending || disabled}
          onSubmit={async ({ reason }, methods) => {
            if (lock.current || disabled) return
            if (command === 'pause' && !pauseReasonSchema.safeParse(reason).success) {
              methods.setError('reason', { message: t('dashboard.countryManagement.reasonLength') })
              return
            }
            lock.current = true
            try {
              await mutation.mutateAsync({ code: country.code, reason })
            } catch {
              /* Feedback is rendered inline. */
            } finally {
              lock.current = false
            }
          }}
        >
          {command === 'pause' && (
            <FormTextArea name="reason" label={t('dashboard.countryManagement.reason')} required maxLength={250} />
          )}
          <RequestError error={mutation.error} />
          <Button type="submit" disabled={mutation.isPending || disabled}>
            {t(`dashboard.countryManagement.${command}`)}
          </Button>
        </FormWrapper>
      </DialogContent>
    </Dialog>
  )
}

const setupRoutes: Record<string, string> = {
  coverage: Routes.cities,
  warehouse: Routes.warehouses,
  shipping: Routes.shippingMethods,
  products: Routes.products,
}

function CountryDetail({ code }: { code: string }) {
  const { t } = useTranslation()
  const back = useCountryLink(Routes.countries)
  const canConfigure = useAuth(
    (state) =>
      state.countryProfile &&
      typeof state.countryProfile === 'object' &&
      authorizedCountries(state.countryProfile).some((country) => country.code === code)
  )
  const countryQuery = useQuery({
    queryKey: ['country-management', 'detail', code],
    queryFn: ({ signal }) => service.detail(code, signal),
  })
  const checklist = useQuery({
    queryKey: ['country-management', 'detail', code, 'checklist'],
    queryFn: ({ signal }) => service.checklist(code, signal),
  })
  const country = countryQuery.data
  if (countryQuery.isPending) return <RouteLoadingFallback />
  if (countryQuery.isError || !country)
    return (
      <QueryStateNotice
        kind="loading-error"
        isRetrying={countryQuery.isFetching}
        onRetry={() => void countryQuery.refetch()}
      />
    )
  const mapped = country.odoo.has_company && country.odoo.mapping_complete
  const facts: [string, ReactNode][] = [
    ['code', <bdi>{country.code}</bdi>],
    ['currency', <bdi>{country.currency}</bdi>],
    ['languages', country.languages.map((language) => t(`dashboard.countryManagement.${language}`)).join('، ')],
    ['status', <CountryStatus status={country.status} />],
    ['main', country.is_main ? t('dashboard.countryManagement.yes') : '—'],
    [
      'odoo',
      <>
        {t(mapped ? 'dashboard.countryManagement.complete' : 'dashboard.countryManagement.incomplete')}
        {!country.odoo.has_company && <span className="block">{t('dashboard.countryManagement.noCompany')}</span>}
      </>,
    ],
    [
      'vat',
      mapped && country.vat_rate !== null
        ? `${country.vat_rate}%${country.odoo.vat_inclusive ? ` · ${t('dashboard.countryManagement.inclusive')}` : ''}`
        : '—',
    ],
    ['taxId', mapped ? country.odoo.vat_registration_number || '—' : '—'],
  ]
  const ready = canLaunchCountry(country, checklist.isError || checklist.isFetching ? undefined : checklist.data)
  const command = country.status === 'draft' ? 'launch' : country.status === 'paused' ? 'resume' : 'pause'
  return (
    <main className="space-y-5">
      <DashboardPageHeader
        title={<CountryName country={country} />}
        actions={
          <Button variant="outline" asChild>
            <Link to={back}>{t('dashboard.countryManagement.title')}</Link>
          </Button>
        }
      />
      <DashboardCard padding="lg">
        <dl className="grid gap-x-8 gap-y-6 text-start sm:grid-cols-2 lg:grid-cols-4">
          {facts.map(([label, value]) => (
            <ResponsiveDataFact key={label} label={t(`dashboard.countryManagement.${label}`)}>
              {value}
            </ResponsiveDataFact>
          ))}
        </dl>
      </DashboardCard>
      {canConfigure && <CountryContactForm key={code} code={code} />}
      {!mapped && <p>{t('dashboard.countryManagement.integrationPending')}</p>}
      {country.odoo.warning && <p role="status">{country.odoo.warning}</p>}
      <section className="space-y-3 rounded-xl border bg-card p-5">
        <h2 className="font-semibold">{t('dashboard.countryManagement.checklist')}</h2>
        {checklist.isPending ? (
          <RouteLoadingFallback />
        ) : checklist.isError ? (
          <QueryStateNotice
            kind="loading-error"
            isRetrying={checklist.isFetching}
            onRetry={() => void checklist.refetch()}
          />
        ) : (
          <>
            <p role="status">
              {t(
                checklist.data.eligible_to_launch
                  ? 'dashboard.countryManagement.ready'
                  : 'dashboard.countryManagement.notReady'
              )}
            </p>
            <ul className="divide-y divide-border">
              {checklist.data.items.map((item) => (
                <li
                  key={item.code}
                  className="grid gap-3 py-4 text-start sm:grid-cols-[minmax(0,1fr)_18rem] sm:items-center"
                >
                  <span>
                    {t(`dashboard.countryManagement.checks.${item.code}`, { defaultValue: item.description })}
                  </span>
                  <div className="grid grid-cols-3 items-center gap-2">
                    <Badge variant={item.state === 'pass' ? 'success' : 'outline'}>
                      {t(`dashboard.countryManagement.${item.state}`)}
                    </Badge>
                    <Badge variant="outline">{t(`dashboard.countryManagement.${item.severity}`)}</Badge>
                    {canConfigure && setupRoutes[item.code] && (
                      <Button variant="link" asChild>
                        <Link to={setupRoutes[item.code] + withCountry('', code)}>
                          {t('dashboard.countryManagement.configure')}
                        </Link>
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
        {!(command === 'pause' && country.is_main) && (
          <Transition key={command} command={command} country={country} disabled={command === 'launch' && !ready} />
        )}
      </section>
    </main>
  )
}

export default function CountryManagementPage() {
  const { t } = useTranslation()
  const allowed = useCanManageCountries()
  const { code } = useParams()
  if (!allowed) return <p role="alert">{t('dashboard.countryManagement.forbidden')}</p>
  if (!code) return <CountryList />
  const parsed = countryCodeSchema.safeParse(code.toUpperCase())
  return parsed.success ? (
    <CountryDetail key={parsed.data} code={parsed.data} />
  ) : (
    <p role="alert">{t('dashboard.countryManagement.error')}</p>
  )
}
