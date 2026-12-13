import { canAccessAffiliate, type AffiliateAction } from '../config/affiliate-access'
import { isAffiliateFeatureEnabled, isAffiliateSettingsWriteReady } from '@/modules/affiliates/config/affiliate-feature'
import {
  affiliateCreateSchema,
  affiliateCodeSchema,
  affiliatePasswordResetSchema,
  affiliateResponseSchema,
  affiliateSettingsResponseSchema,
  affiliatesIndexSchema,
  mutationSuccessSchema,
} from '@/modules/affiliates/schemas/affiliate-api.schema'
import type {
  Affiliate,
  AffiliateFilters,
  AffiliateSettings,
  CreateAffiliatePayload,
  UpdateAffiliatePayload,
  UpdateAffiliateSettingsPayload,
} from '@/modules/affiliates/types/affiliate.types'
import { emptyAffiliateFilters, serializeAffiliateFilters } from '@/modules/affiliates/utils/affiliate-filters'
import { $http } from '@/utils/http'
import { isAxiosError } from 'axios'
import { affiliateMessage, withAffiliateMessage } from '../utils/affiliate-feedback'

const silent = { suppressErrorNotification: true, suppressSuccessNotification: true }
// An uncertain reset may already have changed credentials/sent SMS. Reads cannot clear this lock.
const passwordResets = new Set<number>()
export function assertAffiliateAccess(action: AffiliateAction = 'view') {
  if (!isAffiliateFeatureEnabled || !canAccessAffiliate(action)) throw new Error('Affiliate access is unavailable')
}
export function normalizeAffiliatePhone(value: string) {
  const phone = value.trim().replace(/^(?:\+966|00966|966|0)/, '')
  if (!/^5\d{8}$/.test(phone)) throw new Error('Invalid Saudi phone')
  return `+966${phone}`
}
function profilePayload(values: UpdateAffiliatePayload) {
  return {
    ...(values.name === undefined ? {} : { name: values.name }),
    ...(values.mobile === undefined ? {} : { phone: normalizeAffiliatePhone(values.mobile) }),
    ...(values.email === undefined ? {} : { email: values.email }),
    ...(values.platform === undefined ? {} : { platform: values.platform }),
    ...(values.username === undefined ? {} : { account_handle: values.username }),
  }
}
function settingsData(raw: ReturnType<typeof affiliateSettingsResponseSchema.parse>['data']): AffiliateSettings {
  return {
    programEnabled: raw.enabled,
    applicationsEnabled: raw.applications_enabled,
    customerDiscountPercentage: raw.customer_discount_percent,
    affiliateCommissionPercentage: raw.commission_percent,
    minPayouts: raw.min_payouts.map((row) => ({
      countryId: row.country_id,
      countryCode: row.country_code,
      currency: row.currency,
      amount: String(row.amount),
    })),
    termsPageId: raw.terms_page_id,
    ...(raw.terms_page && raw.terms_page.id === raw.terms_page_id
      ? { termsPage: { id: raw.terms_page.id, title: raw.terms_page.title, isPublished: raw.terms_page.is_published } }
      : {}),
  }
}
export const affiliatesService = {
  isPasswordResetBlocked(id: number) {
    return passwordResets.has(id)
  },
  async generateCode(name: string, signal?: AbortSignal) {
    assertAffiliateAccess('manage')
    const response = await $http.get({
      url: '/dashboard/affiliates/generate-code',
      query: { name: name.trim() },
      signal,
      ...silent,
    })
    return affiliateCodeSchema.parse(response.data).data
  },
  async getSettings(signal?: AbortSignal) {
    assertAffiliateAccess('settingsRead')
    const response = await $http.get({ url: '/dashboard/affiliate-settings', signal, ...silent })
    return settingsData(affiliateSettingsResponseSchema.parse(response.data).data)
  },
  async updateSettings(values: UpdateAffiliateSettingsPayload) {
    assertAffiliateAccess('settingsWrite')
    if (!isAffiliateSettingsWriteReady || !Number.isSafeInteger(values.termsPageId) || values.termsPageId < 1)
      throw new Error('Settings save contract unavailable')
    const response = await $http.put({
      url: '/dashboard/affiliate-settings',
      data: {
        enabled: values.programEnabled,
        applications_enabled: values.applicationsEnabled,
        customer_discount_percent: values.customerDiscountPercentage,
        commission_percent: values.affiliateCommissionPercentage,
        terms_page_id: values.termsPageId,
      },
      ...silent,
    })
    const parsed = affiliateSettingsResponseSchema
      .extend({ message: mutationSuccessSchema.shape.message })
      .parse(response.data)
    return withAffiliateMessage(settingsData(parsed.data), parsed.message)
  },
  async list(
    page: number,
    signal?: AbortSignal,
    filters: AffiliateFilters = emptyAffiliateFilters,
    countryId?: number
  ) {
    assertAffiliateAccess()
    const response = await $http.get({
      url: '/dashboard/affiliates',
      query: {
        page,
        per_page: 25,
        ...(countryId ? { country_id: countryId } : {}),
        ...serializeAffiliateFilters(filters),
      },
      signal,
      ...silent,
    })
    const parsed = affiliatesIndexSchema.parse(response.data)
    return {
      items: parsed.data.map((raw) => ({
        id: raw.id,
        currency: raw.currency,
        name: raw.name,
        mobile: raw.phone,
        email: raw.email,
        code: raw.code,
        status: raw.status,
        createdAt: raw.created_at,
        source: raw.source,
        ordersCount: raw.orders_count,
        pending: raw.pending,
        approvedUnpaid: raw.approved_unpaid,
        paid: raw.paid,
      })),
      paginate: {
        current_page: parsed.meta.current_page,
        total_pages: parsed.meta.last_page,
        per_page: parsed.meta.per_page,
        total: parsed.meta.total,
        count: parsed.data.length,
        next_page_url: parsed.meta.current_page < parsed.meta.last_page ? String(parsed.meta.current_page + 1) : null,
        prev_page_url: parsed.meta.current_page > 1 ? String(parsed.meta.current_page - 1) : null,
      },
      extra: parsed.meta.totals,
    }
  },
  async export(filters: AffiliateFilters, signal?: AbortSignal, countryId?: number) {
    assertAffiliateAccess()
    const response = await $http.get<Blob>({
      url: '/dashboard/affiliates/export',
      query: { ...serializeAffiliateFilters(filters), ...(countryId ? { country_id: countryId } : {}) },
      responseType: 'blob',
      signal,
      ...silent,
    })
    if (
      !(response.data instanceof Blob) ||
      !response.data.size ||
      !/^(text\/csv|application\/csv)(;|$)/i.test(response.data.type)
    )
      throw new Error('Invalid CSV response')
    return response
  },
  async create(values: CreateAffiliatePayload) {
    assertAffiliateAccess('manage')
    const code = values.code.trim()
    const response = await $http.post({
      url: '/dashboard/affiliates',
      data: { ...profilePayload(values), ...(code ? { code } : {}) },
      ...silent,
    })
    const parsed = affiliateCreateSchema.parse(response.data)
    return withAffiliateMessage(parsed.data, parsed.message)
  },
  async show(
    id: number,
    signal?: AbortSignal,
    range: { from?: string; to?: string; orders_page?: number; payouts_page?: number } = {},
    countryId?: number
  ): Promise<Affiliate> {
    assertAffiliateAccess()
    const response = await $http.get({
      url: `/dashboard/affiliates/${id}`,
      query: { ...range, ...(countryId ? { country_id: countryId } : {}) },
      signal,
      ...silent,
    })
    const raw = affiliateResponseSchema.parse(response.data).data
    if (raw.id !== id) throw new Error('Unexpected Affiliate identity')
    return {
      id: raw.id,
      currency: raw.currency,
      name: raw.name,
      mobile: raw.phone,
      email: raw.email,
      code: raw.code,
      status: raw.status,
      createdAt: raw.created_at,
      platform: raw.platform ?? '',
      statusReason: raw.status_reason,
      username: raw.account_handle ?? '',
      updatedAt: raw.updated_at ?? '',
      source: raw.source,
      applicationId: raw.application_id,
      lastLoginAt: raw.last_login_at,
      termsAcceptedAt: raw.terms_accepted_at,
      pending: raw.balances === undefined ? raw.pending : raw.balances?.pending,
      approvedUnpaid: raw.balances === undefined ? raw.approved_unpaid : raw.balances?.approved,
      paid: raw.balances === undefined ? raw.paid : raw.balances?.paid,
      orders: raw.orders,
      payouts: raw.payouts,
    }
  },
  async update(id: number, values: UpdateAffiliatePayload) {
    assertAffiliateAccess('manage')
    const response = await $http.put({ url: `/dashboard/affiliates/${id}`, data: profilePayload(values), ...silent })
    return affiliateMessage(mutationSuccessSchema.parse(response.data).message)
  },
  async suspend(id: number, reason: string) {
    assertAffiliateAccess('manage')
    if (reason.trim().length < 10 || reason.trim().length > 250) throw new Error('Invalid suspension reason')
    const response = await $http.post({
      url: `/dashboard/affiliates/${id}/suspend`,
      data: { reason: reason.trim() },
      ...silent,
    })
    return affiliateMessage(mutationSuccessSchema.parse(response.data).message)
  },
  async reactivate(id: number, reason: string) {
    assertAffiliateAccess('manage')
    if (!reason.trim()) throw new Error('Reactivation reason required')
    const response = await $http.post({
      url: `/dashboard/affiliates/${id}/reactivate`,
      data: { reason: reason.trim() },
      ...silent,
    })
    return affiliateMessage(mutationSuccessSchema.parse(response.data).message)
  },
  async resetPassword(id: number) {
    assertAffiliateAccess('manage')
    if (passwordResets.has(id)) throw new Error('Password reset requires reconciliation')
    passwordResets.add(id)
    try {
      const response = await $http.post({ url: `/dashboard/affiliates/${id}/reset-password`, ...silent })
      const parsed = affiliatePasswordResetSchema.parse(response.data)
      const result = withAffiliateMessage(parsed.data, parsed.message)
      passwordResets.delete(id)
      return result
    } catch (error) {
      if (isAxiosError(error) && error.response && [400, 401, 403, 404, 422].includes(error.response.status))
        passwordResets.delete(id)
      throw error
    }
  },
}
