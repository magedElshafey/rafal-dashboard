import { z } from 'zod'
import { $http } from '@/utils/http'
import { countryCodeSchema, countrySchema } from './country-contract'

export const managedCountrySchema = countrySchema.extend({
  odoo: z.object({
    has_company: z.boolean(),
    mapping_complete: z.boolean(),
    vat_registration_number: z.string().nullable(),
    vat_inclusive: z.boolean().nullable(),
    warning: z.string().nullable(),
  }),
})
export type ManagedCountry = z.infer<typeof managedCountrySchema>

export const checklistSchema = z.object({
  eligible_to_launch: z.boolean(),
  items: z.array(z.object({
    code: z.string().min(1),
    description: z.string().min(1),
    state: z.enum(['pass', 'fail']),
    severity: z.enum(['blocking', 'warning']),
  })),
})
export type CountryChecklist = z.infer<typeof checklistSchema>
export type CountryCommand = 'launch' | 'pause' | 'resume'

export function canLaunchCountry(country: ManagedCountry, checklist: CountryChecklist | undefined) {
  return country.status === 'draft' && country.odoo.has_company && country.odoo.mapping_complete &&
    checklist?.eligible_to_launch === true &&
    !checklist.items.some((item) => item.severity === 'blocking' && item.state === 'fail')
}

export const pauseReasonSchema = z.string().trim().min(10).max(250)
const root = '/dashboard/countries'
const options = { suppressForbiddenRedirect: true, suppressErrorNotification: true, suppressSuccessNotification: true }
const envelope = <T extends z.ZodTypeAny>(data: T) => z.object({ success: z.literal(true), data })
const detailPath = (code: string) => `${root}/${countryCodeSchema.parse(code)}`

export const countryManagementService = {
  async list(signal?: AbortSignal) {
    const { data } = await $http.get({ ...options, url: root, signal })
    return envelope(z.array(managedCountrySchema)).parse(data).data
  },
  async supported(signal?: AbortSignal) {
    const { data } = await $http.get({ ...options, url: `${root}/supported`, signal })
    return envelope(z.array(countrySchema.pick({ code: true, name: true, currency: true }))).parse(data).data
  },
  async detail(code: string, signal?: AbortSignal) {
    const { data } = await $http.get({ ...options, url: detailPath(code), signal })
    const country = envelope(managedCountrySchema).parse(data).data
    if (country.code !== code) throw new Error('Country identity mismatch')
    return country
  },
  async checklist(code: string, signal?: AbortSignal) {
    const { data } = await $http.get({ ...options, url: `${detailPath(code)}/launch-checklist`, signal })
    return envelope(checklistSchema).parse(data).data
  },
  async create(code: string) {
    const { data } = await $http.post({ ...options, url: root, data: { code: countryCodeSchema.parse(code) } })
    const country = envelope(managedCountrySchema).parse(data).data
    if (country.code !== code || country.status !== 'draft') throw new Error('Unexpected created country')
    return country
  },
  async transition(code: string, command: CountryCommand, reason: string) {
    const { data } = await $http.post({
      ...options,
      url: `${detailPath(code)}/${command}`,
      data: command === 'pause' ? { reason: pauseReasonSchema.parse(reason) } : {},
    })
    z.object({ success: z.literal(true) }).parse(data)
  },
}
