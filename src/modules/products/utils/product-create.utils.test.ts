import { expect, it } from 'vitest'
import { buildProductCreatePayload, createEmptyProductCreateFormValues } from './product-create.utils'

it('keeps an absent product-specific quantity limit absent through the Create builder', () => {
  const values = { ...createEmptyProductCreateFormValues(), categoryId: 1 }
  expect(buildProductCreatePayload(values).maxCartItemQuantity).toBeNull()
})
