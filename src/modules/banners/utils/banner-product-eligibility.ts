import type { ProductDetail } from '@/modules/products/types/product.types'
import type { LaravelCountry } from '@/modules/countries/laravel-countries.service'

export function bannerProductWarning(
  productId: number,
  ownerId: number | null,
  product: Pick<ProductDetail, 'id' | 'isActive' | 'prices'> | undefined,
  countries: LaravelCountry[] | undefined
) {
  if (product?.id !== productId) return { key: 'banners.destination.unverified' }
  if (product.isActive === false) return { key: 'banners.destination.inactiveProduct' }
  const markets = countries?.filter((country) => (ownerId === null ? country.is_active : country.id === ownerId))
  if (!product.prices || !markets?.length) return { key: 'banners.destination.unverified' }
  const priced = new Set(product.prices.map((row) => row.country_id))
  const missing = markets.filter((country) => !priced.has(country.id))
  if (missing.length)
    return { key: 'banners.destination.missingPrices', markets: missing.map((country) => country.code).join(', ') }
}
