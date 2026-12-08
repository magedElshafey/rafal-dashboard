import { z } from 'zod'
import { $http } from '@/utils/http'
const localized = z.object({ ar: z.string(), en: z.string() })
export const productSeoSchema = z.object({ meta_title: localized, meta_description: localized })
export type ProductSeo = z.infer<typeof productSeoSchema>
const envelope = z.object({
  success: z.literal(true),
  data: productSeoSchema.extend({ product_id: z.number().int().positive() }),
})
function parse(value: unknown, id: number) {
  const result = envelope.parse(value).data
  if (result.product_id !== id) throw new Error('Product identity mismatch')
  return productSeoSchema.parse(result)
}
const options = { suppressErrorNotification: true, suppressSuccessNotification: true }
const path = (id: number) => `/dashboard/products/${z.number().int().positive().parse(id)}/seo`
export const productSeoService = {
  async get(id: number, signal?: AbortSignal) {
    const { data } = await $http.get({ ...options, url: path(id), signal })
    return parse(data, id)
  },
  async update(id: number, value: ProductSeo) {
    const { data } = await $http.put({ ...options, url: path(id), data: productSeoSchema.parse(value) })
    return parse(data, id)
  },
}
