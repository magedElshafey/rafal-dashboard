import { beforeEach, describe, expect, it, vi } from 'vitest'

const httpMocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }))

vi.mock('@/utils/http', () => ({ $http: httpMocks }))

import {
  normalizeProductDetail,
  productsHttpTransport,
  productsService,
  serializeProductCreate,
  serializeProductUpdate,
} from './products.service'
import type { ProductCreatePayload, RawProductDetail, RawProductListItem } from '../types/product.types'
import { emptyProductsFilters } from '../utils/product-filters'

const rawProduct = (overrides: Partial<RawProductListItem> = {}): RawProductListItem => ({
  id: 1,
  category_id: 4,
  sku: 'RFL-001',
  name: { ar: 'منتج', en: 'Product' },
  slug: 'product',
  base_price: '50.00',
  discount_percentage: null,
  discount_end_at: null,
  is_personalizable: false,
  is_new_arrival: true,
  is_active: true,
  sort_order: 2,
  simulated_viewers_count: 10,
  simulated_orders_count: 3,
  variants: [],
  images: [],
  created_at: '2026-09-20T10:00:00+00:00',
  updated_at: '2026-09-20T11:00:00+00:00',
  ...overrides,
})

function mockIndex(product: RawProductListItem, meta = { current_page: 2, last_page: 4, per_page: 15, total: 52 }) {
  httpMocks.get.mockResolvedValue({
    data: { success: true, message: 'ok', data: [product], meta },
  })
}

const createPayload = (overrides: Partial<ProductCreatePayload> = {}): ProductCreatePayload => ({
  isBestSeller: false,
  isLimitedOffer: false,
  isFreeShipping: false,
  earnsLoyaltyPoints: true,
  categoryId: 4,
  sku: ' RFL-CREATE-001 ',
  name: { ar: ' منتج جديد ', en: ' New Product ' },
  description: { ar: ' <p>وصف <strong>المنتج</strong></p> ', en: ' <ul><li>Description</li></ul> ' },
  basePrice: 50.25,
  prices: [
    { country_id: 1, base_price: '50.25', discount_percentage: 10, discount_end_at: null, personalization_fee: '5.50' },
  ],
  discountPercentage: 10,
  discountEndAt: '2026-10-03T14:05',
  isPersonalizable: true,
  personalizationMaxLength: 20,
  personalizationFee: 5.5,
  personalizationLanguages: ['ar', 'en'],
  maxCartItemQuantity: 8,
  isNewArrival: false,
  isActive: true,
  sortOrder: -2,
  images: [],
  variants: [],
  ...overrides,
})

it('serializes product badge flags independently for partial updates', () => {
  expect(serializeProductUpdate({ isBestSeller: false, isLimitedOffer: true, isFreeShipping: false })).toMatchObject({
    is_best_seller: 0,
    is_limited_offer: 1,
    is_free_shipping: 0,
  })
})

const rawDetail = (overrides: Partial<RawProductDetail> = {}): RawProductDetail => ({
  ...rawProduct(),
  prices: [
    { country_id: 1, base_price: '50.00', discount_percentage: null, discount_end_at: null, personalization_fee: null },
  ],
  created_at: '2026-09-20T10:00:00+00:00',
  updated_at: '2026-09-20T11:00:00+00:00',
  description: [],
  personalization_max_length: null,
  personalization_fee: null,
  max_cart_item_quantity: 10,
  variants: [],
  images: [{ id: 12, url: 'https://example.com/product.jpg' }],
  ...overrides,
})

describe('Product loyalty eligibility reads', () => {
  it.each([
    [true, true],
    [false, false],
    [1, true],
    [0, false],
    ['1', true],
    ['0', false],
    [undefined, null],
    [null, null],
    ['false', null],
    ['', null],
    [2, null],
    [{}, null],
  ])('normalizes eligibility %j without inventing a saved value', async (input, expected) => {
    httpMocks.get.mockResolvedValue({
      data: { success: true, message: 'ok', data: rawDetail({ earns_loyalty_points: input }) },
    })
    const product = await productsService.show(1)
    expect(product.earnsLoyaltyPoints).toBe(expected)
    expect(product.sku).toBe('RFL-001')
    expect(product.images).toEqual([{ id: 12, url: 'https://example.com/product.jpg' }])
    mockIndex(rawProduct({ earns_loyalty_points: input }))
    expect((await productsService.list(emptyProductsFilters, 2)).items[0].earnsLoyaltyPoints).toBe(expected)
  })
})

const realDashboardProductShow: RawProductDetail = {
  id: 26,
  category_id: 5,
  sku: 'RAF-dcb-308633',
  name: { ar: 'منتج', en: 'product without variant' },
  description: {
    ar: '<p>product without variant</p>',
    en: '<p>product without variant</p>',
  },
  slug: 'mntg',
  base_price: '149.00',
  base_price_incl_vat: '186.25',
  discount_percentage: null,
  discount_end_at: null,
  is_personalizable: false,
  personalization_max_length: null,
  personalization_fee: null,
  personalization_languages: ['ar', 'en'],
  max_cart_item_quantity: 10,
  is_new_arrival: true,
  is_active: true,
  sort_order: 2,
  simulated_viewers_count: 2880,
  simulated_orders_count: 71091,
  category: { id: 5, name: { ar: 'هدايا', en: 'Gifts' }, slug: 'gifts' },
  variants: [
    {
      id: 39,
      sku: 'RAF-dcb-308633',
      attributes: null,
      price_override: null,
      is_active: true,
      is_default: true,
      images: [],
      warehouse_stocks: [
        { id: 153, warehouse_id: 1, quantity: 3 },
        { id: 154, warehouse_id: 2, quantity: 4 },
        { id: 155, warehouse_id: 3, quantity: 4 },
        { id: 156, warehouse_id: 4, quantity: 4 },
        { id: 158, warehouse_id: 5, quantity: 4 },
        { id: 157, warehouse_id: 6, quantity: 5 },
        { id: 159, warehouse_id: 7, quantity: 6 },
      ],
    },
  ],
  images: [{ id: 42, url: 'https://api.rafal.shop/storage/42/TST-RING-001-main-01.png' }],
  created_at: '2026-10-03T17:39:48+00:00',
  updated_at: '2026-10-03T17:39:48+00:00',
}

describe('products service', () => {
  beforeEach(() => vi.clearAllMocks())

  it.each([true, false])(
    'preserves explicit eligibility %s in multipart Create and JSON/multipart Update',
    async (eligible) => {
      const image = new File(['synthetic'], 'product.png', { type: 'image/png' })
      httpMocks.post.mockResolvedValue({ data: { success: true, message: 'Created', data: { id: 1 } } })
      await productsService.create(createPayload({ earnsLoyaltyPoints: eligible, images: [image] }))
      const createBody = httpMocks.post.mock.calls[0][0].data as FormData
      expect(createBody.get('earns_loyalty_points')).toBe(eligible ? '1' : '0')
      httpMocks.put.mockResolvedValue({
        data: { success: true, message: 'Saved', data: rawDetail({ earns_loyalty_points: eligible }) },
      })
      expect((await productsService.update(1, { earnsLoyaltyPoints: eligible })).earnsLoyaltyPoints).toBe(eligible)
      expect(httpMocks.put.mock.calls[0][0].data).toEqual({
        hide_price_on_packaging: false,
        earns_loyalty_points: eligible,
      })
      await productsService.update(1, { earnsLoyaltyPoints: eligible, images: [image] })
      const updateBody = httpMocks.put.mock.calls[1][0].data as FormData
      expect(updateBody.get('earns_loyalty_points')).toBe(eligible ? '1' : '0')
      expect(updateBody.getAll('images[]')).toEqual([image])
      expect(updateBody.has('variants')).toBe(false)
      expect(serializeProductUpdate({ sku: 'OTHER' })).not.toHaveProperty('earns_loyalty_points')
      expect((serializeProductUpdate({ images: [image] }) as FormData).has('earns_loyalty_points')).toBe(false)
      expect(httpMocks.get).not.toHaveBeenCalled()
    }
  )
  it('sends the selected country on aggregate create with initial warehouse stocks', async () => {
    httpMocks.post.mockResolvedValue({ data: { success: true, message: 'Created', data: { id: 43 } } })
    await productsService.create(
      createPayload({
        images: [new File(['image'], 'product.png')],
        variants: [
          {
            sku: 'VAR-68',
            attributes: {},
            prices: [],
            priceOverride: null,
            isActive: true,
            stocks: [{ warehouseId: 6, quantity: 0 }],
          },
        ],
      }),
      'AE'
    )
    expect(httpMocks.post).toHaveBeenCalledWith(
      expect.objectContaining({
        url: '/dashboard/products',
        countryCode: 'AE',
        suppressForbiddenRedirect: true,
      })
    )
    const body = httpMocks.post.mock.calls[0][0].data as FormData
    expect(body.get('variants[0][stocks][0][warehouse_id]')).toBe('6')
    expect(body.get('variants[0][stocks][0][quantity]')).toBe('0')
  })
  it.each([undefined, null, true, 'invalid'])(
    'does not acknowledge an exclusion that is missing or contradicted in the response: %s',
    async (value) => {
      httpMocks.put.mockResolvedValue({
        data: { success: true, message: 'Saved', data: rawDetail({ earns_loyalty_points: value }) },
      })
      httpMocks.get.mockResolvedValue({ data: { data: rawDetail({ earns_loyalty_points: value }) } })
      await expect(productsService.update(1, { earnsLoyaltyPoints: false })).rejects.toThrow(
        'Product loyalty update could not be confirmed'
      )
      expect(httpMocks.put).toHaveBeenCalledOnce()
      expect(httpMocks.get).toHaveBeenCalledOnce()
    }
  )

  it.each([undefined, true])(
    'confirms missing/contradictory eligibility %s using one authoritative read',
    async (value) => {
      httpMocks.put.mockResolvedValue({ data: { data: rawDetail({ earns_loyalty_points: value }) } })
      httpMocks.get.mockResolvedValue({ data: { data: rawDetail({ earns_loyalty_points: false }) } })
      expect((await productsService.update(1, { earnsLoyaltyPoints: false })).earnsLoyaltyPoints).toBe(false)
      expect(httpMocks.put).toHaveBeenCalledOnce()
      expect(httpMocks.get).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ url: '/dashboard/products/1' }))
    }
  )
  it.each(['network', 'malformed', 'identity'])('retains uncertainty when read-back has %s failure', async (mode) => {
    httpMocks.put.mockResolvedValue({ data: { data: {} } })
    if (mode === 'network') httpMocks.get.mockRejectedValue(new Error('Synthetic network failure'))
    else
      httpMocks.get.mockResolvedValue({
        data: { data: mode === 'malformed' ? {} : rawDetail({ id: 99, earns_loyalty_points: false }) },
      })
    await expect(productsService.update(1, { earnsLoyaltyPoints: false })).rejects.toThrow('could not be confirmed')
    expect(httpMocks.put).toHaveBeenCalledOnce()
    expect(httpMocks.get).toHaveBeenCalledOnce()
  })
  it('preserves genuine 422 errors without read-back or replay', async () => {
    const error = {
      isAxiosError: true,
      response: { status: 422, data: { errors: { earns_loyalty_points: ['Invalid eligibility'] } } },
    }
    httpMocks.put.mockRejectedValue(error)
    await expect(productsService.update(1, { earnsLoyaltyPoints: false })).rejects.toBe(error)
    expect(httpMocks.get).not.toHaveBeenCalled()
    expect(httpMocks.put).toHaveBeenCalledOnce()
  })

  it.each([['ar'], ['en'], ['ar', 'en']] as const)(
    'encodes selected languages %j in Create and both Update transports',
    (...languages) => {
      const selected = [...languages]
      const image = new File(['image'], 'product.png', { type: 'image/png' })
      const create = serializeProductCreate(createPayload({ personalizationLanguages: selected, images: [image] }))
      expect(create.get('hide_price_on_packaging')).toBe('0')
      expect(create.getAll('personalization_languages[]')).toEqual(selected)
      expect(serializeProductUpdate({ personalizationLanguages: selected })).toEqual({
        hide_price_on_packaging: false,
        personalization_languages: selected,
      })
      const update = serializeProductUpdate({ personalizationLanguages: selected, images: [image] })
      expect(update).toBeInstanceOf(FormData)
      if (!(update instanceof FormData)) throw new Error('Expected multipart')
      expect(update.get('hide_price_on_packaging')).toBe('0')
      expect(update.getAll('personalization_languages[]')).toEqual(selected)
      expect(update.has('sku')).toBe(false)
    }
  )

  it('omits all dependents on disabled Update, even when stale values are supplied', () => {
    const payload = {
      isPersonalizable: false,
      personalizationLanguages: ['ar'] as const,
      personalizationMaxLength: 20,
      personalizationFee: 5,
    }
    const writable = { ...payload, personalizationLanguages: [...payload.personalizationLanguages] }
    expect(serializeProductUpdate(writable)).toEqual({ hide_price_on_packaging: false, is_personalizable: false })
    const body = serializeProductUpdate({ ...writable, images: [new File(['x'], 'p.png')] })
    if (!(body instanceof FormData)) throw new Error('Expected multipart')
    expect(body.get('is_personalizable')).toBe('0')
    expect(body.get('hide_price_on_packaging')).toBe('0')
    expect(body.has('personalization_languages[]')).toBe(false)
    expect(body.has('personalization_max_length')).toBe(false)
    expect(body.has('personalization_fee')).toBe(false)
  })

  it('omits stale language selections from disabled Product Create', () => {
    const body = serializeProductCreate(createPayload({ isPersonalizable: false, images: [new File(['x'], 'p.png')] }))
    expect(body.get('is_personalizable')).toBe('0')
    expect(body.has('personalization_languages[]')).toBe(false)
    expect(body.get('hide_price_on_packaging')).toBe('0')
  })

  it('normalizes confirmed attribute shapes once through Show while preserving every variant', async () => {
    const first = realDashboardProductShow.variants[0]
    const attributes = { color: 'silver', size: 'M' }
    const response = {
      ...realDashboardProductShow,
      variants: [
        { ...first, attributes },
        { ...first, id: 40, sku: 'EMPTY-ATTRIBUTES', attributes: [] },
      ],
      hide_price_on_packaging: true,
    }
    delete response.max_cart_item_quantity
    httpMocks.get.mockResolvedValueOnce({ data: { success: true, message: 'ok', data: response } })

    const detail = await productsService.show(26)

    expect(Array.isArray(detail.variants)).toBe(true)
    expect(detail.variants).toHaveLength(2)
    expect(detail.variants[0]).toMatchObject({ id: 39, attributes: { color: 'silver', size: 'M' } })
    expect(detail.variants[1]).toMatchObject({ id: 40, sku: 'EMPTY-ATTRIBUTES', attributes: {} })
    expect(detail.variants.every((variant) => !Array.isArray(variant.attributes))).toBe(true)
    expect(detail.variants[0].warehouseStocks).toHaveLength(7)
    expect(detail.variants[1].warehouseStocks).toHaveLength(7)
    expect(attributes).toEqual({ color: 'silver', size: 'M' })
    expect(response.variants[1].attributes).toEqual([])
    expect(detail.maxCartItemQuantity).toBeNull()
    expect(detail).not.toHaveProperty('hide_price_on_packaging')
    expect(detail).not.toHaveProperty('hidePriceOnPackaging')
  })

  it('normalizes an absent cart quantity limit to null and ignores the legacy packaging field', async () => {
    const response = { ...rawDetail(), hide_price_on_packaging: true }
    delete response.max_cart_item_quantity
    httpMocks.get.mockResolvedValueOnce({ data: { success: true, message: 'ok', data: response } })
    const detail = await productsService.show(7)
    expect(detail.maxCartItemQuantity).toBeNull()
    expect(detail).not.toHaveProperty('hide_price_on_packaging')
    expect(detail).not.toHaveProperty('hidePriceOnPackaging')
    expect(detail.variants).toEqual([])
  })

  it.each([
    [null, null],
    [10, 10],
    ['10', 10],
  ])('normalizes the returned cart quantity limit %s to %s', (rawValue, expected) => {
    expect(normalizeProductDetail(rawDetail({ max_cart_item_quantity: rawValue })).maxCartItemQuantity).toBe(expected)
  })

  it('preserves every variant in a normal Show array', () => {
    const first = realDashboardProductShow.variants[0]
    const variants = [first, { ...first, id: 40, sku: 'SECOND' }]
    const detail = normalizeProductDetail(rawDetail({ variants }))
    expect(detail.variants.map(({ id, sku }) => ({ id, sku }))).toEqual([
      { id: 39, sku: first.sku },
      { id: 40, sku: 'SECOND' },
    ])
    expect(detail.variants[0].warehouseStocks).toHaveLength(7)
  })

  it('requests the exact supported filters and page while forwarding AbortSignal', async () => {
    const controller = new AbortController()
    mockIndex(rawProduct())
    const filters = {
      ...emptyProductsFilters,
      isPersonalizable: false,
      isNewArrival: true,
      hasDiscount: false,
      priceMin: 0,
      priceMax: 100,
      createdFrom: '2026-10-01',
      createdTo: '2026-10-09',
      sortBy: 'base_price' as const,
      sortDir: 'desc' as const,
    }

    await productsHttpTransport.list(filters, 3, controller.signal)

    expect(httpMocks.get).toHaveBeenCalledWith({
      url: '/dashboard/products',
      query: {
        is_personalizable: 0,
        is_new_arrival: 1,
        has_discount: 0,
        price_min: 0,
        price_max: 100,
        created_from: '2026-10-01',
        created_to: '2026-10-09',
        sort_by: 'base_price',
        sort_dir: 'desc',
        page: 3,
      },
      signal: controller.signal,
      suppressErrorNotification: true,
    })
  })

  it('normalizes Index values and pagination without inventing detail data', async () => {
    const product = rawProduct({
      base_price: '50.00',
      discount_percentage: '12.5',
      images: [
        { id: 42, url: 'url-a' },
        { id: '43', url: 'url-b' },
      ],
      variants: [{ opaque: true }, { another: 'record' }],
    })
    mockIndex(product)

    const result = await productsService.list(emptyProductsFilters, 2)

    expect(result.items[0]).toEqual({
      earnsLoyaltyPoints: null,
      id: 1,
      categoryId: 4,
      sku: 'RFL-001',
      name: product.name,
      slug: 'product',
      basePrice: 50,
      discountPercentage: 12.5,
      discountEndAt: null,
      isPersonalizable: false,
      isNewArrival: true,
      isActive: true,
      sortOrder: 2,
      simulatedViewersCount: 10,
      simulatedOrdersCount: 3,
      variantCount: 2,
      images: [
        { id: 42, url: 'url-a' },
        { id: 43, url: 'url-b' },
      ],
      createdAt: product.created_at,
      updatedAt: product.updated_at,
    })
    expect(result.paginate).toMatchObject({
      current_page: 2,
      total_pages: 4,
      per_page: 15,
      total: 52,
      count: 1,
      next_page_url: '3',
      prev_page_url: '1',
    })
  })

  it('preserves null discounts, empty images, and zero variants', async () => {
    mockIndex(rawProduct({ discount_percentage: null, images: [], variants: [] }))

    const result = await productsService.list(emptyProductsFilters, 1)

    expect(result.items[0]).toMatchObject({
      basePrice: 50,
      discountPercentage: null,
      images: [],
      variantCount: 0,
    })
  })

  it('normalizes legacy string-only Index media only at the Index boundary', async () => {
    mockIndex(rawProduct({ images: ['https://example.com/legacy.jpg'] }))

    await expect(productsService.list(emptyProductsFilters, 1)).resolves.toMatchObject({
      items: [{ images: [{ id: -1, url: 'https://example.com/legacy.jpg' }] }],
    })
  })

  it.each(['', 'not-a-price', 'Infinity'])(
    'rejects invalid base_price %s without fabricating zero',
    async (base_price) => {
      mockIndex(rawProduct({ base_price }))

      await expect(productsService.list(emptyProductsFilters, 1)).rejects.toThrow('Product base price is unavailable')
    }
  )

  it.each(['', 'not-a-discount'])('rejects an invalid numeric discount %s', async (discount_percentage) => {
    mockIndex(rawProduct({ discount_percentage }))

    await expect(productsService.list(emptyProductsFilters, 1)).rejects.toThrow(
      'Product discount percentage is unavailable'
    )
  })

  it('preserves untouched prices on image uploads and serializes complete replacement rows when prices change', () => {
    const images = [new File(['image'], 'qa.png')]
    const sa = {
      country_id: 1,
      base_price: '21.25',
      discount_percentage: 10,
      discount_end_at: '2027-12-31T00:00:00+03:00',
      personalization_fee: '2.25',
    }
    const kw = {
      country_id: 3,
      base_price: '1.375',
      discount_percentage: null,
      discount_end_at: null,
      personalization_fee: null,
    }
    const prices = [sa, kw]
    const priceFields = (body: FormData) => Object.fromEntries([...body].filter(([key]) => key.startsWith('prices[')))
    expect(priceFields(serializeProductUpdate({ images }) as FormData)).toEqual({})
    const multipart = serializeProductUpdate({ images, prices }) as FormData
    expect(multipart.getAll('images[]')).toEqual(images)
    expect(priceFields(multipart)).toEqual({
      'prices[0][country_id]': '1',
      'prices[0][base_price]': '21.25',
      'prices[0][discount_percentage]': '10',
      'prices[0][discount_end_at]': sa.discount_end_at,
      'prices[0][personalization_fee]': '2.25',
      'prices[1][country_id]': '3',
      'prices[1][base_price]': '1.375',
    })
    const cleared = [{ ...sa, discount_percentage: null, discount_end_at: null, personalization_fee: null }, kw]
    expect(priceFields(serializeProductUpdate({ images, prices: cleared }) as FormData)).toEqual({
      'prices[0][country_id]': '1',
      'prices[0][base_price]': '21.25',
      'prices[1][country_id]': '3',
      'prices[1][base_price]': '1.375',
    })
    expect(serializeProductUpdate({ prices: cleared })).toMatchObject({ prices: cleared })
  })

  it('keeps KWD precision and omits absent price options on multipart create', () => {
    const price = {
      country_id: 3,
      base_price: '1.125',
      discount_percentage: null,
      discount_end_at: null,
      personalization_fee: null,
    }
    const body = serializeProductCreate(createPayload({ prices: [price], images: [new File(['image'], 'qa.png')] }))
    expect([...body.entries()].filter(([key]) => key.startsWith('prices['))).toEqual([
      ['prices[0][country_id]', '3'],
      ['prices[0][base_price]', '1.125'],
    ])
  })

  it('POSTs the exact multipart Product Create contract with trimmed values and repeated images', async () => {
    const firstImage = new File(['first'], 'first.png', { type: 'image/png' })
    const secondImage = new File(['second'], 'second.jpg', { type: 'image/jpeg' })
    httpMocks.post.mockResolvedValue({ data: { success: true, message: 'created', data: { id: 81 } } })

    await expect(
      productsService.create(
        createPayload({
          images: [firstImage, secondImage],
          variants: [
            {
              sku: ' VAR-1 ',
              attributes: { color: '#C8102E', size: 'L' },
              priceOverride: 45,
              prices: [{ country_id: 3, price_override: '4.500' }],
              isActive: true,
              stocks: [{ warehouseId: 3, quantity: 0 }],
            },
          ],
        })
      )
    ).resolves.toEqual({ id: 81 })

    expect(httpMocks.post).toHaveBeenCalledTimes(1)
    const request = httpMocks.post.mock.calls[0][0]
    expect(request).toMatchObject({
      url: '/dashboard/products',
      isFormData: true,
      suppressSuccessNotification: true,
      suppressErrorNotification: true,
    })
    expect([...(request.data as FormData).entries()]).toEqual([
      ['hide_price_on_packaging', '0'],
      ['earns_loyalty_points', '1'],
      ['category_id', '4'],
      ['sku', 'RFL-CREATE-001'],
      ['name[ar]', 'منتج جديد'],
      ['name[en]', 'New Product'],
      ['description[ar]', '<p>وصف <strong>المنتج</strong></p>'],
      ['description[en]', '<ul><li>Description</li></ul>'],
      ['prices[0][country_id]', '1'],
      ['prices[0][base_price]', '50.25'],
      ['prices[0][discount_percentage]', '10'],
      ['prices[0][personalization_fee]', '5.50'],
      ['is_personalizable', '1'],
      ['personalization_max_length', '20'],
      ['personalization_languages[]', 'ar'],
      ['personalization_languages[]', 'en'],
      ['max_cart_item_quantity', '8'],
      ['is_new_arrival', '0'],
      ['is_best_seller', '0'],
      ['is_limited_offer', '0'],
      ['is_free_shipping', '0'],
      ['is_active', '1'],
      ['sort_order', '-2'],
      ['images[]', firstImage],
      ['images[]', secondImage],
      ['variants[0][sku]', 'VAR-1'],
      ['variants[0][attributes][color]', '#C8102E'],
      ['variants[0][attributes][size]', 'L'],
      ['variants[0][prices][0][country_id]', '3'],
      ['variants[0][prices][0][price_override]', '4.500'],
      ['variants[0][is_active]', '1'],
      ['variants[0][stocks][0][warehouse_id]', '3'],
      ['variants[0][stocks][0][quantity]', '0'],
    ])
    expect((request.data as FormData).has('slug')).toBe(false)
    expect((request.data as FormData).has('variants')).toBe(false)
    expect((request.data as FormData).has('stocks')).toBe(false)
    expect((request.data as FormData).has('simulated_viewers_count')).toBe(false)
    expect((request.data as FormData).has('simulated_orders_count')).toBe(false)
    expect((request.data as FormData).get('hide_price_on_packaging')).toBe('0')
  })

  it('requires Product media before serializing aggregate Create', () => {
    expect(() => serializeProductCreate(createPayload({ images: [] }))).toThrow(
      'Product Create requires at least one image'
    )
  })

  it('omits an absent product-specific quantity override on Create', () => {
    const body = serializeProductCreate(
      createPayload({
        maxCartItemQuantity: null,
        images: [new File(['image'], 'product.png', { type: 'image/png' })],
      })
    )
    expect(body.has('max_cart_item_quantity')).toBe(false)
  })

  it('omits nullable Create fields and disabled personalization values', () => {
    const image = new File(['image'], 'product.png', { type: 'image/png' })
    const body = serializeProductCreate(
      createPayload({
        name: { ar: 'منتج', en: '   ' },
        description: { ar: '', en: ' ' },
        discountPercentage: null,
        discountEndAt: null,
        isPersonalizable: false,
        personalizationMaxLength: 20,
        personalizationFee: 5,
        images: [image],
      })
    )

    expect(body).toBeInstanceOf(FormData)
    expect((body as FormData).has('name[en]')).toBe(false)
    expect((body as FormData).has('description[ar]')).toBe(false)
    expect((body as FormData).has('discount_percentage')).toBe(false)
    expect((body as FormData).has('personalization_max_length')).toBe(false)
    expect((body as FormData).has('personalization_fee')).toBe(false)
  })

  it('never serializes invalid numeric Create values', () => {
    expect(() => serializeProductCreate(createPayload({ sortOrder: Number.NaN }))).toThrow(
      'Product Create contains an invalid numeric value'
    )
  })

  it('requires a country price on Create', () => {
    expect(() =>
      serializeProductCreate(createPayload({ prices: [], images: [new File(['image'], 'item.png')] }))
    ).toThrow('Product Create requires at least one country price')
  })

  it('sends an explicit empty price replacement as JSON and rejects an unrepresentable multipart clear', () => {
    expect(serializeProductUpdate({ prices: [] })).toEqual({ hide_price_on_packaging: false, prices: [] })
    expect(() => serializeProductUpdate({ prices: [], images: [new File(['image'], 'item.png')] })).toThrow(
      'Clear country prices separately from image uploads'
    )
  })

  it('GETs the exact Product Show endpoint and normalizes detail without losing HTML', async () => {
    const controller = new AbortController()
    httpMocks.get.mockResolvedValueOnce({
      data: {
        success: true,
        message: 'ok',
        data: rawDetail({
          description: { ar: '<p><strong>فضة</strong></p>', en: '<ul><li>Silver</li></ul>' },
          base_price: '50.25',
          base_price_incl_vat: '57.79',
          personalization_fee: '3.5',
          personalization_languages: ['ar', 'en'],
          category: { id: '4', name: { ar: 'فئة', en: 'Category' }, slug: 'read-only-category' },
        }),
      },
    })

    const product = await productsService.show(7, controller.signal)

    expect(httpMocks.get).toHaveBeenCalledWith({
      url: '/dashboard/products/7',
      signal: controller.signal,
      suppressErrorNotification: true,
    })
    expect(product).toMatchObject({
      basePrice: 50.25,
      basePriceInclVat: 57.79,
      personalizationFee: 3.5,
      personalizationLanguages: ['ar', 'en'],
      category: { id: 4, name: { ar: 'فئة', en: 'Category' }, slug: 'read-only-category' },
      description: { ar: '<p><strong>فضة</strong></p>', en: '<ul><li>Silver</li></ul>' },
      images: [{ id: 12, url: 'https://example.com/product.jpg' }],
    })
  })

  it('normalizes the real Dashboard Product Show response containing a default Variant', async () => {
    httpMocks.get.mockResolvedValueOnce({
      data: { success: true, message: 'Product retrieved successfully', data: realDashboardProductShow },
    })

    const result = await productsService.show(26)

    expect(result).toMatchObject({
      id: 26,
      images: [{ id: 42, url: 'https://api.rafal.shop/storage/42/TST-RING-001-main-01.png' }],
      variants: [
        {
          id: 39,
          attributes: {},
          priceOverride: null,
          isActive: true,
          isDefault: true,
          warehouseStocks: [
            { id: 153, warehouseId: 1, quantity: 3 },
            { id: 154, warehouseId: 2, quantity: 4 },
            { id: 155, warehouseId: 3, quantity: 4 },
            { id: 156, warehouseId: 4, quantity: 4 },
            { id: 158, warehouseId: 5, quantity: 4 },
            { id: 157, warehouseId: 6, quantity: 5 },
            { id: 159, warehouseId: 7, quantity: 6 },
          ],
        },
      ],
    })
  })

  it('allows a stocktake preflight to handle forbidden reads locally without changing the endpoint', async () => {
    httpMocks.get.mockResolvedValueOnce({ data: { success: true, message: 'ok', data: rawDetail() } })
    const controller = new AbortController()
    await productsService.show(7, controller.signal, { suppressForbiddenRedirect: true })
    expect(httpMocks.get).toHaveBeenCalledWith({
      url: '/dashboard/products/7',
      signal: controller.signal,
      suppressErrorNotification: true,
      suppressForbiddenRedirect: true,
    })
  })

  it('normalizes [] descriptions to empty localized strings and rejects malformed numeric detail', async () => {
    httpMocks.get.mockResolvedValueOnce({ data: { success: true, message: 'ok', data: rawDetail() } })
    await expect(productsService.show(1)).resolves.toMatchObject({ description: { ar: '', en: '' } })
    httpMocks.get.mockResolvedValueOnce({
      data: { success: true, message: 'ok', data: rawDetail({ base_price: 'invalid' }) },
    })
    await expect(productsService.show(1)).rejects.toThrow('Product base price is unavailable')
  })

  it('serializes true partial Update clears, booleans, HTML, and repeated new images without slug', () => {
    const image = new File(['new'], 'new.png', { type: 'image/png' })
    const body = serializeProductUpdate({
      description: { en: '<p><strong>Hello</strong></p>', ar: null },
      discountPercentage: null,
      discountEndAt: '2026-10-03T14:05',
      isPersonalizable: false,
      personalizationMaxLength: null,
      personalizationFee: null,
      isActive: true,
      images: [image],
    })
    expect([...(body as FormData).entries()]).toEqual([
      ['hide_price_on_packaging', '0'],
      ['description[ar]', 'null'],
      ['description[en]', '<p><strong>Hello</strong></p>'],
      ['is_personalizable', '0'],
      ['is_active', '1'],
      ['images[]', image],
    ])
    expect((body as FormData).has('slug')).toBe(false)
    expect((body as FormData).has('sku')).toBe(false)
  })

  it('uses JSON null clears and keeps localized fields granular when no media is added', () => {
    const body = serializeProductUpdate({
      name: { en: null },
      description: { en: null },
      discountEndAt: null,
      personalizationMaxLength: null,
      personalizationFee: null,
    })
    expect(body).toEqual({
      hide_price_on_packaging: false,
      name: { en: null },
      description: { en: null },
      personalization_max_length: null,
    })
  })

  it('serializes a dirty cart quantity limit with the compatibility packaging flag', () => {
    expect(serializeProductUpdate({ maxCartItemQuantity: 6 })).toEqual({
      hide_price_on_packaging: false,
      max_cart_item_quantity: 6,
    })
  })

  it('PUTs partial JSON without Product children and normalizes the complete authoritative response', async () => {
    httpMocks.put.mockResolvedValueOnce({
      data: { success: true, message: 'updated', data: rawDetail({ sku: 'UPDATED' }) },
    })
    await expect(productsService.update(9, { sku: ' UPDATED ' })).resolves.toMatchObject({ id: 1, sku: 'UPDATED' })
    expect(httpMocks.put).toHaveBeenCalledWith({
      url: '/dashboard/products/9',
      data: { hide_price_on_packaging: false, sku: 'UPDATED' },
      suppressSuccessNotification: true,
      suppressErrorNotification: true,
    })
    expect(httpMocks.put.mock.calls[0][0].data).not.toHaveProperty('variants')
    expect(httpMocks.put.mock.calls[0][0].data).not.toHaveProperty('warehouse_stocks')
    expect(httpMocks.put.mock.calls[0][0].data).not.toHaveProperty('slug')
  })

  it('DELETEs the exact Product endpoint without a request body', async () => {
    httpMocks.delete.mockResolvedValueOnce({ data: { success: true, message: 'deleted' } })

    await expect(productsService.delete(19)).resolves.toEqual({ success: true, message: 'deleted' })

    expect(httpMocks.delete).toHaveBeenCalledWith({
      url: '/dashboard/products/19',
      suppressSuccessNotification: true,
      suppressErrorNotification: true,
    })
  })
})
