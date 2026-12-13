import { createContext, useContext } from 'react'
import { matchPath, useLocation } from 'react-router-dom'
import { Routes } from '@/routes/routes'
import type { Country } from './country-contract'

export const DashboardCountry = createContext<Country | null>(null)
export const useDashboardCountry = () => useContext(DashboardCountry)

export function withCountry(search: string, code: string) {
  const params = new URLSearchParams(search)
  params.set('country', code.toLowerCase())
  return '?' + params.toString()
}

export function useCountryLink(pathname: string) {
  const { search } = useLocation()
  const code = new URLSearchParams(search).get('country')
  return code === null ? pathname : pathname + withCountry('', code)
}

export function allowsDashboardRoute(pathname: string, code: string) {
  if (code === 'SA') return true
  return [
    Routes.dashboard,
    Routes.countries,
    Routes.countryDetail,
    Routes.translations,
    Routes.announcement,
    Routes.banners,
    Routes.staticPages,
    Routes.staticPageNew,
    Routes.staticPageEdit,
    Routes.coupons,
    Routes.returnRequests,
    Routes.returnRequestDetail,
    Routes.reviews,
    Routes.storeRatings,
    Routes.contactMessages,
    Routes.contactMessageDetail,
    Routes.products,
    Routes.productDetail,
    Routes.productNew,
    Routes.productEdit,
    Routes.loyaltySettings,
    Routes.affiliates,
    Routes.affiliateDetail,
    Routes.affiliateSettings,
    Routes.affiliatePayouts,
    Routes.affiliatePayoutDetail,
    Routes.aboutUs,
    Routes.settings,
    Routes.regions,
    Routes.cities,
    Routes.warehouses,
    Routes.inventory,
    Routes.warehouseInventory,
    Routes.shippingMethods,
    Routes.orders,
    Routes.orderDetail,
    Routes.admins,
    Routes.roles,
    Routes.customers,
    Routes.customerDetail,
    Routes.categories,
    Routes.categoryNew,
    Routes.categoryDetail,
    Routes.categoryEdit,
    Routes.blogs,
    Routes.blogCategories,
    Routes.blogPosts,
    Routes.legacyBlogCategories,
    Routes.legacyBlogPosts,
  ].some((path) => matchPath(path, pathname))
}

export function isOperationalCountryRoute(pathname: string) {
  return [
    Routes.loyaltySettings,
    Routes.affiliates,
    Routes.affiliateDetail,
    Routes.affiliateSettings,
    Routes.affiliatePayouts,
    Routes.affiliatePayoutDetail,
    Routes.aboutUs,
    Routes.settings,
    Routes.regions,
    Routes.cities,
    Routes.warehouses,
    Routes.inventory,
    Routes.warehouseInventory,
    Routes.shippingMethods,
    Routes.products,
    Routes.productDetail,
    Routes.productNew,
    Routes.productEdit,
    Routes.banners,
    Routes.staticPages,
    Routes.staticPageNew,
    Routes.staticPageEdit,
    Routes.coupons,
    Routes.returnRequests,
    Routes.returnRequestDetail,
    Routes.translations,
    Routes.announcement,
    Routes.contactMessages,
    Routes.contactMessageDetail,
  ].some((pattern) => matchPath(pattern, pathname))
}
