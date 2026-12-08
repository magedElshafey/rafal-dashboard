import { useMemo, useRef } from 'react'
import { LoaderCircle } from 'lucide-react'
import type { Path, UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { FormWrapper } from '@/components/core/FormWrapper'
import { Button } from '@/components/ui/button'
import { ProductCreateVariantsFields } from '@/modules/products/components/ProductCreateVariantsFields'
import { ProductFormSections } from '@/modules/products/components/ProductFormSections'
import { createProductCreateSchema } from '@/modules/products/schemas/product-create.schema'
import type { ProductCreateFormValues, ProductCreatePayload } from '@/modules/products/types/product.types'
import {
  buildProductCreatePayload,
  createEmptyProductCreateFormValues,
} from '@/modules/products/utils/product-create.utils'
import { Routes } from '@/routes/routes'
import { applyApiValidationErrors } from '@/utils/apply-api-validation-errors'
import { useDashboardCountry, useCountryLink } from '@/modules/countries/dashboard-country'
import { AvailabilityControls, selectedAvailability, type AvailabilityFields } from './ProductCountryMarkets'

type ProductCreateFormProps = {
  isSubmitting: boolean
  onSubmit: (payload: ProductCreatePayload) => Promise<unknown>
}

export const EMPTY_PRODUCT_CREATE_FORM_VALUES = createEmptyProductCreateFormValues()

export const PRODUCT_CREATE_API_FIELD_ALIASES = {
  earns_loyalty_points: 'earnsLoyaltyPoints',
  category_id: 'categoryId',
  sku: 'sku',
  'name.ar': 'name.ar',
  'name.en': 'name.en',
  'description.ar': 'description.ar',
  'description.en': 'description.en',
  base_price: 'basePrice',
  discount_percentage: 'discountPercentage',
  discount_end_at: 'discountEndAt',
  is_personalizable: 'isPersonalizable',
  personalization_max_length: 'personalizationMaxLength',
  personalization_fee: 'personalizationFee',
  personalization_languages: 'personalizationLanguages',
  'personalization_languages.*': 'personalizationLanguages',
  max_cart_item_quantity: 'maxCartItemQuantity',
  is_new_arrival: 'isNewArrival',
  is_active: 'isActive',
  sort_order: 'sortOrder',
  images: 'images',
  'images.*': 'images',
} as const

function buildProductCreateApiFieldAliases(values: ProductCreateFormValues) {
  const aliases: Record<string, Path<ProductCreateFormValues>> = { ...PRODUCT_CREATE_API_FIELD_ALIASES }
  values.variants.forEach((variant, variantIndex) => {
    aliases[`variants.${variantIndex}.price_override`] = `variants.${variantIndex}.priceOverride`
    aliases[`variants.${variantIndex}.is_active`] = `variants.${variantIndex}.isActive`
    variant.attributes.forEach((attribute, attributeIndex) => {
      const key = attribute.key
      if (key) {
        aliases[`variants.${variantIndex}.attributes.${key}`] =
          `variants.${variantIndex}.attributes.${attributeIndex}.value`
      }
    })
    variant.stocks.forEach((_stock, stockIndex) => {
      aliases[`variants.${variantIndex}.stocks.${stockIndex}.warehouse_id`] =
        `variants.${variantIndex}.stocks.${stockIndex}.warehouseId`
    })
  })
  return aliases
}

export function ProductCreateForm({ isSubmitting, onSubmit }: ProductCreateFormProps) {
  const { t } = useTranslation()
  const managed = Boolean(useDashboardCountry())
  const back = useCountryLink(Routes.products)
  const submissionLockRef = useRef(false)
  const schema = useMemo(
    () =>
      createProductCreateSchema({
        required: t('products.validation.required'),
        validNumber: t('products.validation.validNumber'),
        nonNegative: t('products.validation.nonNegative'),
        integer: t('products.validation.integer'),
        minimumOne: t('products.validation.minimumOne'),
        discountRange: t('products.validation.discountRange'),
        maxLength: t('products.validation.maxLength'),
        dateInvalid: t('products.validation.dateInvalid'),
        personalizationLanguagesRequired: t('products.validation.personalizationLanguagesRequired'),
        imageType: t('products.validation.imageType'),
        imageSize: t('products.validation.imageSize'),
        imageRequired: t('products.validation.imageRequired'),
        variantRequired: t('products.validation.variantRequired'),
        duplicateVariantSku: t('products.validation.duplicateVariantSku'),
        attributeIncomplete: t('products.variants.validation.attributeIncomplete'),
        attributeDuplicate: t('products.variants.validation.attributeDuplicate'),
        attributeInvalidKey: t('products.variants.validation.attributeInvalidKey'),
        attributeInvalidColor: t('products.variants.validation.attributeInvalidColor'),
        duplicateWarehouse: t('products.validation.duplicateWarehouse'),
      }, managed),
    [t, managed]
  )

  const handleSubmit = async (values: ProductCreateFormValues & AvailabilityFields, methods: UseFormReturn<ProductCreateFormValues & AvailabilityFields>) => {
    if (submissionLockRef.current) return
    submissionLockRef.current = true
    try {
      const availability = managed ? selectedAvailability(values) : undefined
      if (availability === null) {
        methods.setError('countryCodes', { message: t('products.markets.required') })
        return
      }
      await onSubmit(buildProductCreatePayload(values, availability))
    } catch (error) {
      applyApiValidationErrors(error, methods.setError, { ...buildProductCreateApiFieldAliases(values), 'availability.country_codes': 'countryCodes', 'availability.country_codes.*': 'countryCodes' })
    } finally {
      submissionLockRef.current = false
    }
  }

  return (
    <FormWrapper<ProductCreateFormValues & AvailabilityFields>
      schema={schema}
      defaultValues={{ ...EMPTY_PRODUCT_CREATE_FORM_VALUES, allCountries: true, countryCodes: [] }}
      submissionDisabled={isSubmitting}
      onSubmit={handleSubmit}
      className="space-y-5"
    >
      <ProductFormSections isSubmitting={isSubmitting} requireImages />
      {managed && <section className="space-y-4 rounded-xl border bg-card p-5">
        <h2 className="font-semibold">{t('products.markets.title')}</h2>
        <AvailabilityControls disabled={isSubmitting} />
      </section>}
      <ProductCreateVariantsFields />
      <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
        <Button asChild variant="outline" size="lg">
          <Link to={back}>{t('products.actions.cancel')}</Link>
        </Button>
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
          {isSubmitting ? t('products.actions.creating') : t('products.actions.create')}
        </Button>
      </div>
    </FormWrapper>
  )
}
