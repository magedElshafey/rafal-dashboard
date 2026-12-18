import { useMemo, type BaseSyntheticEvent } from 'react'
import { useFormContext, useWatch, type UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { ContentLanguageFields } from '@/modules/countries/ContentLanguageFields'
import { CountryOwnershipField } from '@/modules/countries/CountryOwnershipField'
import { useDashboardCountryRecords } from '@/modules/countries/useDashboardCountryRecord'

import { FormWrapper } from '@/components/core/FormWrapper'
import { FormCheckbox, FormInput, FormSortOrder } from '@/components/form'
import { FormSwitch } from '@/components/form/FormSwitch'
import { createShippingMethodSchema } from '@/modules/shipping-methods/schemas/shipping-method.schema'
import type { ShippingMethodFormValues } from '@/modules/shipping-methods/types/shipping-method.types'
import { applyApiValidationErrors } from '@/utils/apply-api-validation-errors'

export type ShippingMethodSubmitIntent = 'create' | 'create-another' | 'edit'

export const EMPTY_SHIPPING_METHOD_FORM_VALUES: ShippingMethodFormValues = {
  countryId: null,
  code: '',
  name: { ar: '', en: '' },
  etaLabel: { ar: '', en: '' },
  price: '0',
  isPickup: false,
  freeWithFreeShippingProducts: false,
  isActive: true,
  sortOrder: null,
}

type Props = {
  mode: 'create' | 'edit'
  formId: string
  initialValues: ShippingMethodFormValues
  resetValuesKey: string | number
  isSubmitting: boolean
  onFormStateChange: (state: { isDirty: boolean; isValid: boolean }) => void
  onSubmit: (
    values: ShippingMethodFormValues,
    intent: ShippingMethodSubmitIntent,
    methods: UseFormReturn<ShippingMethodFormValues>
  ) => void | Promise<void>
}

function ShippingCountryField({ disabled, defaultToSelected }: { disabled: boolean; defaultToSelected: boolean }) {
  const { setValue, getValues } = useFormContext<ShippingMethodFormValues>()
  return (
    <CountryOwnershipField
      required
      disabled={disabled}
      defaultToSelected={defaultToSelected}
      onChange={() => setValue('price', getValues('isPickup') ? '0' : '', { shouldDirty: true, shouldValidate: true })}
    />
  )
}

function PricingFields({ isSubmitting }: { isSubmitting: boolean }) {
  const { t } = useTranslation()
  const { control, setValue } = useFormContext<ShippingMethodFormValues>()
  const isPickup = useWatch({ control, name: 'isPickup' })
  const countryId = useWatch({ control, name: 'countryId' })
  const countries = useDashboardCountryRecords()
  const currency = countries.data?.find((country) => country.id === countryId)?.currency

  return (
    <div className="grid items-start gap-5 sm:grid-cols-2">
      <div className="pt-8">
        <FormSwitch
          name="isPickup"
          label={t('shippingMethods.fields.isPickup')}
          disabled={isSubmitting}
          onChange={(enabled) => {
            if (enabled) setValue('price', '0', { shouldDirty: true, shouldValidate: true, shouldTouch: true })
          }}
        />
        <p className="mt-2 text-sm text-muted-foreground">{t('shippingMethods.form.pickupHelper')}</p>
      </div>
      <FormInput
        name="price"
        label={t('shippingMethods.fields.price')}
        type="text"
        inputMode="decimal"
        dir="ltr"
        disabled={isSubmitting || isPickup}
        required
      />
      {currency && (
        <p className="text-sm text-muted-foreground">
          {currency.code} · {currency.decimals}
        </p>
      )}
    </div>
  )
}

export function ShippingMethodForm({
  mode,
  formId,
  initialValues,
  resetValuesKey,
  isSubmitting,
  onFormStateChange,
  onSubmit,
}: Props) {
  const { t } = useTranslation()
  const schema = useMemo(
    () =>
      createShippingMethodSchema(mode, {
        required: t('shippingMethods.validation.required'),
        validNumber: t('shippingMethods.validation.validNumber'),
        nonNegative: t('shippingMethods.validation.nonNegative'),
        integer: t('shippingMethods.validation.integer'),
        pickupPriceZero: t('shippingMethods.validation.pickupPriceZero'),
      }),
    [mode, t]
  )

  const handleSubmit = async (
    values: ShippingMethodFormValues,
    methods: UseFormReturn<ShippingMethodFormValues>,
    event?: BaseSyntheticEvent
  ) => {
    const submitter = (event?.nativeEvent as SubmitEvent | undefined)?.submitter as HTMLElement | null
    const intent = (submitter?.dataset.submitIntent ?? 'create') as ShippingMethodSubmitIntent
    const normalized: ShippingMethodFormValues = {
      ...values,
      code: values.code.trim(),
      name: { ar: values.name.ar.trim(), en: values.name.en.trim() },
      etaLabel: { ar: values.etaLabel.ar.trim(), en: values.etaLabel.en.trim() },
    }
    try {
      await onSubmit(normalized, intent, methods)
    } catch (error) {
      applyApiValidationErrors(error, methods.setError, {
        country_id: 'countryId',
        code: 'code',
        'name.ar': 'name.ar',
        'name[ar]': 'name.ar',
        'name.en': 'name.en',
        'name[en]': 'name.en',
        'eta_label.ar': 'etaLabel.ar',
        'eta_label[ar]': 'etaLabel.ar',
        'eta_label.en': 'etaLabel.en',
        'eta_label[en]': 'etaLabel.en',
        price: 'price',
        is_pickup: 'isPickup',
        is_active: 'isActive',
        sort_order: 'sortOrder',
      })
    }
  }

  return (
    <FormWrapper<ShippingMethodFormValues>
      schema={schema}
      defaultValues={initialValues}
      resetValues={initialValues}
      resetValuesKey={resetValuesKey}
      formId={formId}
      className="space-y-6"
      submissionDisabled={isSubmitting}
      validationMode="onChange"
      onFormStateChange={onFormStateChange}
      onSubmit={handleSubmit}
    >
      <ShippingCountryField disabled={isSubmitting} defaultToSelected={mode === 'create'} />
      <section
        className="space-y-5 rounded-2xl border border-border bg-surface p-5"
        aria-labelledby="shipping-method-basic-title"
      >
        <h2 id="shipping-method-basic-title" className="font-semibold text-foreground">
          {t('shippingMethods.sections.basic')}
        </h2>
        <FormInput
          name="code"
          label={t('shippingMethods.fields.code')}
          dir="ltr"
          required
          autoFocus
          disabled={isSubmitting}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <ContentLanguageFields
            englishRequired={mode === 'create'}
            arabic={
              <FormInput
                name="name.ar"
                label={t('shippingMethods.fields.nameAr')}
                dir="rtl"
                required
                disabled={isSubmitting}
              />
            }
            english={
              <FormInput
                name="name.en"
                label={t('shippingMethods.fields.nameEn')}
                dir="ltr"
                required={mode === 'create'}
                disabled={isSubmitting}
              />
            }
          />
        </div>
      </section>

      <section
        className="space-y-5 rounded-2xl border border-border bg-surface p-5"
        aria-labelledby="shipping-method-duration-title"
      >
        <h2 id="shipping-method-duration-title" className="font-semibold text-foreground">
          {t('shippingMethods.sections.duration')}
        </h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <ContentLanguageFields
            englishRequired={mode === 'create'}
            arabic={
              <FormInput
                name="etaLabel.ar"
                label={t('shippingMethods.fields.etaLabelAr')}
                dir="rtl"
                required
                disabled={isSubmitting}
              />
            }
            english={
              <FormInput
                name="etaLabel.en"
                required={mode === 'create'}
                label={t('shippingMethods.fields.etaLabelEn')}
                dir="ltr"
                disabled={isSubmitting}
              />
            }
          />
        </div>
      </section>

      <section
        className="space-y-5 rounded-2xl border border-border bg-surface p-5"
        aria-labelledby="shipping-method-pricing-title"
      >
        <h2 id="shipping-method-pricing-title" className="font-semibold text-foreground">
          {t('shippingMethods.sections.pricing')}
        </h2>
        <PricingFields isSubmitting={isSubmitting} />
      </section>

      <section
        className="space-y-5 rounded-2xl border border-border bg-surface p-5"
        aria-labelledby="shipping-method-status-title"
      >
        <h2 id="shipping-method-status-title" className="font-semibold text-foreground">
          {t('shippingMethods.sections.status')}
        </h2>
        <div className="grid items-start gap-5 sm:grid-cols-2">
          <FormSortOrder
            name="sortOrder"
            label={t('shippingMethods.fields.sortOrder')}
            disabled={isSubmitting}
            required
          />
          <div className="pt-8">
            <FormCheckbox name="isActive" label={t('shippingMethods.fields.isActive')} disabled={isSubmitting} />
            <FormCheckbox
              name="freeWithFreeShippingProducts"
              label={t('shippingMethods.fields.freeWithFreeShippingProducts')}
              disabled={isSubmitting}
            />
          </div>
        </div>
      </section>
    </FormWrapper>
  )
}
