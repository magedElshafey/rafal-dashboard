import axios from 'axios'
import { expect, it, vi } from 'vitest'
import { createHttpClient } from '@/utils/create-http-client'

it('passes explicit country and cancellation to Axios and keeps shared requests country-free', async () => {
  const adapter = vi.fn(async (config) => ({ config, status: 200, statusText: 'OK', headers: {}, data: {} }))
  const client = createHttpClient(axios.create({ adapter }))
  const signal = new AbortController().signal
  await client.get({ url: '/dashboard/orders', countryCode: 'AE', signal })
  await client.patch({ url: '/dashboard/orders/1/status', countryCode: 'SA', data: { status: 'confirmed' } })
  await client.get({ url: '/dashboard/roles' })
  expect(adapter.mock.calls[0][0].headers.get('X-Country-Code')).toBe('AE')
  expect(adapter.mock.calls[0][0].signal).toBe(signal)
  expect(adapter.mock.calls[1][0].headers.get('X-Country-Code')).toBe('SA')
  expect(adapter.mock.calls[2][0].headers.has('X-Country-Code')).toBe(false)
})
