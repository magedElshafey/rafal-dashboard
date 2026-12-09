import { spawn, type ChildProcess } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { once } from 'node:events'
import { isAxiosError } from 'axios'
import { z } from 'zod'
import axiosInstance from '@/config/axios'
import { useAuth } from '@/store/auth'
import { profileRequest } from '@/modules/auth/service/profile.service'
import { countryProfileSchema } from '@/modules/countries/country-contract'
import { partialReturnsService as returns } from '../api/partial-returns.service'
import { staffReturnSchema, warehouseReturnSchema, commandResultSchema } from '../schemas/partial-return.schema'
import { partialReturnFeedback } from '../utils/return-request-errors'
import type { StaffReturn, WarehouseReturn, ReviewInput, RefundInput } from '../types/partial-return.types'

export const enabled = process.env.RAFAL_SHARED_HTTP === '1'
export const storefrontRoot = path.resolve(process.env.RAFAL_STOREFRONT_ROOT ?? path.join(process.cwd(), '../Rafal'))
export const context = { countryCode: 'SA' }
export const key = () => randomUUID()
export const versions = (r: StaffReturn | WarehouseReturn) => ({
  expected_order_version: r.order_version,
  expected_return_version: r.version,
})
const files = [
  'storefront-mock.mjs',
  'partial-returns/http.mjs',
  'partial-returns/domain.mjs',
  'partial-returns/projections.mjs',
  'partial-returns/evidence.mjs',
  'partial-returns/calculator.mjs',
  'partial-returns/qa-fixtures.mjs',
]
export const simulatorFingerprint = () =>
  createHash('sha256')
    .update(
      files
        .map((file) => readFileSync(path.join(storefrontRoot, 'scripts', file), 'utf8').replace(/\r\n/g, '\n'))
        .join('\n')
    )
    .digest('hex')

// Never let Vitest serialize Axios config/headers, banking responses or tokens.
export async function outcome<T>(work: () => Promise<T>) {
  try {
    return { ok: true as const, value: await work() }
  } catch (error) {
    const feedback = partialReturnFeedback(error, '')
    return {
      ok: false as const,
      status: isAxiosError(error) ? error.response?.status : undefined,
      code: feedback.code,
      fields: error instanceof z.ZodError ? error.issues.map((issue) => `${issue.path.join('.')}:${issue.code}`) : [],
      kind: error instanceof Error ? error.constructor.name : 'Error',
    }
  }
}
export async function must<T>(label: string, work: () => Promise<T>): Promise<T> {
  const result = await outcome(work)
  if (!result.ok) throw new Error(`${label}: ${JSON.stringify(result)}`)
  return result.value
}

export type Simulator = { base: string; stop: () => Promise<void>; fingerprint: string }
export async function startSimulator(settings: Record<string, string> = {}): Promise<Simulator> {
  const fingerprint = simulatorFingerprint()
  const child: ChildProcess = spawn(process.execPath, ['scripts/storefront-mock.mjs'], {
    cwd: storefrontRoot,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      RAFAL_MOCK_PORT: '0',
      RAFAL_MOCK_ORIGINS: window.location.origin,
      RAFAL_RETURN_PAYMENT_OUTCOME: 'succeeded',
      RAFAL_RETURN_TENDER: 'online',
      RAFAL_RETURN_QA_FIXTURE: '',
      ...settings,
    },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const stop = async () => {
    if (child.exitCode !== null || child.signalCode !== null) return
    const exited = once(child, 'exit')
    child.kill()
    await exited
  }
  try {
    const base = await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('Dedicated simulator startup timed out'))
      }, 15000)
      let startup = ''
      child.stdout?.on('data', (chunk) => {
        startup += String(chunk)
        const match = /Storefront mock listening on (http:\/\/127\.0\.0\.1:\d+)/.exec(startup)
        if (match) {
          clearTimeout(timer)
          resolve(match[1])
        }
      })
      child.once('error', () => {
        clearTimeout(timer)
        reject(new Error('Dedicated simulator launch failed'))
      })
      child.once('exit', (code) => {
        clearTimeout(timer)
        reject(new Error(`Dedicated simulator exited during startup (${code})`))
      })
      // Consume stderr without copying potential private server output into reports.
      child.stderr?.on('data', () => undefined)
    })
    axiosInstance.defaults.baseURL = base
    return { base, stop, fingerprint }
  } catch (error) {
    await stop()
    throw error
  }
}

const actorEmails = {
  manager: 'returns-manager@example.invalid',
  warehouse: 'returns-warehouse@example.invalid',
  finance: 'returns-finance@example.invalid',
  unassigned: 'returns-unassigned@example.invalid',
  superAdmin: 'sa-only@example.invalid',
} as const
export async function login(role: keyof typeof actorEmails) {
  useAuth.getState().logout()
  await must(`Login ${role}`, () =>
    useAuth.getState().login({ email: actorEmails[role], password: 'rafal-local-only' })
  )
}
export async function syncProfile() {
  const profile = await profileRequest()
  const state = useAuth.getState()
  useAuth.setState({ countryProfile: countryProfileSchema.parse(profile) })
  state.setVerifiedReturnAccess(state.token!, profile.return_access, state.identityRevision)
  state.setVerifiedIdentity(
    state.token!,
    profile.roles,
    profile.permissions,
    profile.admin.roles,
    state.identityRevision
  )
  return profile
}

// Raw HTTP is confined to customer orchestration and independent wire-disclosure checks.
export async function raw(
  sim: Simulator,
  route: string,
  options: {
    method?: string
    data?: unknown
    staff?: boolean
    customer?: number
    country?: string
    idempotencyKey?: string
    multipart?: FormData
  } = {}
) {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': 'en',
    'X-Country-Code': options.country ?? 'SA',
    Authorization: `Bearer ${options.staff ? useAuth.getState().token : `rafal-local-customer-${options.customer ?? 901}`}`,
  }
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey
  if (options.data !== undefined) headers['Content-Type'] = 'application/json'
  // Use browser XHR for native jsdom FormData; Node fetch cannot encode a different realm's FormData.
  if (options.multipart) {
    return new Promise<{ status: number; data: unknown; headers: string }>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open(options.method ?? 'POST', sim.base + route)
      for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value)
      xhr.onload = () => {
        try {
          resolve({ status: xhr.status, data: JSON.parse(xhr.responseText), headers: xhr.getAllResponseHeaders() })
        } catch {
          reject(new Error('Invalid synthetic JSON response'))
        }
      }
      xhr.onerror = () => reject(new Error('Synthetic multipart network failure'))
      xhr.send(options.multipart)
    })
  }
  const response = await fetch(sim.base + route, {
    method: options.method ?? (options.data === undefined ? 'GET' : 'POST'),
    headers,
    body: options.data === undefined ? undefined : JSON.stringify(options.data),
  })
  return {
    status: response.status,
    data: (await response.json()) as unknown,
    headers: [...response.headers].map(([name, value]) => `${name}: ${value}`).join('\n'),
  }
}
const envelope = <T extends z.ZodTypeAny>(schema: T) => z.object({ success: z.literal(true), data: schema })
export async function rawData<T extends z.ZodTypeAny>(schema: T, request: ReturnType<typeof raw>): Promise<z.infer<T>> {
  const response = await request
  if (response.status >= 400) {
    const failure = z.object({ code: z.string() }).safeParse(response.data)
    throw new Error(
      `Customer/wire read ${response.status}: ${failure.success ? failure.data.code : 'INVALID_ENVELOPE'}`
    )
  }
  return envelope(schema).parse(response.data).data
}
const customerContext = z.object({
  order_id: z.number(),
  order_version: z.number(),
  country_code: z.string(),
  currency: z.string(),
  original_warehouse_id: z.number(),
  lines: z.array(z.object({ order_line_id: z.number(), is_personalized: z.boolean(), purchased_quantity: z.number() })),
})
export const readContext = (sim: Simulator, order = 'RF-10517') =>
  rawData(customerContext, raw(sim, `/orders/${order}/return-context`))
export const png = () =>
  new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0])], 'synthetic.png', { type: 'image/png' })
export async function customerEvidence(sim: Simulator, lineId: number, order = 'RF-10517') {
  const body = new FormData()
  body.append('order_line_id', String(lineId))
  body.append('purpose', 'customer_request')
  body.append('file', png())
  return rawData(
    z.object({ id: z.number() }),
    raw(sim, `/orders/${order}/return-evidence`, { multipart: body, idempotencyKey: key() })
  )
}
export async function createReturn(
  sim: Simulator,
  selections: { order_line_id: number; quantity: number; reason_code: string }[],
  cod = false
) {
  const c = await readContext(sim)
  const quote = await rawData(
    z.object({ quote_token: z.string(), amount: z.string() }),
    raw(sim, '/orders/RF-10517/returns/quote', { data: { expected_order_version: c.order_version, lines: selections } })
  )
  const lines = []
  for (const line of selections) {
    const needsEvidence = ['damaged', 'not_as_described', 'engraving_error'].includes(line.reason_code)
    lines.push({
      ...line,
      note: null,
      evidence_ids: needsEvidence ? [(await customerEvidence(sim, line.order_line_id)).id] : [],
    })
  }
  return rawData(
    commandResultSchema,
    raw(sim, '/orders/RF-10517/returns', {
      idempotencyKey: key(),
      data: {
        expected_order_version: c.order_version,
        quote_token: quote.quote_token,
        lines,
        bank_details: cod ? { iban: 'SA1000000000000000000000', account_holder: 'SYNTHETIC TEST HOLDER' } : null,
      },
    })
  )
}
export const staffDetail = async (id: number) =>
  staffReturnSchema.parse(await must('Staff detail', () => returns.show(id, context)))
export const warehouseDetail = async (id: number) =>
  warehouseReturnSchema.parse(await must('Warehouse detail', () => returns.show(id, context)))
export function reviewBody(r: StaffReturn, approved: number[], fault = false): ReviewInput {
  return {
    ...versions(r),
    lines: r.lines.map((line, index) => ({
      order_line_id: line.order_line_id,
      approved_quantity: approved[index],
      rejection_reason: approved[index] < line.requested_quantity ? 'Synthetic partial rejection' : null,
      rafal_fault: approved[index] ? fault : null,
    })),
    instructions: approved.some(Boolean) ? 'Synthetic return instructions' : null,
  }
}
export async function receiveAll(r: WarehouseReturn) {
  return must('Receipt', () =>
    returns.receive(
      r.id,
      {
        ...versions(r),
        lines: r.lines
          .filter((l) => (l.approved_quantity ?? 0) > 0)
          .map((l) => ({
            order_line_id: l.order_line_id,
            sellable_quantity: l.approved_quantity!,
            damaged_quantity: 0,
            nonmatching_quantity: 0,
            evidence: [],
          })),
        note: null,
      },
      key(),
      context
    )
  )
}
export async function finalInput(r: StaffReturn): Promise<RefundInput> {
  const lines = r.lines
    .filter((l) => l.receipt)
    .map((l) => ({ order_line_id: l.order_line_id, exclusions: l.exclusions ?? [] }))
  const quote = await must('Final quote', () => returns.quote(r.id, { ...versions(r), stage: 'final', lines }, context))
  if (quote.stage !== 'final') throw new Error('Incorrect quote stage')
  return { ...versions(r), lines, quote_token: quote.quote_token, transfer_record: null }
}
export async function prepareReceived(sim: Simulator, cod = false) {
  const c = await readContext(sim)
  const created = await createReturn(
    sim,
    [{ order_line_id: c.lines[0].order_line_id, quantity: 2, reason_code: 'no_longer_needed' }],
    cod
  )
  await login('manager')
  let r = await staffDetail(created.return_id)
  await must('Review', () => returns.review(r.id, reviewBody(r, [2]), key(), context))
  await login('warehouse')
  await receiveAll(await warehouseDetail(r.id))
  await login('finance')
  r = await staffDetail(r.id)
  return r
}
