import { useEffect, useMemo, useRef, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import type { FieldNamesMarkedBoolean, UseFormReturn } from 'react-hook-form'
import { useFormContext, useFormState } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

import { FormWrapper } from '@/components/core/FormWrapper'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { ProductFormSections } from '@/modules/products/components/ProductFormSections'
import { createProductFormSchema } from '@/modules/products/schemas/product-create.schema'
import type { ProductDetail, ProductFormValues, ProductUpdatePayload } from '@/modules/products/types/product.types'
import { buildProductUpdatePayload, productDetailToFormValues } from '@/modules/products/utils/product-edit.utils'
import { PRODUCT_CREATE_API_FIELD_ALIASES } from '@/modules/products/components/ProductCreateForm'
import { Routes } from '@/routes/routes'
import { applyApiValidationErrors } from '@/utils/apply-api-validation-errors'
import { useCountryLink } from '@/modules/countries/dashboard-country'
import { ProductPriceFields, useProductPriceCountries } from './ProductPriceFields'
import { priceRowsChanged, productPricesToWrite, validatePriceRows } from '../utils/product-pricing'

type Props = {
  product: ProductDetail
  isSubmitting: boolean
  onSubmit: (payload: ProductUpdatePayload) => Promise<ProductDetail>
  onDeleteImage: (imageId: number) => Promise<unknown>
  deletingImageId: number | null
}

function ProductDirtyFieldsTracker({
  onChange,
}: {
  onChange: (dirtyFields: Readonly<FieldNamesMarkedBoolean<ProductFormValues>>) => void
}) {
  const { control } = useFormContext<ProductFormValues>()
  const { dirtyFields } = useFormState({ control })
  useEffect(() => {
    onChange(dirtyFields)
  }, [dirtyFields, onChange])
  return null
}

export function ProductEditForm({ product, isSubmitting, onSubmit, onDeleteImage, deletingImageId }: Props) {
  const { t } = useTranslation()
  const countries = useProductPriceCountries()
  const back = useCountryLink(Routes.products)
  const lock = useRef(false)
  const saveButton = useRef<HTMLButtonElement>(null)
  const [replacement, setReplacement] = useState<{ count: number; decide: (confirmed: boolean) => void } | null>(null)
  const dirtyFieldsRef = useRef<Readonly<FieldNamesMarkedBoolean<ProductFormValues>>>({})
  const [state, setState] = useState({ isDirty: false, isValid: true })
  const initialValues = useRef(productDetailToFormValues(product)).current
  const schema = useMemo(
    () =>
      createProductFormSchema(
        {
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
        },
        { allowMissingCartItemQuantity: initialValues.maxCartItemQuantity === null, managed: true }
      ),
    [t, initialValues.maxCartItemQuantity]
  )

  const handleSubmit = async (values: ProductFormValues, methods: UseFormReturn<ProductFormValues>) => {
    if (lock.current) return
    lock.current = true
    try {
      const payload = buildProductUpdatePayload(values, dirtyFieldsRef.current)
      let prices
      try {
        prices = productPricesToWrite(values.prices ?? [], product.prices ?? [])
      } catch {
        methods.setError('prices', { message: t('products.pricing.invalid') })
        return
      }
      if (priceRowsChanged(product.prices ?? [], prices)) {
        if (prices.length && !countries.data) {
          methods.setError('prices', { message: t('products.pricing.invalid') })
          return
        }
        try {
          validatePriceRows(prices, countries.data ?? [], 'product')
        } catch {
          methods.setError('prices', { message: t('products.pricing.invalid') })
          return
        }
        payload.prices = prices
      }
      if (payload.prices?.length === 0 && payload.images?.length) {
        methods.setError('prices', { message: t('products.pricing.clearWithImages') })
        return
      }
      const count = payload.images?.length ?? 0
      if (product.images.length && count) {
        const confirmed = await new Promise<boolean>((decide) => setReplacement({ count, decide }))
        setReplacement(null)
        if (!confirmed) return
      }
      const updated = await onSubmit(payload)
      methods.reset(productDetailToFormValues(updated))
    } catch (error) {
      applyApiValidationErrors(error, methods.setError, PRODUCT_CREATE_API_FIELD_ALIASES)
    } finally {
      lock.current = false
    }
  }

  return (
    <FormWrapper<ProductFormValues>
      schema={schema}
      defaultValues={initialValues}
      validationMode="onChange"
      submissionDisabled={isSubmitting}
      onFormStateChange={setState}
      onSubmit={handleSubmit}
      className="space-y-5"
    >
      <ProductDirtyFieldsTracker onChange={(dirtyFields) => (dirtyFieldsRef.current = dirtyFields)} />
      <ProductFormSections
        loyaltyEligibilityAvailable={typeof product.earnsLoyaltyPoints === 'boolean'}
        isSubmitting={isSubmitting}
        existingImages={product.images}
        onDeleteExistingImage={onDeleteImage}
        deletingExistingImageId={deletingImageId}
      />
      <ProductPriceFields kind="product" disabled={isSubmitting} />
      <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
        <Button asChild variant="outline" size="lg">
          <Link to={back}>{t('products.actions.cancel')}</Link>
        </Button>
        <Button ref={saveButton} type="submit" size="lg" disabled={isSubmitting || !state.isDirty || !state.isValid}>
          {isSubmitting ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
          {isSubmitting ? t('products.actions.saving') : t('products.actions.save')}
        </Button>
      </div>
      <AlertDialog
        open={!!replacement}
        onOpenChange={(open) => {
          if (!open) replacement?.decide(false)
        }}
      >
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            saveButton.current?.focus()
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{t('products.edit.replaceTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('products.edit.replaceDescription', { existing: product.images.length, selected: replacement?.count })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel type="button">{t('products.actions.cancel')}</AlertDialogCancel>
            <AlertDialogAction type="button" onClick={() => replacement?.decide(true)}>
              {t('products.edit.replaceAction')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </FormWrapper>
  )
}
