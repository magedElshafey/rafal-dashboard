import { z } from 'zod'

const id = z.number().int().positive().safe()
const money = z.string().regex(/^-?\d+(?:\.\d+)?$/)
export const affiliateCurrency = z
  .union([z.string(), z.object({ code: z.string() }).transform((value) => value.code)])
  .nullish()
export const optionalMoney = money.nullish().catch(null)
export const affiliateHistoryRowSchema = z.object({
  currency: affiliateCurrency,
  id,
  status: z.string().nullish(),
  created_at: z.string().nullish(),
  amount: optionalMoney,
  commission: optionalMoney,
  base: optionalMoney,
  adjustment: optionalMoney,
  total: optionalMoney,
  adjustment_amount: optionalMoney,
})
// Conservative preparation: flat arrays or Laravel resource collections; no guessed totals.
const history = z
  .union([
    z.array(affiliateHistoryRowSchema).transform((data) => ({ data, meta: null })),
    z.object({
      data: z.array(affiliateHistoryRowSchema),
      meta: z.object({ current_page: id, last_page: id }).nullish(),
    }),
  ])
  .nullish()
  .catch(null)
export const successSchema = z.object({ success: z.literal(true), message: z.string(), data: z.unknown() })
// Presentation metadata must not invalidate an otherwise acknowledged mutation.
export const mutationSuccessSchema = successSchema.extend({ message: z.unknown().optional() })
export const affiliateSchema = z.object({
  currency: affiliateCurrency,
  country_id: id.optional(),
  id,
  // Application-created affiliates may have no name. Write validation is separate.
  name: z.string(),
  phone: z.string(),
  email: z.string(),
  code: z.string(),
  status: z.enum(['active', 'suspended']),
  created_at: z.string(),
})
export const affiliateDetailSchema = affiliateSchema.extend({
  status_reason: z.string().nullish(),
  platform: z.string().nullish(),
  account_handle: z.string().nullish(),
  updated_at: z.string().nullish(),
  source: z.string().nullish(),
  application_id: id.nullish(),
  last_login_at: z.string().nullish(),
  terms_accepted_at: z.string().nullish(),
  balances: z.object({ pending: optionalMoney, approved: optionalMoney, paid: optionalMoney }).nullish(),
  pending: optionalMoney,
  approved_unpaid: optionalMoney,
  paid: optionalMoney,
  orders: history,
  payouts: history,
})
export const affiliateListSchema = affiliateSchema.extend({
  source: z.string(),
  orders_count: z.number().int().nonnegative(),
  pending: money,
  approved_unpaid: money,
  paid: money,
})
export const paginationSchema = z.object({
  current_page: id,
  last_page: id,
  per_page: id,
  total: z.number().int().nonnegative(),
})
export const affiliateTotalsSchema = z.object({
  pending: money,
  approved_unpaid: money,
  paid_this_month: money,
  open_requests: z.object({ count: z.number().int().nonnegative().safe(), amount: money }),
})
export const affiliatesIndexSchema = successSchema.extend({
  data: z.array(affiliateListSchema),
  meta: paginationSchema.extend({ totals: affiliateTotalsSchema.nullable().catch(null) }),
})
export const affiliateResponseSchema = successSchema.extend({ data: affiliateDetailSchema })
export const smsSchema = z.object({ sms_sent: z.boolean(), sms_message: z.string().nullable() })
export const affiliatePasswordResetSchema = mutationSuccessSchema.extend({ data: smsSchema })
export const affiliateCreateSchema = mutationSuccessSchema.extend({
  data: smsSchema.extend({ affiliate: z.object({ id }) }),
})
export const affiliateCodeSchema = successSchema.extend({
  data: z.object({ code: z.string().regex(/^[A-Za-z0-9]{4,20}$/) }),
})
export const affiliateSettingsResponseSchema = successSchema.extend({
  data: z.object({
    enabled: z.boolean(),
    applications_enabled: z.boolean(),
    customer_discount_percent: z.number().min(1).max(50),
    commission_percent: z.number().min(0.5).max(50),
    min_payouts: z.array(
      z.object({
        country_id: id,
        country_code: z.string(),
        currency: z.object({ code: z.string(), symbol: z.string(), decimals: z.number().int().nonnegative() }),
        amount: z.string().regex(/^\d+(?:\.\d+)?$/),
      })
    ),
    terms_page_id: id.nullable(),
    terms_page: z
      .object({
        id,
        title: z.union([
          z.string(),
          z.object({ en: z.string().nullable().optional(), ar: z.string().nullable().optional() }),
        ]),
        is_published: z.boolean(),
      })
      .nullish()
      .catch(null),
  }),
})
