import * as dashboard from '@/modules/countries/dashboard-country'
import { scopedKey } from '@/modules/countries/country-operation'
import type { Country } from '@/modules/countries/country-contract'
import { useAuth } from '@/store/auth'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import '@/config/i18'
import { loyaltyService } from '@/modules/loyalty/api/loyalty.service'
import { loyaltyKeys } from '@/modules/loyalty/queries/loyalty.keys'
import type { LoyaltySettings, LoyaltyVersionsPage } from '@/modules/loyalty/types/loyalty.types'
import { useUpdateLoyaltySettings } from './useUpdateLoyaltySettings'

vi.mock('@/modules/countries/useDashboardCountryRecord', () => ({
  useDashboardCountryRecord: () => ({ country: { id: 3, currency: { decimals: 3 } } }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const settings: LoyaltySettings = {
  versionId: 30,
  isEnabled: true,
  amountPerPoint: '11.00',
  redeemPoints: 100,
  redeemAmount: '5.00',
  maxRedeemPercent: 50,
  minRedeemPoints: 100,
  validityMonths: 12,
  expiryWarningDays: 30,
  valuePerPoint: 0.05,
  effectiveReturnPercent: 0.4545,
  launchDate: '2026-11-11T21:23:22+03:00',
  savedAt: '2026-11-13T17:23:02+03:00',
}

describe('useUpdateLoyaltySettings', () => {
  afterEach(() => vi.restoreAllMocks())

  it('writes the authoritative settings response and invalidates only history', async () => {
    vi.spyOn(loyaltyService, 'updateSettings').mockResolvedValue(settings)
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    client.setQueryData(['unrelated'], 'preserved')
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(useUpdateLoyaltySettings, { wrapper })

    await act(() =>
      result.current.mutateAsync({
        versionId: 29,
        isEnabled: true,
        amountPerPoint: '11',
        redeemPoints: 100,
        redeemAmount: '5',
        maxRedeemPercent: 50,
        minRedeemPoints: 100,
        validityMonths: 12,
        expiryWarningDays: 30,
      })
    )

    expect(client.getQueryData(loyaltyKeys.settings())).toEqual(settings)
    expect(client.getQueryData(['unrelated'])).toBe('preserved')
    expect(invalidate).toHaveBeenCalledWith({ queryKey: loyaltyKeys.histories(), refetchType: 'active' })
  })

  it('reconciles a pending settings update with only the original country and history', async () => {
    const original = useAuth.getState()
    useAuth.setState({ isAuthenticated: true, countryProfile: 'legacy' })
    try {
      const selection = vi.spyOn(dashboard, 'useDashboardCountry').mockReturnValue({ code: 'KW' } as Country)
      let finish!: (value: LoyaltySettings) => void
      const request = vi.spyOn(loyaltyService, 'updateSettings').mockImplementation(
        () =>
          new Promise((resolve) => {
            finish = resolve
          })
      )
      const client = new QueryClient()
      const history = loyaltyKeys.history(1, 20)
      for (const code of ['KW', 'AE']) client.setQueryData(scopedKey(history, code), { items: [] })
      const wrapper = ({ children }: PropsWithChildren) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      )
      const { result, rerender } = renderHook(useUpdateLoyaltySettings, { wrapper })
      act(() => result.current.mutate({ ...settings, validityMonths: 12, expiryWarningDays: 30 }))
      await waitFor(() => expect(request).toHaveBeenCalledOnce())
      selection.mockReturnValue({ code: 'AE' } as Country)
      rerender()
      await act(async () => finish(settings))
      expect(client.getQueryData(scopedKey(loyaltyKeys.settings(), 'KW'))).toEqual(settings)
      expect(client.getQueryData(scopedKey(loyaltyKeys.settings(), 'AE'))).toBeUndefined()
      expect(client.getQueryState(scopedKey(history, 'KW'))?.isInvalidated).toBe(true)
      expect(client.getQueryState(scopedKey(history, 'AE'))?.isInvalidated).toBe(false)
    } finally {
      useAuth.setState(original)
    }
  })
  it('does not change settings or fabricate history when a save fails', async () => {
    const error = new Error('save failed')
    vi.spyOn(loyaltyService, 'updateSettings').mockRejectedValue(error)
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    const existingSettings = { ...settings, versionId: 29 }
    const history: LoyaltyVersionsPage = {
      items: [],
      meta: { current_page: 1, last_page: 1, per_page: 20, total: 0 },
    }
    client.setQueryData(loyaltyKeys.settings(), existingSettings)
    client.setQueryData(loyaltyKeys.history(1, 20), history)
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(useUpdateLoyaltySettings, { wrapper })

    await expect(
      act(() =>
        result.current.mutateAsync({
          versionId: 29,
          isEnabled: true,
          amountPerPoint: '11',
          redeemPoints: 100,
          redeemAmount: '5',
          maxRedeemPercent: 50,
          minRedeemPoints: 100,
          validityMonths: 12,
          expiryWarningDays: 30,
        })
      )
    ).rejects.toBe(error)

    expect(client.getQueryData(loyaltyKeys.settings())).toEqual(existingSettings)
    expect(client.getQueryData(loyaltyKeys.history(1, 20))).toEqual(history)
    expect(invalidate).not.toHaveBeenCalled()
  })
})
