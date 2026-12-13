import type { BaseSyntheticEvent, ReactNode } from 'react'
import { useMemo } from 'react'
import { type UseFormReturn, useFormContext, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { ContentLanguageFields } from '@/modules/countries/ContentLanguageFields'
import { CountryOwnershipField } from '@/modules/countries/CountryOwnershipField'

import { FormWrapper } from '@/components/core/FormWrapper'
import { FormCheckbox } from '@/components/form/FormCheckbox'
import { FormInput } from '@/components/form/FormInput'
import { FormSelect } from '@/components/form/FormSelect'
import { FormSortOrder } from '@/components/form/FormSortOrder'
import { FormTextArea } from '@/components/form/FormTextArea'
import { FormImageUploader } from '@/components/form/image-upload'
import { EMPTY_IMAGE_UPLOAD_VALUE } from '@/components/form/image-upload'
import { AnimatedContent } from '@/components/shared/animation/AnimatedContent'
import { useCategories } from '@/modules/categories/hooks/useCategories'
import { createCategorySchema } from '@/modules/categories/schemas/category.schema'
import type { Category, CategoryFormValues } from '@/modules/categories/types/category.types'
import { applyApiValidationErrors } from '@/utils/apply-api-validation-errors'

export type CategorySubmitIntent = 'create' | 'create-another' | 'edit'

type CategoryFormProps = {
  formId: string
  mode: 'create' | 'edit'
  category?: Category
  isSubmitting: boolean
  onDirtyChange: (isDirty: boolean) => void
  onSubmit: (
    values: CategoryFormValues,
    intent: CategorySubmitIntent,
    methods: UseFormReturn<CategoryFormValues>
  ) => Promise<void>
}

export const EMPTY_CATEGORY_FORM_VALUES: CategoryFormValues = {
  countryId: null,
  parent_id: null,
  name: { ar: '', en: '' },
  description: { ar: '', en: '' },
  is_active: true,
  sort_order: 0,
  image: EMPTY_IMAGE_UPLOAD_VALUE,
}

function MainCategoryOnly({ children }: { children: ReactNode }) {
  const { control } = useFormContext<CategoryFormValues>()
  const isSubcategory = useWatch({ control, name: 'parent_id' }) !== null

  return isSubcategory ? null : <AnimatedContent animationKey="main-category-field">{children}</AnimatedContent>
}

function CategoryCountryField({ disabled, defaultToSelected }: { disabled: boolean; defaultToSelected: boolean }) {
  const { setValue } = useFormContext<CategoryFormValues>()
  return (
    <CountryOwnershipField
      disabled={disabled}
      defaultToSelected={defaultToSelected}
      onChange={() => setValue('parent_id', null, { shouldDirty: true, shouldValidate: true })}
    />
  )
}

function CategoryParentField({
  category,
  categories,
  query,
  disabled,
  language,
}: {
  category?: Category
  categories: Category[]
  query: ReturnType<typeof useCategories>
  disabled: boolean
  language: 'ar' | 'en'
}) {
  const { t } = useTranslation()
  const { control } = useFormContext<CategoryFormValues>()
  const countryId = useWatch({ control, name: 'countryId' }) ?? null
  const selectable = categories.filter(
    (item) => item.id !== category?.id && (item.country_id ?? null) === countryId && item.parent_id === null
  )
  const currentParentLoaded = selectable.some((item) => item.id === category?.parent_id)
  const options = [
    { value: 'root', label: t('categories.parent.root') },
    ...selectable.map((item) => ({ value: String(item.id), label: item.name[language] || item.name.ar })),
    ...((category?.country_id ?? null) === countryId &&
    category?.parent_id !== null &&
    category?.parent_id !== undefined &&
    !currentParentLoaded
      ? [{ value: String(category.parent_id), label: t('categories.parent.idFallback', { id: category.parent_id }) }]
      : []),
  ]
  return (
    <FormSelect
      name="parent_id"
      label={t('categories.fields.parent')}
      data={options}
      valueKey="value"
      labelKey="label"
      serializeValue={(value) => (value === null || value === undefined ? 'root' : String(value))}
      deserializeValue={(value) => (value === 'root' || value === '' ? null : Number(value))}
      disabled={disabled}
      isLoading={query.isLoading}
      isFetchingNextPage={query.isFetchingNextPage}
      hasNextPage={query.hasNextPage}
      onLoadMore={query.fetchNextPage}
      isError={query.isError || query.isFetchNextPageError}
      isRetrying={query.isFetching}
      onRetry={query.isFetchNextPageError ? query.fetchNextPage : () => query.refetch()}
      emptyMessage={t('categories.parent.empty')}
      loadingMessage={t('categories.parent.loading')}
      loadMoreMessage={t('categories.parent.loadMore')}
      errorMessage={t('categories.parent.error')}
      retryLabel={t('categories.parent.retry')}
    />
  )
}

export function CategoryForm({ formId, mode, category, isSubmitting, onDirtyChange, onSubmit }: CategoryFormProps) {
  const { t, i18n } = useTranslation()
  const categoriesQuery = useCategories(undefined, true)
  const categories = useMemo(
    () => categoriesQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [categoriesQuery.data]
  )
  const language = i18n.language.startsWith('ar') ? 'ar' : 'en'
  const schema = useMemo(
    () =>
      createCategorySchema(mode, Boolean(category?.image_url), {
        nameArRequired: t('categories.validation.nameArRequired'),
        nameEnRequired: t('categories.validation.nameEnRequired'),
        sortRequired: t('categories.validation.sortRequired'),
        sortInteger: t('categories.validation.sortInteger'),
        sortNonNegative: t('categories.validation.sortNonNegative'),
        imageRequired: t('categories.validation.imageRequired'),
      }),
    [category?.image_url, mode, t]
  )
  const resetValues = useMemo<CategoryFormValues>(
    () =>
      category
        ? {
            countryId: category.country_id ?? null,
            parent_id: category.parent_id,
            name: { ...category.name },
            description: category.description ? { ...category.description } : { ar: '', en: '' },
            is_active: category.is_active,
            sort_order: category.sort_order,
            image: { files: [], removedExistingIds: [] },
          }
        : EMPTY_CATEGORY_FORM_VALUES,
    [category]
  )

  const handleSubmit = async (
    values: CategoryFormValues,
    methods: UseFormReturn<CategoryFormValues>,
    event?: BaseSyntheticEvent
  ) => {
    const submitter = (event?.nativeEvent as SubmitEvent | undefined)?.submitter as HTMLButtonElement | null
    const intent = (submitter?.dataset.submitIntent ?? mode) as CategorySubmitIntent
    const normalized: CategoryFormValues = {
      ...values,
      name: { ar: values.name.ar.trim(), en: values.name.en.trim() },
      description: { ar: values.description.ar.trim(), en: values.description.en.trim() },
    }
    try {
      await onSubmit(normalized, intent, methods)
    } catch (error) {
      applyApiValidationErrors(error, methods.setError, {
        country_id: 'countryId',
        'name[ar]': 'name.ar',
        'name[en]': 'name.en',
        'description[ar]': 'description.ar',
        'description[en]': 'description.en',
        parent_id: 'parent_id',
        sort_order: 'sort_order',
        image: 'image',
      })
    }
  }

  return (
    <FormWrapper<CategoryFormValues>
      schema={schema}
      defaultValues={resetValues}
      resetValues={resetValues}
      resetValuesKey={category?.id ?? 'create'}
      formId={formId}
      className="space-y-7"
      submissionDisabled={isSubmitting}
      onFormStateChange={({ isDirty }) => onDirtyChange(isDirty)}
      onSubmit={handleSubmit}
    >
      <CategoryCountryField disabled={isSubmitting} defaultToSelected={mode === 'create'} />
      <ContentLanguageFields
        shared
        arabic={<FormInput name="name.ar" label={t('categories.fields.nameAr')} dir="rtl" required autoFocus />}
        english={<FormInput name="name.en" label={t('categories.fields.nameEn')} dir="ltr" />}
      />
      <CategoryParentField
        category={category}
        categories={categories}
        query={categoriesQuery}
        disabled={isSubmitting}
        language={language}
      />
      <MainCategoryOnly>
        <FormImageUploader<CategoryFormValues>
          name="image"
          label={t('categories.fields.image')}
          mode="single"
          accept="image/*"
          existingImages={
            category?.image_url
              ? [{ id: category.id, url: category.image_url, alt: category.name[language] || category.name.ar }]
              : []
          }
          allowExistingRemoval={false}
          previewFit="contain"
          disabled={isSubmitting}
          required
        />
      </MainCategoryOnly>

      <MainCategoryOnly>
        <ContentLanguageFields
          shared
          arabic={<FormTextArea name="description.ar" label={t('categories.fields.descriptionAr')} dir="rtl" />}
          english={<FormTextArea name="description.en" label={t('categories.fields.descriptionEn')} dir="ltr" />}
        />
      </MainCategoryOnly>

      <div className="grid items-start gap-5">
        <FormSortOrder
          name="sort_order"
          label={t('categories.fields.sortOrder')}
          min={0}
          disabled={isSubmitting}
          required
        />
        <div className="pt-8">
          <FormCheckbox name="is_active" label={t('categories.fields.active')} disabled={isSubmitting} />
        </div>
      </div>
    </FormWrapper>
  )
}
