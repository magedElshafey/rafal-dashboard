import axios from 'axios'
import { expect, it, vi } from 'vitest'
import { createHttpClient } from '@/utils/create-http-client'

it('passes explicit country and cancellation to Axios and keeps shared requests country-free', async () => {
  const adapter = vi.fn(async (config) => ({ config, status: 200, statusText: 'OK', headers: {}, data: {} }))
  const client = createHttpClient(axios.create({ adapter }))
  const signal = new AbortController().signal
  await client.get({ url: '/dashboard/regions', countryCode: 'AE', signal })
  await client.patch({ url: '/dashboard/regions/1', countryCode: 'SA', data: { name: 'Riyadh' } })
  await client.get({ url: '/dashboard/roles' })
  expect(adapter.mock.calls[0][0].headers.get('X-Country')).toBe('AE')
  expect(adapter.mock.calls[0][0].signal).toBe(signal)
  expect(adapter.mock.calls[1][0].headers.get('X-Country')).toBe('SA')
  expect(adapter.mock.calls[2][0].headers.has('X-Country')).toBe(false)
})
