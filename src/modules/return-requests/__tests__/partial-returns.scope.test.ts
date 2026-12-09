import { beforeEach, expect, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { canActOnReturn, canReadReturns, canReceiveReturns, type ReturnActor } from '../utils/partial-return-access'
import { staffReturnSchema, staffLegacyReturnSchema } from '../schemas/partial-return.schema'
import {
  partialReturnsKeys,
  returnScope,
  isReturnScopeCurrent,
  invalidateReturnCommand,
} from '../queries/partial-returns.keys'
import { returnRequestsKeys } from '../queries/return-requests.keys'
import { ordersKeys } from '@/modules/orders/queries/orders.keys'
import { queryClient } from '@/lib/react-query/query-client'
import { useAuth, AUTH_STORAGE_KEY } from '@/store/auth'
import { createReturnQuoteRequest } from '../utils/return-quote-request'
import { partialReturnsService } from '../api/partial-returns.service'
import { quoteSchema } from '../schemas/partial-return.schema'
import { quoteInputSchema } from '../schemas/partial-return.commands'
import fixtures from './partial-returns-contract.fixture.json'

const staff = staffReturnSchema.parse(fixtures.S2[0].data)
const legacy = staffLegacyReturnSchema.parse(fixtures.legacy.data)
const actor = (
  permissions: string[],
  warehouses: number[] = [],
  scope: 'country' | 'assigned_warehouses' | 'none' = 'country'
): ReturnActor => ({
  isAuthenticated: true,
  verifiedRoles: ['Super Admin'],
  effectivePermissions: permissions,
  returnAccess: { read_scope: scope, warehouse_ids: warehouses },
})
beforeEach(() => {
  queryClient.clear()
  localStorage.clear()
  useAuth.setState({
    admin: { id: 1, name: 'Synthetic', email: '', roles: [] },
    token: 'synthetic-session',
    isAuthenticated: true,
    sessionVersion: 1,
    identityRevision: 1,
    returnAuthorizationGeneration: 1,
    effectivePermissions: ['returns.manage'],
    verifiedRoles: [],
    returnAccess: { read_scope: 'country', warehouse_ids: [] },
    countryProfile: 'legacy',
  })
})

it('uses exact permissions, assignments and capabilities without a role-name bypass', () => {
  expect(canReadReturns(actor([]))).toBe(false)
  expect(canActOnReturn(actor([]), staff, 'review')).toBe(false)
  expect(canActOnReturn(actor(['returns.manage']), staff, 'review')).toBe(true)
  expect(canActOnReturn(actor(['returns.manage']), { ...staff, status: 'future' }, 'review')).toBe(false)
  expect(canReceiveReturns(actor(['returns.receive'], [1], 'assigned_warehouses'), 1)).toBe(true)
  expect(canReceiveReturns(actor(['returns.receive'], [2], 'assigned_warehouses'), 1)).toBe(false)
  expect(canReceiveReturns(actor(['returns.manage'], [1]), 1)).toBe(false)
  expect(canReadReturns(actor(['returns.receive'], [], 'assigned_warehouses'))).toBe(false)
  expect(canReadReturns(actor(['returns.manage'], [], 'none'))).toBe(false)
  expect(canActOnReturn(actor(['returns.manage']), legacy, 'approve_legacy')).toBe(true)
  expect(canActOnReturn(actor(['returns.manage']), legacy, 'refund' as never)).toBe(false)
  expect(canActOnReturn(actor(['orders.refund']), legacy, 'approve_legacy')).toBe(false)
  const received = {
    ...staff,
    status: 'received',
    staff_capabilities: {
      ...staff.staff_capabilities,
      can_quote_refund: true,
      can_execute_refund: true,
      can_view_bank_details: false,
    },
  }
  expect(canActOnReturn(actor(['returns.manage']), received, 'quote_refund')).toBe(true)
  expect(canActOnReturn(actor(['returns.manage']), received, 'execute_refund')).toBe(false)
  expect(canActOnReturn(actor(['orders.refund']), received, 'execute_refund')).toBe(true)
  expect(
    canActOnReturn(
      actor(['orders.refund']),
      { ...received, method: { ...received.method, kind: 'bank_transfer' } },
      'execute_refund'
    )
  ).toBe(false)
})

it('separates session, actor, country, authorization, filters and negotiated representations', () => {
  const scope = returnScope('SA')
  const keys = [
    partialReturnsKeys.detail(scope, 201),
    partialReturnsKeys.detail({ ...scope, session: 2 }, 201),
    partialReturnsKeys.detail({ ...scope, actorId: 2 }, 201),
    partialReturnsKeys.detail({ ...scope, countryCode: 'AE' }, 201),
    partialReturnsKeys.detail({ ...scope, authorization: 2 }, 201),
    returnRequestsKeys.detail(201),
    partialReturnsKeys.list(scope, {}),
    partialReturnsKeys.list(scope, { view: 'expected', warehouse_id: 1 }),
  ]
  expect(new Set(keys.map((key) => JSON.stringify(key))).size).toBe(keys.length)
  expect(JSON.stringify(keys)).not.toContain('synthetic-session')
})

it('evicts only identity-dependent domains on permission/assignment changes and rejects stale scopes', () => {
  const old = returnScope('SA')
  queryClient.setQueryData(partialReturnsKeys.detail(old, 201), staff)
  queryClient.setQueryData(ordersKeys.detail(10517, 'SA'), { private: true })
  queryClient.setQueryData(['catalogue'], 'keep')
  useAuth
    .getState()
    .setVerifiedReturnAccess('synthetic-session', { read_scope: 'assigned_warehouses', warehouse_ids: [1] })
  expect(queryClient.getQueryData(partialReturnsKeys.detail(old, 201))).toBeUndefined()
  expect(queryClient.getQueryData(ordersKeys.detail(10517, 'SA'))).toBeUndefined()
  expect(queryClient.getQueryData(['catalogue'])).toBe('keep')
  expect(isReturnScopeCurrent(old)).toBe(false)
  const next = returnScope('SA')
  useAuth.getState().setVerifiedPermissions('synthetic-session', [])
  expect(isReturnScopeCurrent(next)).toBe(false)
  expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
})

it('discards in-flight reads at logout and same-token storage session replacement', async () => {
  const old = returnScope('SA')
  let finish!: (value: string) => void
  const pending = queryClient
    .fetchQuery({
      queryKey: partialReturnsKeys.detail(old, 201),
      queryFn: () =>
        new Promise<string>((resolve) => {
          finish = resolve
        }),
    })
    .catch(() => undefined)
  useAuth.getState().logout()
  finish('late private response')
  await pending
  expect(queryClient.getQueryData(partialReturnsKeys.detail(old, 201))).toBeUndefined()
  expect(isReturnScopeCurrent(old)).toBe(false)
  localStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify({ token: 'synthetic-session', admin: { id: 1, name: 'Synthetic', email: '', roles: [] } })
  )
  useAuth.getState().syncFromStorage()
  expect(useAuth.getState().returnAccess).toBeNull()
  expect(isReturnScopeCurrent(old)).toBe(false)
})

it('invalidates only affected return/list/order aggregates; stale commands cannot reconcile', async () => {
  const client = new QueryClient()
  const scope = returnScope('SA')
  const affected = [
    partialReturnsKeys.detail(scope, 201),
    partialReturnsKeys.list(scope, {}),
    ordersKeys.detail(10517, 'SA'),
    ordersKeys.lists('SA'),
  ]
  const unaffected = [
    partialReturnsKeys.detail(scope, 202),
    ordersKeys.detail(999, 'SA'),
    ordersKeys.detail(10517, 'AE'),
    ['catalogue'],
  ]
  for (const key of [...affected, ...unaffected]) client.setQueryData(key, {})
  await invalidateReturnCommand(client, scope, 201, 10517)
  for (const key of affected) expect(client.getQueryState(key)?.isInvalidated).toBe(true)
  for (const key of unaffected) expect(client.getQueryState(key)?.isInvalidated).toBe(false)
  useAuth.getState().logout()
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  await invalidateReturnCommand(client, scope, 202, 999)
  expect(invalidate).not.toHaveBeenCalled()
  client.clear()
})

it('discards late quotes after edits and session changes without caching tokens', async () => {
  let finish!: (value: ReturnType<typeof quoteSchema.parse>) => void
  const spy = vi.spyOn(partialReturnsService, 'quote').mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const quotes = createReturnQuoteRequest(returnScope('SA'), 201)
  const pending = quotes.request(quoteInputSchema.parse(fixtures.S3[0]))
  quotes.cancel()
  finish(quoteSchema.parse(fixtures.S3[1].data))
  expect(await pending).toBeNull()
  const next = quotes.request(quoteInputSchema.parse(fixtures.S3[0]))
  useAuth.getState().logout()
  finish(quoteSchema.parse(fixtures.S3[1].data))
  expect(await next).toBeNull()
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
  spy.mockRestore()
})
