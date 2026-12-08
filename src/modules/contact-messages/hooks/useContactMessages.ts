import { useQuery, useQueryClient } from '@tanstack/react-query'
import { scopedKey, useCountryOperationMutation } from '@/modules/countries/country-operation'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useInfinitePaginatedQuery } from '@/hooks/queries/useInfinitePaginatedQuery'
import { contactMessagesService } from '../api/contact-messages.service'
import { contactMessagesKeys } from '../queries/contact-messages.keys'
import type { ContactMessagesFilters, ContactMessageWritableStatus } from '../types/contact-message.types'
import { emptyContactMessagesFilters, validContactMessagesCreatedRange } from '../utils/contact-message-filters'

export function useContactMessages(filters: ContactMessagesFilters = emptyContactMessagesFilters) {
  const code = useDashboardCountry()?.code
  return useInfinitePaginatedQuery({
    queryKey: scopedKey(contactMessagesKeys.list(filters), code),
    queryFn: (page, signal) =>
      code
        ? contactMessagesService.list(page, signal, filters, code)
        : contactMessagesService.list(page, signal, filters),
    enabled: validContactMessagesCreatedRange(filters),
    retry: false,
  })
}
export function useContactMessage(id: number) {
  const code = useDashboardCountry()?.code
  return useQuery({
    queryKey: scopedKey(contactMessagesKeys.detail(id), code),
    queryFn: ({ signal }) =>
      code ? contactMessagesService.show(id, signal, code) : contactMessagesService.show(id, signal),
    enabled: Number.isSafeInteger(id) && id > 0,
    retry: false,
  })
}
export function useUpdateContactMessageStatus(id: number) {
  const code = useDashboardCountry()?.code
  const client = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationKey: scopedKey(contactMessagesKeys.mutation(id), code),
    mutationFn: (status: ContactMessageWritableStatus) =>
      code ? contactMessagesService.updateStatus(id, status, code) : contactMessagesService.updateStatus(id, status),
    retry: false,
    onSuccess: async (response) => {
      void client.cancelQueries({ queryKey: scopedKey(contactMessagesKeys.detail(id), code), exact: true })
      client.setQueryData(scopedKey(contactMessagesKeys.detail(id), code), response.detail)
      toast.success(t('contactMessages.feedback.updated'))
      await client.invalidateQueries({ queryKey: scopedKey(contactMessagesKeys.lists(), code) })
    },
  })
}
export function useDeleteContactMessage(id: number) {
  const code = useDashboardCountry()?.code
  const client = useQueryClient()
  const { t } = useTranslation()
  return useCountryOperationMutation(code, {
    mutationKey: scopedKey(contactMessagesKeys.mutation(id), code),
    mutationFn: () => (code ? contactMessagesService.delete(id, code) : contactMessagesService.delete(id)),
    retry: false,
    onSuccess: async () => {
      void client.cancelQueries({ queryKey: scopedKey(contactMessagesKeys.detail(id), code), exact: true })
      client.removeQueries({ queryKey: scopedKey(contactMessagesKeys.detail(id), code), exact: true })
      toast.success(t('contactMessages.feedback.deleted'))
      await client.invalidateQueries({ queryKey: scopedKey(contactMessagesKeys.lists(), code) })
    },
  })
}
