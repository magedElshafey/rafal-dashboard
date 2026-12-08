import { expect, it } from 'vitest'
import { serializeUpdateAdmin } from '@/modules/admins/api/admins.service'
import { ordersKeys } from '@/modules/orders/queries/orders.keys'
import { adminsKeys } from '@/modules/admins/queries/admins.keys'
import { createAdminSchema } from '@/modules/admins/schemas/admin.schema'

it('separates scoped order identities and keeps global staff keys', () => {
  expect(ordersKeys.detail(12, 'SA')).toEqual(['orders', 'country', 'SA', 'detail', 12])
  expect(ordersKeys.detail(12, 'AE')).toEqual(['orders', 'country', 'AE', 'detail', 12])
  expect(adminsKeys.detail(12)).toEqual(['admins', 'detail', 12])
})

it('validates specific and all assignments and serializes them through the staff contract', async () => {
  const common = { name: 'Staff', email: 'staff@example.test', roles: ['Staff'] }
  const schema = createAdminSchema(
    'edit',
    {
      nameRequired: 'name',
      emailRequired: 'email',
      emailInvalid: 'email',
      rolesRequired: 'roles',
      passwordRequired: 'password',
      passwordConfirmationRequired: 'confirmation',
      passwordMismatch: 'mismatch',
      countriesRequired: 'يرجى اختيار دولة واحدة على الأقل',
    },
    true
  )
  const form = { ...common, password: '', passwordConfirmation: '', allCountries: false, countryCodes: [] }
  await expect(schema.validate(form)).rejects.toThrow('يرجى اختيار دولة واحدة على الأقل')
  await expect(schema.validate({ ...form, allCountries: true })).resolves.toBeDefined()
  await expect(schema.validate({ ...form, countryCodes: ['AE'] })).resolves.toBeDefined()
  const all = serializeUpdateAdmin({ ...common, countryAccess: { mode: 'all' } })
  expect(all.get('country_access[mode]')).toBe('all')
  expect(all.has('country_access[country_codes][]')).toBe(false)
  const specific = serializeUpdateAdmin({ ...common, countryAccess: { mode: 'specific', country_codes: ['SA', 'AE'] } })
  expect(specific.get('country_access[mode]')).toBe('specific')
  expect(specific.getAll('country_access[country_codes][]')).toEqual(['SA', 'AE'])
})
