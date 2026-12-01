import { expect, it, vi } from 'vitest'
const get = vi.hoisted(() => vi.fn())
vi.mock('@/utils/http', () => ({ $http: { get } }))
import { profileRequest } from './profile.service'

it('reads only top-level current staff claims and passes query cancellation to the shared client', async () => {
  const data = {
    admin: { id: 1, name: 'Staff', email: 'staff@example.test', roles: ['Super Admin'] },
    roles: ['Super Admin'],
    permissions: [],
  }
  get.mockResolvedValue({ data: { success: true, data } })
  const signal = new AbortController().signal
  await expect(profileRequest(signal)).resolves.toEqual(data)
  expect(get).toHaveBeenCalledWith(expect.objectContaining({ url: '/dashboard/auth/profile', signal }))
  get.mockResolvedValue({ data: { success: false, data } })
  await expect(profileRequest()).rejects.toThrow()
})
