import { useQueryClient } from '@tanstack/react-query'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useAuth } from '@/store/auth'
import { authorizedCountries } from '@/modules/countries/country-contract'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { staticPagesService } from '@/modules/static-pages/api/static-pages.service'
import { staticPagesKeys } from '@/modules/static-pages/queries/static-pages.keys'
import type { StaticPageUpdatePayload } from '@/modules/static-pages/types/static-page.types'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'

export function useUpdateStaticPage(id: number) {
  const code = useDashboardCountry()?.code
  const session = useRef(useAuth.getState().sessionVersion).current
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationFn: async (payload: StaticPageUpdatePayload) => {
      const updated = await (code
        ? staticPagesService.update(id, payload, code)
        : staticPagesService.update(id, payload))
      if (updated) return updated
      const state = useAuth.getState()
      if (
        state.sessionVersion !== session ||
        (code &&
          (!state.countryProfile ||
            typeof state.countryProfile !== 'object' ||
            !authorizedCountries(state.countryProfile).some((country) => country.code === code)))
      )
        throw new Error('Country access changed')
      return queryClient.fetchQuery({
        queryKey: scopedKey(staticPagesKeys.detail(id), code),
        queryFn: async ({ signal }) => {
          const page = await (code ? staticPagesService.show(id, signal, code) : staticPagesService.show(id, signal))
          const current = useAuth.getState()
          if (
            current.sessionVersion !== session ||
            (code &&
              (!current.isAuthenticated ||
                !current.countryProfile ||
                typeof current.countryProfile !== 'object' ||
                !authorizedCountries(current.countryProfile).some((country) => country.code === code)))
          )
            throw new Error('Country access changed')
          return page
        },
      })
    },
    onSuccess: async (page) => {
      queryClient.setQueryData(scopedKey(staticPagesKeys.detail(page.id), code), page)
      await queryClient.invalidateQueries({ queryKey: scopedKey(staticPagesKeys.lists(), code) })
      toast.success(t('staticPages.feedback.updated'))
    },
    onError: (error) => toastApiError(error, t('staticPages.feedback.updateError')),
  })
}
