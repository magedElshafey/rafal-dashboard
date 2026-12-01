import { describe, expect, it } from 'vitest'
import ar from './ar.json'
import en from './en.json'

describe('Product loyalty translations', () => {
  it('stores real UTF-8 Arabic business text rather than replacement characters', () => {
    expect(ar.products.loyalty.label).toBe('مؤهل لاكتساب نقاط الولاء')
    expect(ar.products.loyalty.description).toBe(
      'عند تفعيل الخيار، يكتسب العميل نقاط ولاء عند شراء هذا المنتج وفق شروط البرنامج.'
    )
    expect(ar.products.loyalty.eligible).toBe('مؤهل لنقاط الولاء')
    expect(ar.products.loyalty.excluded).toBe('مستبعد من نقاط الولاء')
    expect(ar.products.loyalty.unavailable).toBe('أهلية نقاط الولاء غير متاحة')
    for (const value of Object.values(ar.products.loyalty)) {
      expect(value).toMatch(/[\u0600-\u06ff]/)
      expect(value).not.toMatch(/[?\ufffd]/)
    }
    expect(Object.keys(ar.products.loyalty)).toEqual(Object.keys(en.products.loyalty))
  })
  it('uses the requested English terminology', () => {
    expect(en.products.loyalty.label).toBe('Eligible for loyalty points')
    expect(en.products.loyalty.description).toBe(
      'When enabled, customers can earn loyalty points when purchasing this product, subject to programme rules.'
    )
  })
})
