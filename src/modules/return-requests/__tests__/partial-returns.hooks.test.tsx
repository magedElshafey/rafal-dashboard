import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { useAuth } from '@/store/auth'
import { usePartialReturnCommand, usePartialReturns } from '../hooks/usePartialReturns'
import { partialReturnsService } from '../api/partial-returns.service'
import { commandResultSchema, staffReturnSchema, staffLegacyReturnSchema } from '../schemas/partial-return.schema'
import { reviewInputSchema } from '../schemas/partial-return.commands'
import fixtures from './partial-returns-contract.fixture.json'

const detail = staffReturnSchema.parse(fixtures.S2[0].data)
const command = {
  action: 'review' as const,
  key: '00000000-0000-4000-8000-000000000001',
  data: reviewInputSchema.parse(fixtures.S4[0]),
}
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return { client, wrapper }
}
beforeEach(() => {
  vi.restoreAllMocks()
  useAuth.setState({
    admin: { id: 1, name: 'Synthetic', email: '', roles: [] },
    isAuthenticated: true,
    token: 'synthetic',
    countryProfile: 'legacy',
    sessionVersion: 1,
    returnAuthorizationGeneration: 1,
    returnAccess: { read_scope: 'country', warehouse_ids: [] },
    effectivePermissions: ['returns.manage'],
    verifiedRoles: [],
  })
})

it('retains originating mutation scope across an auth rerender and suppresses reconciliation', async () => {
  const { client, wrapper } = setup()
  let finish!: (value: Awaited<ReturnType<typeof partialReturnsService.review>>) => void
  const review = vi.spyOn(partialReturnsService, 'review').mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve
      })
  )
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  const { result, unmount } = renderHook(() => usePartialReturnCommand('SA', detail), { wrapper })
  let pending!: ReturnType<typeof result.current.mutateAsync>
  act(() => {
    pending = result.current.mutateAsync(command)
  })
  await waitFor(() => expect(review).toHaveBeenCalledTimes(1))
  act(() => {
    useAuth.setState({ sessionVersion: 2, returnAuthorizationGeneration: 2 })
  })
  await act(async () => {
    finish({ result: commandResultSchema.parse(fixtures.S4[1].data), reconciliationRequired: false })
    await pending
  })
  expect(invalidate).not.toHaveBeenCalled()
  unmount()
  client.clear()
})

it('blocks partial-return commands for legacy records and expected reads without assignment', async () => {
  const { client, wrapper } = setup()
  const review = vi.spyOn(partialReturnsService, 'review')
  const list = vi.spyOn(partialReturnsService, 'list')
  const legacy = renderHook(() => usePartialReturnCommand('SA', staffLegacyReturnSchema.parse(fixtures.legacy.data)), {
    wrapper,
  })
  await act(async () => {
    await expect(legacy.result.current.mutateAsync(command)).rejects.toThrow('unavailable')
  })
  expect(review).not.toHaveBeenCalled()
  const expected = renderHook(() => usePartialReturns('SA', { view: 'expected', warehouse_id: 1 }), { wrapper })
  expect(expected.result.current.fetchStatus).toBe('idle')
  expect(list).not.toHaveBeenCalled()
  legacy.unmount()
  expected.unmount()
  client.clear()
})
