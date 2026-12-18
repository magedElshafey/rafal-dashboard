import { beforeEach, expect, it, vi } from 'vitest'
import { serializeCategory, categoriesService } from '@/modules/categories/api/categories.service'
import { serializeBanner } from '@/modules/banners/api/banners.service'
import { serializeTestimonial } from '@/modules/testimonials/api/testimonials.service'
import { serializeStaticPageCreate, serializeStaticPageUpdate } from '@/modules/static-pages/api/static-pages.service'
import { serializeBlogPostCreate, blogPostsService } from '@/modules/blogs/api/blog-posts.service'
import { serializeCouponCreate, normalizeCoupon } from '@/modules/coupons/api/coupons.service'
import {
  serializeShippingMethodCreate,
  serializeShippingMethodUpdate,
} from '@/modules/shipping-methods/api/shipping-methods.service'
import { serializeRegion } from '@/modules/regions/api/regions.service'
import { buildStaticPageUpdatePayload } from '@/modules/static-pages/utils/static-page.utils'
import { buildShippingMethodUpdatePayload } from '@/modules/shipping-methods/utils/shipping-method.utils'
import { emptyCategoriesFilters } from '@/modules/categories/utils/category-filters'
import { readBlogPostsFilters } from '@/modules/blogs/utils/blog-post-filters'

const http = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/utils/http', () => ({ $http: http }))
beforeEach(() => http.get.mockReset())

it('writes shared and country-owned content without replacing ownership', () => {
  const category = {
    name: { ar: 'عقد', en: 'Necklace' },
    is_active: true,
    sort_order: 0,
    parent_id: null as null,
    description: null,
  }
  expect(serializeCategory({ ...category, country_id: null }).get('country_id')).toBe('')
  expect(serializeCategory({ ...category, country_id: 3 }).get('country_id')).toBe('3')
  expect(
    serializeBanner({
      country_id: 2,
      title: { ar: 'عنوان', en: 'Title' },
      position: 'hero',
      product_id: 43,
      category_id: null,
      platform: 'both',
      starts_at: null,
      ends_at: null,
      is_active: true,
      sort_order: 0,
    }).get('country_id')
  ).toBe('2')
  expect(
    serializeTestimonial({
      countryId: null,
      name: category.name,
      title: category.name,
      comment: category.name,
      rating: 5,
      sortOrder: 0,
      isPublished: true,
    }).get('country_id')
  ).toBe('')
  const page = { countryId: 3, slug: 'terms', title: category.name, content: category.name, isPublished: true }
  expect(serializeStaticPageCreate(page).get('country_id')).toBe('3')
  expect(serializeStaticPageUpdate(page).get('country_id')).toBe('3')
  const originalPage = {
    id: 9,
    countryId: 3,
    slug: 'terms',
    title: category.name,
    content: category.name,
    isPublished: true,
    isSystem: false,
    createdAt: '',
    updatedAt: '',
  }
  expect(
    buildStaticPageUpdatePayload({ values: { ...page, countryId: null }, originalPage, slugWasEdited: false }).countryId
  ).toBeNull()
  expect(
    buildStaticPageUpdatePayload({ values: { ...page, countryId: undefined }, originalPage, slugWasEdited: false })
      .countryId
  ).toBe(3)
  const cover = new File(['cover'], 'cover.png', { type: 'image/png' })
  expect(
    serializeBlogPostCreate({
      countryId: null,
      slug: '',
      title: category.name,
      excerpt: category.name,
      body: category.name,
      categoryId: null,
      authorName: 'Author',
      isFeatured: false,
      cover: { files: [cover], removedExistingIds: [] },
    }).get('country_id')
  ).toBe('')
})

it('sends exact country_id filters and keeps the unfiltered request separate', async () => {
  http.get.mockResolvedValue({
    data: { success: true, message: '', data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } },
  })
  await categoriesService.list(emptyCategoriesFilters, 1, undefined, 'KW', 3)
  await blogPostsService.list(readBlogPostsFilters(null), 1, undefined, 'KW', 3)
  await categoriesService.list(emptyCategoriesFilters, 1, undefined, 'KW')
  expect(http.get.mock.calls[0][0].query.country_id).toBe(3)
  expect(http.get.mock.calls[1][0].query.country_id).toBe(3)
  expect(http.get.mock.calls[2][0].query).not.toHaveProperty('country_id')
})

it('preserves KWD money strings, separates percentages and requires a new shipping price on country change', () => {
  const coupon = {
    countryId: 3,
    code: 'KW1',
    name: { ar: 'خصم', en: 'Discount' },
    description: { ar: null, en: null },
    type: 'fixed' as const,
    value: '1.250',
    maxDiscountAmount: null,
    minOrderAmount: '2.500',
    startsAt: null,
    endsAt: null,
    isPublic: true,
    isActive: true,
    usageLimitTotal: null,
    usageLimitPerCustomer: null,
    newCustomersOnly: false,
  }
  expect(serializeCouponCreate(coupon)).toMatchObject({ country_id: 3, value: '1.250', min_order_amount: '2.500' })
  expect(serializeCouponCreate({ ...coupon, type: 'percent', value: 15 }).value).toBe(15)
  expect(
    normalizeCoupon({
      id: 1,
      country_id: 3,
      currency: { code: 'KWD', symbol: 'د.ك', decimals: 3 },
      code: 'KW1',
      name: coupon.name,
      description: coupon.description,
      type: 'fixed',
      value: '1.250',
      max_discount_amount: null,
      min_order_amount: '2.500',
      starts_at: null,
      ends_at: null,
      is_public: true,
      is_active: true,
      usage_limit_total: null,
      usage_limit_per_customer: null,
      new_customers_only: false,
      usages_count: 0,
      created_at: '',
      updated_at: '',
    }).value
  ).toBe('1.250')
  const method = {
    countryId: 3,
    code: 'kw',
    name: coupon.name,
    etaLabel: coupon.name,
    price: '1.250',
    isPickup: false,
    freeWithFreeShippingProducts: false,
    isActive: true,
    sortOrder: 0,
  }
  expect(serializeShippingMethodCreate(method).get('price')).toBe('1.250')
  expect(serializeShippingMethodUpdate({ countryId: 2, price: '4.50' }).get('country_id')).toBe('2')
  expect(() => serializeShippingMethodUpdate({ countryId: 2 })).toThrow('new price')
  expect(
    buildShippingMethodUpdatePayload({ ...method, countryId: 2, price: '4.50', sortOrder: 0 }, { countryId: true })
  ).toMatchObject({ countryId: 2, price: '4.50' })
  expect(serializeRegion({ countryId: 3, name: coupon.name, isActive: true }).get('country_id')).toBe('3')
})
