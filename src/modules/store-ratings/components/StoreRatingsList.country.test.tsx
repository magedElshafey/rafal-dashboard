import { afterEach, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useAuth } from '@/store/auth'
import { normalizeStoreRating } from '../api/store-ratings.service'
import { rawStoreRating } from '../test/store-rating.fixtures'
import { StoreRatingsList } from './StoreRatingsList'
import type { Country } from '@/modules/countries/country-contract'
const ae: Country = {
  code: 'AE',
  name: { ar: 'الإمارات', en: 'UAE' },
  currency: 'AED',
  currency_decimals: 2,
  dial_code: '+971',
  status: 'live',
  is_main: false,
  vat_rate: 5,
  languages: ['ar', 'en'],
}
afterEach(() => useAuth.setState({ countryProfile: null }))
it.each(['AE', 'SA', undefined])('links only the authorized historical order country: %s', (code) => {
  useAuth.setState({
    countryProfile: {
      country_access: { mode: 'specific', country_codes: ['AE'] },
      assigned_countries: [ae],
      default_country_code: 'AE',
    },
  })
  const rating = normalizeStoreRating({ ...rawStoreRating, order: { ...rawStoreRating.order, country_code: code } })
  render(
    <MemoryRouter>
      <StoreRatingsList ratings={[rating]} onModerate={vi.fn()} />
    </MemoryRouter>
  )
  const links = screen.queryAllByRole('link')
  if (code === 'AE') {
    expect(links.length).toBeGreaterThan(0)
    for (const link of links) expect(link).toHaveAttribute('href', '/dashboard/orders/47?country=ae')
  } else expect(links).toHaveLength(0)
})
