import { useFieldArray, useFormContext, useFormState, useWatch } from 'react-hook-form'
import { Plus, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { FormInput, FormSelect } from '@/components/form'
import { QueryStateNotice } from '@/components/shared/query-state/components/QueryStateNotice'
import { useDashboardCountryRecords, dashboardCountryRecordsKey } from '@/modules/countries/useDashboardCountryRecord'
import { validMoney, type ProductPriceRow, type VariantPriceRow } from '../utils/product-pricing'
import type { ProductDetail } from '../types/product.types'

export const productPriceCountriesKey = dashboardCountryRecordsKey
export function useProductPriceCountries() {
  return useDashboardCountryRecords()
}

export function ProductPriceFields({
  kind,
  disabled,
  prefix = 'prices',
}: {
  kind: 'product' | 'variant'
  disabled: boolean
  prefix?: string
}) {
  const { t, i18n } = useTranslation()
  const { control } = useFormContext<{ prices: Array<ProductPriceRow | VariantPriceRow> }>()
  const { fields, append, remove } = useFieldArray({ control, name: prefix as 'prices' })
  const rows = useWatch({ control, name: prefix as 'prices' }) ?? []
  const { errors } = useFormState({ control })
  const priceError = prefix === 'prices' ? (errors.prices as { message?: string } | undefined) : undefined
  const countries = useProductPriceCountries()
  const locale = i18n.language.startsWith('ar') ? 'ar' : 'en'
  const options = (countries.data ?? []).map((country) => ({
    id: country.id,
    label: `${country.name[locale]} · ${country.code} · ${country.currency.code}${country.is_active ? '' : ` · ${t('products.pricing.inactive')}`}`,
  }))
  return (
    <section className="space-y-4 rounded-xl border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">
          {t(kind === 'product' ? 'products.pricing.countryPrices' : 'products.variants.fields.priceOverride')}
        </h2>
        <Button
          type="button"
          variant="outline"
          disabled={disabled || countries.isPending || countries.isError || fields.length >= options.length}
          onClick={() =>
            append(
              kind === 'product'
                ? {
                    country_id: 0,
                    base_price: '',
                    discount_percentage: null,
                    discount_end_at: null,
                    personalization_fee: null,
                  }
                : { country_id: 0, price_override: '' }
            )
          }
        >
          <Plus aria-hidden="true" />
          {t('products.pricing.add')}
        </Button>
      </div>
      {countries.isError && (
        <QueryStateNotice
          kind="loading-error"
          isRetrying={countries.isFetching}
          onRetry={() => void countries.refetch()}
        />
      )}
      {fields.map((field, index) => {
        const country = countries.data?.find((item) => item.id === Number(rows[index]?.country_id))
        const precision = country && (1 / 10 ** country.currency.decimals).toFixed(country.currency.decimals)
        const amountField = (name: 'base_price' | 'price_override' | 'personalization_fee') => {
          const row = rows[index]
          const amount = row && name in row ? String(Reflect.get(row, name) ?? '').trim() : ''
          const invalid = Boolean(country && amount && !validMoney(amount, country.currency.decimals))
          return {
            placeholder: precision,
            suffix: country && <bdi className="text-muted-foreground">{country.currency.code}</bdi>,
            ...(invalid ? { 'aria-invalid': true } : {}),
            description:
              invalid && country
                ? t('products.pricing.invalidAmount', {
                    currency: country.currency.code,
                    decimals: country.currency.decimals,
                  })
                : undefined,
          }
        }
        return (
          <div key={field.id} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2 xl:grid-cols-3">
            <FormSelect
              name={`${prefix}.${index}.country_id`}
              label={t('products.pricing.country')}
              data={options.filter(
                (option) => !rows.some((row, i) => i !== index && Number(row.country_id) === option.id)
              )}
              valueKey="id"
              labelKey="label"
              deserializeValue={(value) => Number(value)}
              disabled={disabled || countries.isPending}
              required
            />
            {kind === 'product' ? (
              <>
                <FormInput
                  name={`${prefix}.${index}.base_price`}
                  label={t('products.create.fields.basePrice')}
                  inputMode="decimal"
                  {...amountField('base_price')}
                  dir="ltr"
                  disabled={disabled}
                  required
                />
                <FormInput
                  name={`${prefix}.${index}.discount_percentage`}
                  label={t('products.create.fields.discountPercentage')}
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  dir="ltr"
                  disabled={disabled}
                />
                <FormInput
                  name={`${prefix}.${index}.discount_end_at`}
                  label={t('products.create.fields.discountEndAt')}
                  type="datetime-local"
                  dir="ltr"
                  disabled={disabled}
                />
                <FormInput
                  name={`${prefix}.${index}.personalization_fee`}
                  label={t('products.create.fields.personalizationFee')}
                  inputMode="decimal"
                  {...amountField('personalization_fee')}
                  dir="ltr"
                  disabled={disabled}
                />
              </>
            ) : (
              <FormInput
                name={`${prefix}.${index}.price_override`}
                label={t('products.variants.fields.priceOverride')}
                inputMode="decimal"
                {...amountField('price_override')}
                dir="ltr"
                disabled={disabled}
                required
              />
            )}
            <Button
              type="button"
              variant="ghost"
              className="justify-self-start self-end text-destructive"
              disabled={disabled}
              onClick={() => remove(index)}
              aria-label={t('products.pricing.remove')}
            >
              <Trash2 aria-hidden="true" />
              {t('products.pricing.remove')}
            </Button>
          </div>
        )
      })}
      {!fields.length && <p className="text-sm text-muted-foreground">{t('products.pricing.empty')}</p>}
      {priceError?.message && (
        <p role="alert" className="text-sm text-destructive">
          {priceError.message}
        </p>
      )}
    </section>
  )
}

export function ProductPriceSummary({ product }: { product: ProductDetail }) {
  const { t, i18n } = useTranslation()
  const countries = useProductPriceCountries()
  const locale = i18n.language.startsWith('ar') ? 'ar' : 'en'
  return (
    <section className="space-y-3 rounded-xl border bg-card p-5">
      <h2 className="font-semibold">{t('products.pricing.countryPrices')}</h2>
      {countries.isError && (
        <QueryStateNotice
          kind="loading-error"
          isRetrying={countries.isFetching}
          onRetry={() => void countries.refetch()}
        />
      )}
      <ul className="space-y-2">
        {(product.prices ?? []).map((price) => {
          const country = countries.data?.find(({ id }) => id === price.country_id)
          return (
            <li key={price.country_id} className="rounded-lg border p-3">
              <bdi>{country?.name[locale] ?? price.country_id}</bdi> ·{' '}
              <bdi dir="ltr">
                {price.base_price} {country?.currency.code ?? ''}
              </bdi>
            </li>
          )
        })}
      </ul>
      {!(product.prices ?? []).length && <p className="text-sm text-muted-foreground">{t('products.pricing.empty')}</p>}
    </section>
  )
}
