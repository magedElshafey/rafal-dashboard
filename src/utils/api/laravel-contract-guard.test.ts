import { describe, expect, it } from 'vitest'
import { assertSupportedLaravelRequest } from './laravel-contract-guard'

describe('Laravel EPIC-12 unavailable routes', () => {
  it.each([
    ['get', '/dashboard/countries/AE/launch-checklist'],
    ['post', '/dashboard/countries/AE/launch'],
    ['put', '/dashboard/products/7/country-sale-price'],
    ['get', '/dashboard/products/7/seo'],
    ['post', '/dashboard/banners/7/copy'],
    ['get', '/dashboard/translations/missing?page=1'],
    ['put', '/dashboard/announcement'],
  ])('blocks %s %s before transport', (method, url) => {
    expect(() => assertSupportedLaravelRequest(url, method)).toThrow('unavailable')
  })

  it.each([
    ['get', '/dashboard/countries'],
    ['get', '/dashboard/countries/3'],
    ['put', '/dashboard/products/7'],
    ['get', '/dashboard/about-us'],
    ['post', '/dashboard/about-us'],
    ['get', '/dashboard/orders'],
    ['get', '/dashboard/orders/7'],
    ['patch', '/dashboard/orders/7/status'],
    ['put', '/dashboard/products/43/variants/68/stocks/6'],
    ['delete', '/dashboard/products/43/variants/68/stocks/6'],
  ])('allows documented %s %s', (method, url) => {
    expect(() => assertSupportedLaravelRequest(url, method)).not.toThrow()
  })
})
