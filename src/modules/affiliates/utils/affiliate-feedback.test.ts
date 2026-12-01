import { describe, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import {
  affiliateMessage,
  applyAffiliateValidationErrors,
  toastAffiliateError,
  withAffiliateMessage,
} from './affiliate-feedback'
import { affiliateCreateSchema } from '../schemas/affiliate-api.schema'
const toast = vi.hoisted(() => ({ error: vi.fn() }))
vi.mock('sonner', () => ({ toast }))

describe('Affiliate display feedback', () => {
  it.each([
    undefined,
    null,
    {},
    '',
    '  ',
    '<html>Error</html>',
    'SQLSTATE[23000]',
    'TypeError: private',
    'token=synthetic',
    'Bearer synthetic',
    'trace\nat private',
    'x'.repeat(501),
  ])('rejects unusable feedback %#', (message) => {
    expect(affiliateMessage(message)).toBeUndefined()
  })
  it('preserves business feedback without translating it', () => {
    expect(affiliateMessage('  Affiliate application approved successfully  ')).toBe(
      'Affiliate application approved successfully'
    )
    expect(affiliateMessage('Password reset successfully')).toBe('Password reset successfully')
    expect(withAffiliateMessage({ sms_sent: false, sms_message: null }, 'Saved')).toEqual({
      sms_sent: false,
      sms_message: null,
      message: 'Saved',
    })
  })
  it.each([undefined, null, {}, '', '<html>Error</html>'])(
    'does not turn valid mutation data into failure for unusable metadata %#',
    (message) => {
      const parsed = affiliateCreateSchema.parse({
        success: true,
        message,
        data: { affiliate: { id: 99 }, sms_sent: true, sms_message: null },
      })
      expect(withAffiliateMessage(parsed.data, parsed.message)).toEqual(parsed.data)
      expect(() => affiliateCreateSchema.parse({ success: true, message, data: {} })).toThrow()
    }
  )
  it('uses safe business errors and hides diagnostic errors with one toast', () => {
    toast.error.mockClear()
    toastAffiliateError({ isAxiosError: true, response: { data: { message: 'Code already taken' } } }, 'Fallback')
    expect(toast.error).toHaveBeenCalledExactlyOnceWith('Code already taken')
    toast.error.mockClear()
    toastAffiliateError({ isAxiosError: true, response: { data: { message: 'SQLSTATE private' } } }, 'Fallback')
    expect(toast.error).toHaveBeenCalledExactlyOnceWith('Fallback')
  })
  it('preserves safe 422 field errors and aliases while filtering diagnostics', () => {
    const setError = vi.fn()
    applyAffiliateValidationErrors(
      {
        isAxiosError: true,
        response: { status: 422, data: { errors: { code: ['Code already taken'], reason: ['SQLSTATE private'] } } },
      },
      setError,
      { code: 'value' },
      ['code', 'reason']
    )
    expect(setError).toHaveBeenCalledWith('value', { type: 'server', message: 'Code already taken' }, undefined)
    expect(setError).toHaveBeenCalledWith(
      'reason',
      { type: 'server', message: i18n.t('validations.server') },
      undefined
    )
  })
})
