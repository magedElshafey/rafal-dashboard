import { $http } from '@/utils/http'
import { hasStaffPermission, type StaffClaims } from '@/modules/auth/utils/staff-authorization'
export type Label = { value: string; label: string }
export type ReturnRow = {
  id: number
  reference: string
  order_number: string
  status?: Label
  created_at?: string
  customer?: { name?: string | null } | null
  warehouse?: { id: number; name: string } | null
  units_requested?: number
  units_approved?: number
  approved_at?: string
  estimated_total?: string | null
  waiting_days?: number
  has_refund_error?: boolean
  items?: ReturnItem[]
  can?: { receive?: boolean }
}
export type ReturnItem = {
  id: number
  order_item_id: number
  product_name: string
  purchased_qty?: number
  qty_requested: number
  qty_approved: number | null
  reason?: Label
  notes?: string | null
  photos?: string[]
  engraving?: { text?: string | null } | null
  rafal_fault: boolean
  rejection_reason?: string | null
  qty_excluded?: number
  exclusion_reason?: string | null
  receipt?: {
    qty_sellable: number
    qty_damaged: number
    qty_not_matching: number
    notes?: string | null
    photos?: string[]
  } | null
}
export type ReturnDetail = Omit<ReturnRow, 'can' | 'items'> & {
  items: ReturnItem[]
  order?: { id?: number; currency?: string | { code: string } }
  instructions?: string | null
  instruction_templates?: string[] | Record<string, string>
  decision_note?: string | null
  history?: { to_status?: string | Label; note?: string | null; created_at?: string }[]
  earlier_returns?: { id: number; reference: string }[]
  refund?: {
    total?: string
    vat?: string
    points?: number
    method?: string | Label
    provider_ref?: string
    refunded_at?: string
    failed_at?: string | null
    error?: string | null
  } | null
  can?: { review?: boolean; receive?: boolean; refund?: boolean }
}
export type Exclusions = { exclusions: { return_item_id: number; qty_excluded: number; exclusion_reason: string }[] }
export type Preview = {
  total: string
  vat: string
  fees: string
  fees_vat: string
  points: number
  refund_method: string
  currency: string
  exceeds_cap: boolean
  manual: boolean
  lines: { order_item_id: number; units: number; amount: string; vat: string; points: number }[]
  items: {
    return_item_id: number
    order_item_id: number
    refundable: number
    qty_excluded: number
    exclusion_reason: string | null
    received: { sellable: number; damaged: number; not_matching: number }
  }[]
}
export type Review = {
  lines: { return_item_id: number; qty_approved: number; rejection_reason: string | null; rafal_fault: boolean }[]
  instructions: string | null
}
export type ReturnCommand =
  | { action: 'review'; body: Review }
  | { action: 'receive'; body: FormData }
  | { action: 'refund'; body: Exclusions & { manual_reference?: string; manual_date?: string } }
export type PrepareReturnCommand = (command: ReturnCommand, summary: string) => void
type Actor = StaffClaims & { isAuthenticated: boolean }
export function permitted(
  actor: Actor,
  detail: ReturnDetail,
  action: ReturnCommand['action'],
  expectedWarehouseRow = false
) {
  const permission = { review: 'returns.manage', receive: 'returns.receive', refund: 'orders.refund' }[action]
  const status = detail.status?.value
  // The assigned warehouse queue lists approved receipts. Its compact rows may omit staff-detail capabilities.
  if (expectedWarehouseRow && action === 'receive')
    return (
      hasStaffPermission(actor, permission) &&
      detail.can?.receive !== false &&
      (!status || status === 'approved' || status === 'partially_approved')
    )
  if (action === 'review' && !detail.items.every((item) => typeof item.rafal_fault === 'boolean')) return false
  return (
    detail.can?.[action] === true &&
    hasStaffPermission(actor, permission) &&
    (action === 'review'
      ? status === 'requested'
      : action === 'receive'
        ? status === 'approved' || status === 'partially_approved'
        : status === 'received' &&
          !detail.has_refund_error &&
          !detail.refund?.error &&
          !detail.refund?.failed_at &&
          !detail.refund?.refunded_at)
  )
}
const staff = '/dashboard/return-requests',
  warehouse = '/dashboard/warehouse/expected-returns'
const opts = (countryCode: string, signal?: AbortSignal) => ({
  countryCode,
  signal,
  suppressErrorNotification: true,
  suppressSuccessNotification: true,
  suppressForbiddenRedirect: true,
})
type Envelope<T> = {
  success: boolean
  data: T
  meta?: { current_page: number; per_page: number; has_more_pages?: boolean; last_page?: number }
}
const positive = (v: number) => Number.isSafeInteger(v) && v > 0
export function validItems(items: ReturnItem[]) {
  return (
    Array.isArray(items) &&
    items.length > 0 &&
    items.every((i) => positive(i.id) && positive(i.qty_requested)) &&
    new Set(items.map((i) => i.id)).size === items.length
  )
}
export function validReceiptItems(items: ReturnItem[]) {
  return (
    Array.isArray(items) &&
    items.length > 0 &&
    items.every((i) => positive(i.id) && Number.isSafeInteger(i.qty_approved) && Number(i.qty_approved) >= 0) &&
    new Set(items.map((i) => i.id)).size === items.length
  )
}
export function received(item: ReturnItem) {
  const receipt = item.receipt
  if (!receipt) return null
  const quantities = [receipt.qty_sellable, receipt.qty_damaged, receipt.qty_not_matching]
  return quantities.every((n) => Number.isSafeInteger(n) && n >= 0) ? quantities.reduce((a, b) => a + b, 0) : null
}
export function executable(p: Preview) {
  return (
    !p.exceeds_cap &&
    (p.manual ? ['card', 'tap'].includes(p.refund_method) : ['tabby', 'tamara'].includes(p.refund_method))
  )
}
export const laravelReturns = {
  async list(
    country: string,
    countryId: number,
    expected: boolean,
    filters: Record<string, string>,
    signal: AbortSignal
  ) {
    const { data } = await $http.get<Envelope<ReturnRow[]>>({
      ...opts(country, signal),
      url: expected ? warehouse : staff,
      query: { ...filters, country_id: countryId },
    })
    const meta = data.meta
    if (!data.success || !Array.isArray(data.data) || !meta || !positive(meta.current_page))
      throw new Error('Invalid return list')
    let hasMore = meta.has_more_pages
    if (hasMore === undefined && expected && typeof meta.last_page === 'number' && positive(meta.last_page))
      hasMore = meta.current_page < meta.last_page
    if (typeof hasMore !== 'boolean') throw new Error('Invalid return list')
    const items = data.data.filter(
      (r) => positive(r?.id) && typeof r.reference === 'string' && typeof r.order_number === 'string'
    )
    return {
      items,
      meta: { current_page: meta.current_page, per_page: meta.per_page, has_more_pages: hasMore },
      invalidRows: data.data.length - items.length,
    }
  },
  async detail(country: string, id: number, signal: AbortSignal) {
    const { data } = await $http.get<Envelope<ReturnDetail>>({ ...opts(country, signal), url: staff + '/' + id })
    if (
      !data.success ||
      data.data?.id !== id ||
      !Array.isArray(data.data.items) ||
      typeof data.data.status?.value !== 'string'
    )
      throw new Error('Invalid return detail')
    return data.data
  },
  async preview(country: string, id: number, body: Exclusions, signal: AbortSignal) {
    const { data } = await $http.post<Envelope<{ id: number; preview: Preview }>>({
      ...opts(country, signal),
      url: staff + '/' + id + '/refund-preview',
      data: body,
    })
    const isMoney = (n: unknown) => typeof n === 'string' && /^\d+(\.\d+)?$/.test(n)
    const p = data.data?.preview
    if (
      !data.success ||
      !p ||
      ![p.total, p.vat, p.fees, p.fees_vat].every(isMoney) ||
      !Number.isInteger(p.points) ||
      typeof p.manual !== 'boolean' ||
      data.data.id !== id ||
      typeof p.refund_method !== 'string' ||
      !p.currency ||
      typeof p.currency !== 'string' ||
      typeof p.exceeds_cap !== 'boolean' ||
      !Array.isArray(p.lines) ||
      !p.lines.every((line) => isMoney(line?.amount) && isMoney(line?.vat)) ||
      !Array.isArray(p.items) ||
      !p.items.every((item) => Number.isSafeInteger(item?.refundable) && item.refundable >= 0)
    )
      throw new Error('Invalid refund preview')
    return p
  },
  async command(country: string, id: number, command: ReturnCommand) {
    const { data, status } = await $http.post<Envelope<unknown>>({
      ...opts(country),
      url: (command.action === 'receive' ? warehouse : staff) + '/' + id + '/' + command.action,
      data: command.body,
      isFormData: command.action === 'receive',
    })
    if (status !== 204 && data?.success !== true) throw new Error('Unconfirmed return command')
  },
}
