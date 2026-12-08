import type { PaginatedDashboardResponse } from '@/types/dashboard-api.types'
import type { CountryAccess } from '@/modules/countries/country-contract'

export type Admin = {
  country_access?: CountryAccess
  id: number
  name: string
  email: string
  roles: string[]
}

export type AdminSortBy = 'name' | 'email' | 'created_at'
export type AdminSortDir = 'asc' | 'desc'

export type AdminsFilters = {
  search: string
  roleId: number | null
  sortBy: AdminSortBy | null
  sortDir: AdminSortDir | null
}

export type AdminsIndexResponse = PaginatedDashboardResponse<Admin>

export type AdminResponse = {
  success: boolean
  message: string
  data: Admin
}

export type DeleteAdminResponse = Omit<AdminResponse, 'data'>

export type CreateAdminPayload = {
  countryAccess?: CountryAccess
  name: string
  email: string
  password: string
  passwordConfirmation: string
  roles: string[]
}

export type UpdateAdminPayload = {
  countryAccess?: CountryAccess
  name: string
  email: string
  roles: string[]
}

export type AdminFormValues = {
  allCountries: boolean
  countryCodes: string[]
  name: string
  email: string
  password: string
  passwordConfirmation: string
  roles: string[]
}
