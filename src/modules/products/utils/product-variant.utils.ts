import type {
  ProductVariant,
  ProductVariantCreatePayload,
  ProductVariantFormValues,
  ProductVariantUpdatePayload,
  VariantAttributes,
  VariantAttributeRow,
} from '@/modules/products/types/product-variant.types'

export type VariantAttributesPresentation = { kind: 'empty' } | { kind: 'flat'; entries: Array<[string, string]> }

export function getVariantAttributesPresentation(attributes: VariantAttributes): VariantAttributesPresentation {
  const entries = Object.entries(attributes)
  if (entries.length === 0) return { kind: 'empty' }
  return { kind: 'flat', entries }
}

const DANGEROUS_VARIANT_ATTRIBUTE_KEYS = new Set(['__proto__', 'prototype', 'constructor'])

export function isDangerousVariantAttributeKey(key: string) {
  return DANGEROUS_VARIANT_ATTRIBUTE_KEYS.has(key.normalize('NFKC').trim().toLowerCase())
}

export function hasNewVariantAttributeKeyCollision(rows: VariantAttributeRow[]) {
  const seen = new Set<string>()
  for (const row of rows) {
    if (!row.key.trim()) continue
    if (seen.has(row.key)) return true
    seen.add(row.key)
  }
  return false
}

export function isSixDigitHexColor(value: string) {
  return /^#[0-9a-f]{6}$/i.test(value)
}

export function humanizeVariantAttributeKey(key: string) {
  return key
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

export function normalizeVariantAttributeRows(rows: VariantAttributeRow[]) {
  if (hasNewVariantAttributeKeyCollision(rows)) throw new Error('Variant attribute keys must be unique')
  const attributes: Record<string, string> = {}
  rows.forEach((row) => {
    const key = row.key
    const isUnchangedPersisted = row.isPersisted && row.originalValue !== undefined && row.value === row.originalValue
    const value = isUnchangedPersisted ? row.value : row.value.trim()
    if (!key.trim() && !value) return
    if (!key.trim() || !value) throw new Error('Variant attributes require both a key and value')
    if (isDangerousVariantAttributeKey(row.key)) throw new Error('Variant attribute key is unsafe')
    if (Object.prototype.hasOwnProperty.call(attributes, key)) throw new Error('Variant attribute keys must be unique')
    attributes[key] = key === 'color' && isSixDigitHexColor(value) ? value.toUpperCase() : value
  })
  return attributes
}

export function buildProductVariantCreatePayload(values: ProductVariantFormValues): ProductVariantCreatePayload {
  return {
    ...(values.prices?.length ? { prices: values.prices } : {}),
    sku: values.sku.trim(),
    attributes: normalizeVariantAttributeRows(values.attributes),
    isActive: values.isActive,
    images: values.images.files,
  }
}

export function productVariantToFormValues(variant: ProductVariant): ProductVariantFormValues {
  const presentation = getVariantAttributesPresentation(variant.attributes)
  return {
    prices: variant.prices ?? [],
    sku: variant.sku,
    attributes:
      presentation.kind === 'flat'
        ? presentation.entries.map(([key, value]) => ({
            key,
            value,
            isPersisted: true,
            originalKey: key,
            originalValue: value,
          }))
        : [{ key: '', value: '' }],
    priceOverride: variant.priceOverride,
    isActive: variant.isActive,
    images: { files: [], removedExistingIds: [] },
  }
}

export function buildProductVariantUpdatePayload(
  values: ProductVariantFormValues,
  original: ProductVariant
): ProductVariantUpdatePayload {
  const payload: ProductVariantUpdatePayload = {}
  if (JSON.stringify(values.prices ?? []) !== JSON.stringify(original.prices ?? []))
    payload.prices = values.prices ?? []
  const sku = values.sku.trim()
  if (sku !== original.sku) payload.sku = sku
  if (values.isActive !== original.isActive) payload.isActive = values.isActive
  if (values.images.files.length > 0) payload.images = [...values.images.files]

  const current = getVariantAttributesPresentation(original.attributes)
  const currentFlat = current.kind === 'flat' ? Object.fromEntries(current.entries) : {}
  if (hasNewVariantAttributeKeyCollision(values.attributes)) {
    throw new Error('Variant attribute keys must be unique')
  }
  const attributes: VariantAttributes = {}
  values.attributes.forEach((row) => {
    const key = row.key
    const originalValue = row.isPersisted ? (row.originalValue ?? currentFlat[key]) : undefined
    const isUnchangedPersisted = row.isPersisted && originalValue !== undefined && row.value === originalValue
    const value = isUnchangedPersisted ? row.value : row.value.trim()
    if (!key.trim() && !value) return
    if (!key.trim() || !value) throw new Error('Variant attributes require both a key and value')
    if (isDangerousVariantAttributeKey(row.key)) throw new Error('Variant attribute key is unsafe')
    if (Object.prototype.hasOwnProperty.call(attributes, key)) throw new Error('Variant attribute keys must be unique')
    attributes[key] =
      !isUnchangedPersisted && key === 'color' && isSixDigitHexColor(value) ? value.toUpperCase() : value
  })
  const currentKeys = Object.keys(currentFlat)
  const nextKeys = Object.keys(attributes)
  const attributesChanged =
    currentKeys.length !== nextKeys.length ||
    nextKeys.some(
      (key) => !Object.prototype.hasOwnProperty.call(currentFlat, key) || currentFlat[key] !== attributes[key]
    )
  if (attributesChanged) payload.attributes = attributes
  return payload
}
