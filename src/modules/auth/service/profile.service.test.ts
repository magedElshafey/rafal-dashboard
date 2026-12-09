import { expect, it, vi } from 'vitest'
const get = vi.hoisted(() => vi.fn())
vi.mock('@/utils/http', () => ({ $http: { get } }))
import { profileRequest } from './profile.service'

it('preserves verified return access without inferring assignments from roles', async () => {
  const data = {
    admin: { id: 1, name: 'Staff', email: 'staff@example.test', roles: ['Super Admin'] },
    roles: ['Super Admin'],
    permissions: ['returns.receive'],
    return_access: { read_scope: 'assigned_warehouses', warehouse_ids: [1] },
  }
  get.mockResolvedValue({ data: { success: true, data } })
  expect((await profileRequest()).return_access).toEqual(data.return_access)
  get.mockResolvedValue({
    data: { success: true, data: { ...data, return_access: { read_scope: 'country', warehouse_ids: ['1'] } } },
  })
  await expect(profileRequest()).rejects.toThrow()
})

it.each([
  { country_access: { mode: 'specific', country_codes: ['SA'] } },
  { country_access: { mode: 'specific', country_codes: ['sa'] }, assigned_countries: [], default_country_code: 'SA' },
])('rejects partial and invalid country claims', async (claims) => {
  get.mockResolvedValue({
    data: {
      success: true,
      data: {
        admin: { id: 1, name: 'Staff', email: 'staff@example.test' },
        roles: ['Staff'],
        permissions: [],
        ...claims,
      },
    },
  })
  await expect(profileRequest()).rejects.toThrow()
})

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
