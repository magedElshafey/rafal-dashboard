import type {
  Admin,
  AdminResponse,
  AdminsIndexResponse,
  AdminsFilters,
  CreateAdminPayload,
  DeleteAdminResponse,
  UpdateAdminPayload,
} from '@/modules/admins/types/admin.types'
import { emptyAdminsFilters, serializeAdminsFilters } from '@/modules/admins/utils/admin-filters'
import { $http } from '@/utils/http'
import { countryAccessSchema, type CountryAccess } from '@/modules/countries/country-contract'

function appendRoles(body: FormData, roles: readonly string[]) {
  roles.forEach((role) => body.append('roles[]', role))
}

function appendCountryAccess(body: FormData, value?: CountryAccess) {
  if (!value) return
  const access = countryAccessSchema.parse(value)
  if (access.mode === 'specific' && !access.country_codes.length) throw new Error('Country assignment is required')
  body.set('country_access[mode]', access.mode)
  if (access.mode === 'specific') {
    for (const code of new Set(access.country_codes)) body.append('country_access[country_codes][]', code)
  }
}

export function serializeCreateAdmin(payload: CreateAdminPayload) {
  const body = new FormData()
  body.set('name', payload.name)
  body.set('email', payload.email)
  body.set('password', payload.password)
  body.set('password_confirmation', payload.passwordConfirmation)
  appendRoles(body, payload.roles)
  appendCountryAccess(body, payload.countryAccess)
  return body
}

export function serializeUpdateAdmin(payload: UpdateAdminPayload) {
  const body = new FormData()
  body.set('name', payload.name)
  body.set('email', payload.email)
  appendRoles(body, payload.roles)
  appendCountryAccess(body, payload.countryAccess)
  return body
}

const adminsHttpTransport = {
  async list(page: number, signal?: AbortSignal, filters: AdminsFilters = emptyAdminsFilters) {
    const response = await $http.get<AdminsIndexResponse>({
      url: '/dashboard/admins',
      query: { ...serializeAdminsFilters(filters), page },
      signal,
      suppressErrorNotification: true,
    })
    return response.data
  },
  async show(id: number, signal?: AbortSignal) {
    const response = await $http.get<AdminResponse>({
      url: `/dashboard/admins/${id}`,
      signal,
      suppressErrorNotification: true,
    })
    if (response.data.data.country_access !== undefined) countryAccessSchema.parse(response.data.data.country_access)
    return response.data
  },
  async create(payload: CreateAdminPayload) {
    const response = await $http.post<AdminResponse>({
      url: '/dashboard/admins',
      data: serializeCreateAdmin(payload),
      isFormData: true,
      suppressSuccessNotification: true,
      suppressErrorNotification: true,
    })
    return response.data
  },
  async update(id: number, payload: UpdateAdminPayload) {
    const response = await $http.put<AdminResponse>({
      url: `/dashboard/admins/${id}`,
      data: serializeUpdateAdmin(payload),
      isFormData: true,
      suppressSuccessNotification: true,
      suppressErrorNotification: true,
    })
    return response.data
  },
  async delete(id: number) {
    const response = await $http.delete<DeleteAdminResponse>({
      url: `/dashboard/admins/${id}`,
      suppressErrorNotification: true,
      suppressForbiddenRedirect: true,
    })
    return response.data
  },
}

export const adminsService = {
  async list(
    page: number,
    signal?: AbortSignal,
    filters: AdminsFilters = emptyAdminsFilters
  ): Promise<PaginatedData<Admin>> {
    const response = await adminsHttpTransport.list(page, signal, filters)
    return {
      items: response.data,
      paginate: {
        current_page: response.meta.current_page,
        total_pages: response.meta.last_page,
        per_page: response.meta.per_page,
        total: response.meta.total,
        count: response.data.length,
        next_page_url:
          response.meta.current_page < response.meta.last_page ? String(response.meta.current_page + 1) : null,
        prev_page_url: response.meta.current_page > 1 ? String(response.meta.current_page - 1) : null,
      },
      extra: null,
    }
  },
  show: (id: number, signal?: AbortSignal) => adminsHttpTransport.show(id, signal),
  create: (payload: CreateAdminPayload) => adminsHttpTransport.create(payload),
  update: (id: number, payload: UpdateAdminPayload) => adminsHttpTransport.update(id, payload),
  delete: (id: number) => adminsHttpTransport.delete(id),
}
