import { useRef, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { isAxiosError } from 'axios'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import {
  Table,
  ShadcnTableBody as TableBody,
  TableCell,
  TableHead,
  ShadcnTableHeader as TableHeader,
  TableRow,
} from '@/components/ui/table'
import { FormWrapper } from '@/components/core/FormWrapper'
import { FormInput } from '@/components/form/FormInput'
import { FormSwitch } from '@/components/form/FormSwitch'
import { FormMultiSelect } from '@/components/form/FormMultiSelect'
import { QueryStateNotice } from '@/components/shared/query-state/components/QueryStateNotice'
import { Skeleton } from '@/components/ui/skeleton'
import { listAssignableCountries } from '@/modules/countries/countries.service'
import { authorizedCountries } from '@/modules/countries/country-contract'
import { useAuth } from '@/store/auth'
import { getApiErrorMessage } from '@/utils/error/api-error.helpers'
import { formatDateTime } from '@/utils/date/date.helpers'
import {
  productMarketsService as service,
  validateSalePrice,
  type SalePrice,
  type MarketOffer,
  type ProductAvailability,
} from '../api/product-markets.service'
import { productsKeys } from '../queries/products.keys'

export type AvailabilityFields = { allCountries: boolean; countryCodes: string[] }
type SaleFields = { price: string; expiry: string }
const pricingKey = (id: number) => ['product-country-prices', id] as const
const availabilityKey = (id: number) => ['product-country-availability', id] as const

export function selectedAvailability({ allCountries, countryCodes }: AvailabilityFields): ProductAvailability | null {
  return allCountries
    ? { mode: 'all' }
    : countryCodes.length
      ? { mode: 'specific', country_codes: [...new Set(countryCodes)] }
      : null
}

export function AvailabilityControls({ disabled }: { disabled: boolean }) {
  const { t } = useTranslation()
  const { control } = useFormContext<AvailabilityFields>()
  const all = useWatch({ control, name: 'allCountries' })
  const selected = useWatch({ control, name: 'countryCodes' })
  const query = useQuery({
    queryKey: ['countries', 'assignable'],
    queryFn: ({ signal }) => listAssignableCountries(signal),
    enabled: !all,
  })
  const options = (query.data ?? []).map(({ code, name }) => ({ code, label: name.ar }))
  for (const code of selected ?? []) {
    if (!options.some((option) => option.code === code)) options.push({ code, label: code })
  }
  return (
    <div className="space-y-4">
      <FormSwitch name="allCountries" label={t('products.markets.all')} disabled={disabled} />
      {!all && (
        <FormMultiSelect
          name="countryCodes"
          label={t('products.markets.availability')}
          data={options}
          valueKey="code"
          labelKey="label"
          showSelectAll={false}
          disabled={disabled}
          isLoading={query.isLoading}
          isError={query.isError}
          isRetrying={query.isFetching}
          onRetry={query.refetch}
        />
      )}
    </div>
  )
}

export function offerMoney(amount: string | null, currency: string, decimals: number) {
  return amount === null
    ? '—'
    : new Intl.NumberFormat('ar', {
        style: 'currency',
        currency,
        currencyDisplay: 'code',
        maximumFractionDigits: Math.min(6, decimals),
        minimumFractionDigits: Math.min(6, decimals),
      }).format(Number(amount))
}

function MarketError({ error }: { error: unknown }) {
  const { t } = useTranslation()
  const validation = isAxiosError(error) && [409, 422].includes(error.response?.status ?? 0)
  return error ? <p role="alert">{getApiErrorMessage(error, t('products.markets.error'), validation)}</p> : null
}

function AvailabilityForm({ id, availability }: { id: number; availability: ProductAvailability }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const lock = useRef(false)
  const version = useRef(useAuth((s) => s.sessionVersion)).current
  const mutation = useMutation({
    mutationFn: (value: ProductAvailability) => service.updateAvailability(id, value),
    onSuccess: (value) => {
      if (version !== useAuth.getState().sessionVersion) return
      client.setQueryData(availabilityKey(id), value)
      void client.invalidateQueries({ queryKey: pricingKey(id) })
      void client.invalidateQueries({ queryKey: ['products', 'country'] })
    },
  })
  return (
    <FormWrapper<AvailabilityFields>
      defaultValues={{
        allCountries: availability.mode === 'all',
        countryCodes: availability.mode === 'specific' ? availability.country_codes : [],
      }}
      className="space-y-4"
      submissionDisabled={mutation.isPending}
      onSubmit={async (values, methods) => {
        if (lock.current || version !== useAuth.getState().sessionVersion) return
        const payload = selectedAvailability(values)
        if (!payload) {
          methods.setError('countryCodes', { message: t('products.markets.required') })
          return
        }
        lock.current = true
        try {
          const saved = await mutation.mutateAsync(payload)
          methods.reset({
            allCountries: saved.mode === 'all',
            countryCodes: saved.mode === 'specific' ? saved.country_codes : [],
          })
        } catch {
          /* Feedback is rendered inline. */
        } finally {
          lock.current = false
        }
      }}
    >
      <AvailabilityControls disabled={mutation.isPending} />
      <MarketError error={mutation.error} />
      <Button type="submit" disabled={mutation.isPending}>
        {t('products.actions.save')}
      </Button>
    </FormWrapper>
  )
}

function SaleEditor({ id, row }: { id: number; row: MarketOffer }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const lock = useRef(false)
  const [open, setOpen] = useState(false)
  const country = row.country
  const version = useRef(useAuth((s) => s.sessionVersion)).current
  const canEdit = useAuth(
    (s) =>
      typeof s.countryProfile === 'object' &&
      s.countryProfile !== null &&
      authorizedCountries(s.countryProfile).some(({ code }) => code === country.code)
  )
  const mutation = useMutation({
    mutationFn: ({
      productId,
      variantId,
      code,
      sale,
    }: {
      productId: number
      variantId: number | null
      code: string
      sale: SalePrice
    }) => {
      const session = useAuth.getState()
      if (
        session.sessionVersion !== version ||
        !session.countryProfile ||
        typeof session.countryProfile !== 'object' ||
        !authorizedCountries(session.countryProfile).some((entry) => entry.code === code)
      )
        throw new Error('Country authority changed')
      return service.sale(productId, variantId, code, sale)
    },
    onSuccess: async (_, { productId, code }) => {
      const session = useAuth.getState()
      if (
        version !== session.sessionVersion ||
        !session.isAuthenticated ||
        !session.countryProfile ||
        typeof session.countryProfile !== 'object' ||
        !authorizedCountries(session.countryProfile).some((entry) => entry.code === code)
      )
        return
      await Promise.all([
        client.invalidateQueries({ queryKey: pricingKey(productId) }),
        client.invalidateQueries({ queryKey: productsKeys.countryLists(code) }),
      ])
      setOpen(false)
    },
  })
  if (!canEdit || row.state !== 'available' || row.regular_price === null) return null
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
        <Button variant="outline">{t('products.markets.discount')}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>
          {t('products.markets.discount')} · {country.name.ar}
          {row.variant_sku ? ` · ${row.variant_sku}` : ''}
        </DialogTitle>
        <DialogDescription>
          {t('products.markets.regular')} · {offerMoney(row.regular_price, country.currency, country.currency_decimals)}
        </DialogDescription>
        <FormWrapper<SaleFields>
          className="space-y-4"
          submissionDisabled={mutation.isPending}
          defaultValues={{
            price: row.sale_price ?? '',
            expiry: row.sale_expires_at ? toLocalInput(row.sale_expires_at) : '',
          }}
          onSubmit={async ({ price, expiry }, methods) => {
            if (lock.current) return
            const amount = String(price).trim()
            if (amount && !validateSalePrice(amount, row.regular_price, country.currency_decimals)) {
              methods.setError('price', { message: t('products.markets.invalidPrice') })
              return
            }
            const end = expiry ? new Date(expiry) : null
            if (amount && end && (!Number.isFinite(end.getTime()) || end.getTime() <= Date.now())) {
              methods.setError('expiry', { message: t('products.markets.invalidExpiry') })
              return
            }
            lock.current = true
            try {
              await mutation.mutateAsync({
                productId: id,
                variantId: row.variant_id,
                code: country.code,
                sale: { sale_price: amount || null, sale_expires_at: amount && end ? end.toISOString() : null },
              })
            } catch {
              /* Feedback is rendered inline. */
            } finally {
              lock.current = false
            }
          }}
        >
          <FormInput
            name="price"
            label={`${t('products.markets.sale')} (${country.currency})`}
            inputMode="decimal"
            disabled={mutation.isPending}
          />
          <FormInput
            name="expiry"
            label={t('products.markets.expiry')}
            type="datetime-local"
            disabled={mutation.isPending}
          />
          <p className="text-sm text-muted-foreground">{t('products.markets.saleHelp')}</p>
          <MarketError error={mutation.error} />
          <Button type="submit" disabled={mutation.isPending}>
            {t('products.actions.save')}
          </Button>
        </FormWrapper>
      </DialogContent>
    </Dialog>
  )
}

function toLocalInput(value: string) {
  const date = new Date(value)
  return Number.isFinite(date.getTime())
    ? new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
    : ''
}

export function ProductCountryMarkets({ id, editing = false }: { id: number; editing?: boolean }) {
  const { t } = useTranslation()
  const profile = useAuth((state) => state.countryProfile)
  const codes =
    profile && typeof profile === 'object'
      ? authorizedCountries(profile)
          .map(({ code }) => code)
          .sort()
      : []
  const availability = useQuery({
    queryKey: availabilityKey(id),
    queryFn: ({ signal }) => service.availability(id, signal),
    enabled: editing,
  })
  const prices = useQuery({
    queryKey: [...pricingKey(id), codes],
    queryFn: async ({ signal }) =>
      (await service.pricing(id, signal)).filter((row) => codes.includes(row.country.code)),
  })
  return (
    <section className="space-y-4 rounded-xl border bg-card p-4">
      <h2 className="text-lg font-semibold">{t('products.markets.title')}</h2>
      {editing &&
        (availability.isPending ? (
          <Skeleton className="h-20" />
        ) : availability.isError ? (
          <QueryStateNotice
            kind="loading-error"
            isRetrying={availability.isFetching}
            onRetry={() => void availability.refetch()}
          />
        ) : (
          <AvailabilityForm id={id} availability={availability.data} />
        ))}
      <h3 className="font-semibold">{t('products.markets.pricing')}</h3>
      {prices.isPending ? (
        <Skeleton className="h-32" />
      ) : prices.isError ? (
        <QueryStateNotice kind="loading-error" isRetrying={prices.isFetching} onRetry={() => void prices.refetch()} />
      ) : (
        <Table aria-label={t('products.markets.pricing')}>
          <TableHeader>
            <TableRow>
              {['country', 'variant', 'net', 'regular', 'currency', 'sale', 'expiry', 'sync', 'state', 'discount'].map(
                (key) => (
                  <TableHead key={key}>{t(`products.markets.${key}`)}</TableHead>
                )
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {!prices.data.length && (
              <TableRow>
                <TableCell colSpan={10}>{t('products.markets.empty')}</TableCell>
              </TableRow>
            )}
            {prices.data.map((row) => {
              const { currency, currency_decimals } = row.country
              const money = (amount: string | null) => <bdi>{offerMoney(amount, currency, currency_decimals)}</bdi>
              return (
                <TableRow key={`${row.country.code}:${row.variant_id}`}>
                  <TableCell>
                    {row.country.name.ar} <bdi>{row.country.code}</bdi>
                  </TableCell>
                  <TableCell>
                    <bdi>{row.variant_sku ?? '—'}</bdi>
                  </TableCell>
                  <TableCell>{money(row.odoo_net_price)}</TableCell>
                  <TableCell>{money(row.regular_price)}</TableCell>
                  <TableCell>
                    <bdi>{currency}</bdi>
                  </TableCell>
                  <TableCell>{money(row.sale_price)}</TableCell>
                  <TableCell>
                    <bdi>{formatDateTime(row.sale_expires_at ?? undefined, { locale: 'ar' }) || '—'}</bdi>
                  </TableCell>
                  <TableCell>
                    <bdi>{formatDateTime(row.synced_at ?? undefined, { locale: 'ar' }) || '—'}</bdi>
                  </TableCell>
                  <TableCell>
                    <Badge variant={row.state === 'available' ? 'success' : 'outline'}>
                      {t(`products.markets.${row.state}`)}
                    </Badge>
                    {row.warning && <p>{row.warning}</p>}
                  </TableCell>
                  <TableCell>{editing && <SaleEditor id={id} row={row} />}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
    </section>
  )
}
