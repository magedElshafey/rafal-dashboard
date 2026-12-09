import { BlogRedirect } from '@/modules/blogs/components/BlogRedirect'
import { lazy } from 'react'
import type { RouteObject } from 'react-router'
import { Navigate, Outlet } from 'react-router-dom'

import { RequireAuth } from '@/modules/auth/guards/RequireAuth'
import {
  isAffiliateFeatureEnabled,
  isAffiliatePayoutFeatureEnabled,
} from '@/modules/affiliates/config/affiliate-feature'
import { DashboardShell } from '@/modules/dashboard/layout/DashboardShell'
import { DashboardCountryBoundary } from '@/modules/countries/DashboardCountryBoundary'
import { Routes } from '@/routes/routes'

const BlogCategoriesPage = lazy(() => import('@/modules/blogs/pages/BlogCategoriesPage'))
const BlogPostsPage = lazy(() => import('@/modules/blogs/pages/BlogPostsPage'))
const DashboardPage = lazy(() => import('@/modules/dashboard/pages/DashboardPage'))
const OrdersPage = lazy(() => import('@/modules/orders/pages/OrdersPage'))
const OrderDetailPage = lazy(() => import('@/modules/orders/pages/OrderDetailPage'))
const ReturnRequestsPage = lazy(() => import('@/modules/return-requests/pages/NegotiatedReturnsPage'))
const ContactMessagesPage = lazy(() => import('@/modules/contact-messages/pages/ContactMessagesPage'))
const ContactMessageDetailPage = lazy(() => import('@/modules/contact-messages/pages/ContactMessageDetailPage'))
const ReturnRequestDetailPage = lazy(() => import('@/modules/return-requests/pages/NegotiatedReturnDetailPage'))
const RolesPage = lazy(() => import('@/modules/roles/pages/RolesPage'))
const AdminsPage = lazy(() => import('@/modules/admins/pages/AdminsPage'))
const BannersPage = lazy(() => import('@/modules/banners/pages/BannersPage'))
const CategoriesPage = lazy(() => import('@/modules/categories/pages/CategoriesPage'))
const CategoryDetailsPage = lazy(() => import('@/modules/categories/pages/CategoryDetailsPage'))
const WarehousesPage = lazy(() => import('@/modules/warehouses/pages/WarehousesPage'))
const InventoryPage = lazy(() => import('@/modules/inventory/pages/InventoryPage'))
const WarehouseInventoryPage = lazy(() => import('@/modules/warehouses/pages/WarehouseInventoryPage'))
const ExpectedReturnsPage = lazy(() => import('@/modules/return-requests/pages/ExpectedReturnsPage'))
const RegionsPage = lazy(() => import('@/modules/regions/pages/RegionsPage'))
const CitiesPage = lazy(() => import('@/modules/cities/pages/CitiesPage'))
const SettingsPage = lazy(() => import('@/modules/settings/pages/SettingsPage'))
const CountryManagementPage = lazy(() => import('@/modules/countries/CountryManagementPage'))
const TranslationsPage = lazy(() => import('@/modules/translations/TranslationsPage'))
const AnnouncementPage = lazy(() => import('@/modules/announcements/AnnouncementPage'))
const LoyaltySettingsPage = lazy(() => import('@/modules/loyalty/pages/LoyaltySettingsPage'))
const ShippingMethodsPage = lazy(() => import('@/modules/shipping-methods/pages/ShippingMethodsPage'))
const ProductsPage = lazy(() => import('@/modules/products/pages/ProductsPage'))
const ProductCreatePage = lazy(() => import('@/modules/products/pages/ProductCreatePage'))
const ProductEditPage = lazy(() => import('@/modules/products/pages/ProductEditPage'))
const ProductDetailsPage = lazy(() => import('@/modules/products/pages/ProductDetailsPage'))
const CouponsPage = lazy(() => import('@/modules/coupons/pages/CouponsPage'))
const AboutUsPage = lazy(() => import('@/modules/about-us/pages/AboutUsPage'))
const CustomersPage = lazy(() => import('@/modules/customers/pages/CustomersPage'))
const CustomerDetailPage = lazy(() => import('@/modules/customers/pages/CustomerDetailPage'))
const ReviewsPage = lazy(() => import('@/modules/reviews/pages/ReviewsPage'))
const StoreRatingsPage = lazy(() => import('@/modules/store-ratings/pages/StoreRatingsPage'))
const TestimonialsPage = lazy(() => import('@/modules/testimonials/pages/TestimonialsPage'))
const StaticPagesPage = lazy(() => import('@/modules/static-pages/pages/StaticPagesPage'))
const StaticPageCreatePage = lazy(() => import('@/modules/static-pages/pages/StaticPageCreatePage'))
const StaticPageEditPage = lazy(() => import('@/modules/static-pages/pages/StaticPageEditPage'))
const AffiliatesPage = lazy(() => import('@/modules/affiliates/pages/AffiliatesPage'))
const AffiliateDetailPage = lazy(() => import('@/modules/affiliates/pages/AffiliateDetailPage'))
const AffiliateApplicationDetailPage = lazy(() => import('@/modules/affiliates/pages/AffiliateApplicationDetailPage'))
const AffiliatePayoutDetailPage = lazy(() => import('@/modules/affiliates/pages/AffiliatePayoutDetailPage'))
const AffiliateApplicationsPage = lazy(() => import('@/modules/affiliates/pages/AffiliateApplicationsPage'))
const AffiliatePayoutsPage = lazy(() => import('@/modules/affiliates/pages/AffiliatePayoutsPage'))
const AffiliateSettingsPage = lazy(() => import('@/modules/affiliates/pages/AffiliateSettingsPage'))

export const PrivateRoutes: RouteObject[] = [
  {
    path: Routes.root,
    element: <Navigate to={Routes.dashboard} replace />,
  },
  {
    element: (
      <RequireAuth>
        <DashboardShell>
          <DashboardCountryBoundary>
            <Outlet />
          </DashboardCountryBoundary>
        </DashboardShell>
      </RequireAuth>
    ),
    children: [
      { path: Routes.dashboard, Component: DashboardPage },
      { path: Routes.blogCategories, Component: BlogCategoriesPage },
      { path: Routes.blogPosts, Component: BlogPostsPage },
      { path: Routes.blogs, element: <BlogRedirect to={Routes.blogPosts} /> },
      { path: Routes.legacyBlogPosts, element: <BlogRedirect to={Routes.blogPosts} /> },
      { path: Routes.legacyBlogCategories, element: <BlogRedirect to={Routes.blogCategories} /> },
      { path: Routes.orders, Component: OrdersPage },
      { path: Routes.orderDetail, Component: OrderDetailPage },
      { path: Routes.returnRequests, Component: ReturnRequestsPage },
      { path: Routes.contactMessages, Component: ContactMessagesPage },
      { path: Routes.contactMessageDetail, Component: ContactMessageDetailPage },
      { path: Routes.returnRequestDetail, Component: ReturnRequestDetailPage },
      { path: Routes.roles, Component: RolesPage },
      { path: Routes.admins, Component: AdminsPage },
      { path: Routes.banners, Component: BannersPage },
      { path: Routes.categories, Component: CategoriesPage },
      { path: Routes.categoryNew, element: <CategoriesPage routeMode="create" /> },
      { path: Routes.categoryEdit, element: <CategoriesPage routeMode="edit" /> },
      { path: Routes.categoryDetail, Component: CategoryDetailsPage },
      { path: Routes.warehouses, Component: WarehousesPage },
      { path: Routes.inventory, Component: InventoryPage },
      { path: Routes.warehouseInventory, Component: WarehouseInventoryPage },
      { path: Routes.warehouseExpectedReturns, Component: ExpectedReturnsPage },
      { path: Routes.regions, Component: RegionsPage },
      { path: Routes.cities, Component: CitiesPage },
      { path: Routes.settings, Component: SettingsPage },
      { path: Routes.countries, Component: CountryManagementPage },
      { path: Routes.translations, Component: TranslationsPage },
      { path: Routes.announcement, Component: AnnouncementPage },
      { path: Routes.countryDetail, Component: CountryManagementPage },
      { path: Routes.loyaltySettings, Component: LoyaltySettingsPage },
      { path: Routes.shippingMethods, Component: ShippingMethodsPage },
      { path: Routes.products, Component: ProductsPage },
      { path: Routes.productNew, Component: ProductCreatePage },
      { path: Routes.productEdit, Component: ProductEditPage },
      { path: Routes.productDetail, Component: ProductDetailsPage },
      { path: Routes.coupons, Component: CouponsPage },
      { path: Routes.aboutUs, Component: AboutUsPage },
      { path: Routes.customers, Component: CustomersPage },
      ...(isAffiliateFeatureEnabled
        ? [
            { path: Routes.affiliates, Component: AffiliatesPage },
            { path: Routes.affiliateSettings, Component: AffiliateSettingsPage },
            { path: Routes.affiliateApplications, Component: AffiliateApplicationsPage },
            { path: Routes.affiliateApplicationDetail, Component: AffiliateApplicationDetailPage },
            { path: Routes.affiliateDetail, Component: AffiliateDetailPage },
          ]
        : []),
      ...(isAffiliatePayoutFeatureEnabled
        ? [
            { path: Routes.affiliatePayouts, Component: AffiliatePayoutsPage },
            { path: Routes.affiliatePayoutDetail, Component: AffiliatePayoutDetailPage },
          ]
        : []),
      { path: Routes.customerDetail, Component: CustomerDetailPage },
      { path: Routes.reviews, Component: ReviewsPage },
      { path: Routes.storeRatings, Component: StoreRatingsPage },
      { path: Routes.testimonials, Component: TestimonialsPage },
      { path: Routes.staticPages, Component: StaticPagesPage },
      { path: Routes.staticPageNew, Component: StaticPageCreatePage },
      { path: Routes.staticPageEdit, Component: StaticPageEditPage },
    ],
  },
]
