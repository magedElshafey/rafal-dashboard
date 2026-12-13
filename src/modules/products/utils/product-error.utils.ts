import { isAxiosError } from 'axios'

export class ProductLoyaltyUpdateUnconfirmedError extends Error {
  constructor() {
    super('Product loyalty update could not be confirmed')
    this.name = 'ProductLoyaltyUpdateUnconfirmedError'
  }
}

export function isProductVariantDeleteConflict(error: unknown) {
  if (!isAxiosError(error)) return false
  const message = error.response?.data?.message
  if (typeof message !== 'string') return false
  return (
    message.toLowerCase().includes('still has variants') ||
    (error.response?.status === 409 && message.includes('لا يمكن حذف المنتج لأنه ما زال يحتوي على خيارات'))
  )
}
