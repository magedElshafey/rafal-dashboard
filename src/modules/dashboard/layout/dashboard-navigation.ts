import {
  Building2,
  Boxes,
  FolderTree,
  Images,
  LayoutDashboard,
  MapPinned,
  Package,
  Settings,
  ShieldCheck,
  UsersRound,
  Warehouse,
  Truck,
  TicketPercent,
  Info,
  UserRound,
  MessageSquareText,
  MessageSquareQuote,
  FileText,
  RotateCcw,
  Mail,
  Star,
  Gift,
  BadgePercent,
  SlidersHorizontal,
} from 'lucide-react'

import {
  isAffiliateFeatureEnabled,
  isAffiliatePayoutFeatureEnabled,
} from '@/modules/affiliates/config/affiliate-feature'
import { Routes } from '@/routes/routes'

export type DashboardNavigationItem = {
  to: string
  labelKey: string
  icon: typeof LayoutDashboard
  match: 'exact' | 'prefix'
}

export const dashboardNavigation: readonly DashboardNavigationItem[] = [
  { to: Routes.translations, labelKey: 'dashboard.content.report', icon: FileText, match: 'exact' },
  { to: Routes.announcement, labelKey: 'dashboard.content.types.announcements', icon: FileText, match: 'exact' },
  {
    to: Routes.dashboard,
    labelKey: 'dashboard.sidebar.dashboard',
    icon: LayoutDashboard,
    match: 'exact',
  },
  {
    to: Routes.customers,
    labelKey: 'dashboard.sidebar.customers',
    icon: UserRound,
    match: 'prefix',
  },
  ...(isAffiliateFeatureEnabled
    ? [
        {
          to: Routes.affiliates,
          labelKey: 'dashboard.sidebar.affiliates',
          icon: BadgePercent,
          match: 'exact' as const,
        },
        {
          to: Routes.affiliateApplications,
          labelKey: 'affiliates.applications.title',
          icon: BadgePercent,
          match: 'prefix' as const,
        },
        {
          to: Routes.affiliateSettings,
          labelKey: 'dashboard.sidebar.affiliateSettings',
          icon: SlidersHorizontal,
          match: 'exact' as const,
        },
      ]
    : []),
  ...(isAffiliatePayoutFeatureEnabled
    ? [
        {
          to: Routes.affiliatePayouts,
          labelKey: 'affiliates.payouts.title',
          icon: BadgePercent,
          match: 'prefix' as const,
        },
      ]
    : []),
  {
    to: Routes.categories,
    labelKey: 'dashboard.sidebar.categories',
    icon: FolderTree,
    match: 'prefix',
  },
  {
    to: Routes.products,
    labelKey: 'dashboard.sidebar.products',
    icon: Package,
    match: 'prefix',
  },
  {
    to: Routes.warehouses,
    labelKey: 'dashboard.sidebar.warehouses',
    icon: Warehouse,
    match: 'prefix',
  },
  { to: Routes.inventory, labelKey: 'inventory.title', icon: Boxes, match: 'prefix' },
  {
    to: Routes.regions,
    labelKey: 'dashboard.sidebar.regions',
    icon: MapPinned,
    match: 'prefix',
  },
  {
    to: Routes.cities,
    labelKey: 'dashboard.sidebar.cities',
    icon: Building2,
    match: 'prefix',
  },
  { to: Routes.orders, labelKey: 'orders.title', icon: Package, match: 'prefix' },
  { to: Routes.returnRequests, labelKey: 'returnRequests.title', icon: RotateCcw, match: 'prefix' },
  {
    to: Routes.coupons,
    labelKey: 'dashboard.sidebar.coupons',
    icon: TicketPercent,
    match: 'prefix',
  },
  {
    to: Routes.banners,
    labelKey: 'dashboard.sidebar.banners',
    icon: Images,
    match: 'prefix',
  },
  {
    to: Routes.roles,
    labelKey: 'dashboard.sidebar.roles',
    icon: ShieldCheck,
    match: 'prefix',
  },
  {
    to: Routes.admins,
    labelKey: 'dashboard.sidebar.admins',
    icon: UsersRound,
    match: 'prefix',
  },
  {
    to: Routes.shippingMethods,
    labelKey: 'dashboard.sidebar.shippingMethods',
    icon: Truck,
    match: 'prefix',
  },
  { to: Routes.blogs, labelKey: 'blogs.title', icon: FileText, match: 'prefix' },
  {
    to: Routes.staticPages,
    labelKey: 'dashboard.sidebar.staticPages',
    icon: FileText,
    match: 'prefix',
  },
  {
    to: Routes.aboutUs,
    labelKey: 'dashboard.sidebar.aboutUs',
    icon: Info,
    match: 'prefix',
  },
  { to: Routes.contactMessages, labelKey: 'contactMessages.title', icon: Mail, match: 'prefix' },
  { to: Routes.storeRatings, labelKey: 'storeRatings.title', icon: Star, match: 'prefix' },

  {
    to: Routes.reviews,
    labelKey: 'dashboard.sidebar.reviews',
    icon: MessageSquareText,
    match: 'prefix',
  },
  {
    to: Routes.testimonials,
    labelKey: 'dashboard.sidebar.testimonials',
    icon: MessageSquareQuote,
    match: 'prefix',
  },

  {
    to: Routes.settings,
    labelKey: 'dashboard.sidebar.settings',
    icon: Settings,
    match: 'exact',
  },
  { to: Routes.countries, labelKey: 'dashboard.countryManagement.navigation', icon: MapPinned, match: 'prefix' },
  {
    to: Routes.loyaltySettings,
    labelKey: 'dashboard.sidebar.loyaltySettings',
    icon: Gift,
    match: 'prefix',
  },
]
