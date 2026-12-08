import { z } from 'zod'

export const countryCodeSchema = z.string().regex(/^[A-Z]{2}$/)

export const countrySchema = z.object({
  code: countryCodeSchema,
  name: z.object({ ar: z.string().min(1), en: z.string().min(1) }),
  currency: z.string().regex(/^[A-Z]{3}$/),
  currency_decimals: z.number().int().nonnegative(),
  dial_code: z.string(),
  status: z.enum(['draft', 'live', 'paused']),
  is_main: z.boolean(),
  vat_rate: z.number().nullable(),
  languages: z.array(z.enum(['ar', 'en'])),
})

export const countriesSchema = z
  .array(countrySchema)
  .refine((countries) => new Set(countries.map(({ code }) => code)).size === countries.length)

export const countryAccessSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('specific'), country_codes: z.array(countryCodeSchema) }),
  z.object({ mode: z.literal('all') }),
])

export const countryProfileSchema = z.object({
  country_access: countryAccessSchema,
  assigned_countries: countriesSchema,
  default_country_code: countryCodeSchema.nullable(),
})

export type Country = z.infer<typeof countrySchema>
export type CountryAccess = z.infer<typeof countryAccessSchema>
export type CountryProfile = z.infer<typeof countryProfileSchema>

export function authorizedCountries(profile: CountryProfile) {
  const access = profile.country_access
  return access.mode === 'all'
    ? profile.assigned_countries
    : profile.assigned_countries.filter(({ code }) => access.country_codes.includes(code))
}
