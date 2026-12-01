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
  return typeof message === 'string' && message.toLowerCase().includes('still has variants')
}
