import { describe, expect, it, vi } from 'vitest'
import axios from 'axios'

import { createHttpClient } from '@/utils/create-http-client'

describe('createHttpClient transport options', () => {
  it('does not invoke Axios for an unavailable Laravel operation', () => {
    const instance = vi.fn()
    const client = createHttpClient(instance as never)
    expect(() => client.get({ url: '/dashboard/announcement', countryCode: 'AE' })).toThrow('unavailable')
    expect(instance).not.toHaveBeenCalled()
  })

  it('forwards command headers and leaves multipart boundaries to the browser', () => {
    const instance = vi.fn()
    const client = createHttpClient(instance as never)
    const data = new FormData()
    void client.post({
      url: '/evidence',
      data,
      isFormData: true,
      countryCode: 'SA',
      headers: { 'Idempotency-Key': 'synthetic-key', Accept: 'application/json' },
    })
    expect(instance).toHaveBeenCalledWith(
      expect.objectContaining({
        headers: { 'Idempotency-Key': 'synthetic-key', Accept: 'application/json', 'X-Country': 'SA' },
        data,
      })
    )
  })
  it('forwards image Accept, binary responses and explicit array serialization', () => {
    const instance = vi.fn()
    const client = createHttpClient(instance as never)
    void client.get({
      url: '/evidence/content',
      headers: { Accept: 'image/png' },
      responseType: 'blob',
      paramsSerializer: { indexes: false },
    })
    expect(instance).toHaveBeenCalledWith(
      expect.objectContaining({
        headers: { Accept: 'image/png' },
        responseType: 'blob',
        paramsSerializer: { indexes: false },
      })
    )
  })
  it.each(['https://synthetic.test/api/v1', 'https://synthetic.test/api/v1/'])(
    'composes the Dashboard prefix once for %s and passes cancellation',
    async (baseURL) => {
      const instance = axios.create({ baseURL })
      const signal = new AbortController().signal
      instance.defaults.adapter = async (config) => {
        expect(instance.getUri(config)).toBe('https://synthetic.test/api/v1/dashboard/affiliate-settings')
        expect(config.signal).toBe(signal)
        return { data: {}, status: 200, statusText: 'OK', headers: {}, config }
      }
      await createHttpClient(instance).get({ url: '/dashboard/affiliate-settings', signal })
    }
  )
  it('sends URLSearchParams with the documented form-urlencoded content type', () => {
    const instance = vi.fn()
    const client = createHttpClient(instance as never)
    const data = new URLSearchParams({ name: 'Auditor' })

    void client.post({ url: '/roles', data, isFormUrlEncoded: true })

    expect(instance).toHaveBeenCalledWith(
      expect.objectContaining({
        data,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        method: 'post',
      })
    )
  })

  it('forwards feature-owned forbidden and notification handling options for deletes', () => {
    const instance = vi.fn()
    const client = createHttpClient(instance as never)

    void client.delete({
      url: '/roles/1',
      suppressErrorNotification: true,
      suppressForbiddenRedirect: true,
    })

    expect(instance).toHaveBeenCalledWith(
      expect.objectContaining({ suppressErrorNotification: true, suppressForbiddenRedirect: true })
    )
  })
})
