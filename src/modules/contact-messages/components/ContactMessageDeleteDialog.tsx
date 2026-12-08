import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import DeleteAlert, { type DeleteAlertRef } from '@/components/shared/DeleteAlert'
import { getApiErrorMessage } from '@/utils/error/api-error.helpers'
import { useDeleteContactMessage } from '../hooks/useContactMessages'
import type { ContactMessage } from '../types/contact-message.types'
import { hasTrustworthyContactMessage } from '../utils/contact-message-freshness'
import { useDashboardCountry } from '@/modules/countries/dashboard-country'

export function ContactMessageDeleteDialog({
  target,
  onClose,
  onDeleted,
  disabled = false,
  requireDetail = false,
}: {
  target: ContactMessage
  onClose: () => void
  onDeleted: () => void
  disabled?: boolean
  requireDetail?: boolean
}) {
  const { t } = useTranslation()
  const alert = useRef<DeleteAlertRef>(null)
  const lock = useRef(false)
  const mounted = useRef(true)
  const mutation = useDeleteContactMessage(target.id)
  const client = useQueryClient()
  const code = useDashboardCountry()?.code
  useEffect(() => {
    mounted.current = true
    alert.current?.handleOpen(true)
    return () => {
      mounted.current = false
    }
  }, [])
  const remove = async () => {
    if (lock.current || mutation.isPending || disabled) return
    // Index deletion uses its list record; Detail requires a trustworthy Show cache.
    if (requireDetail && !hasTrustworthyContactMessage(client, target.id, code)) return
    lock.current = true
    try {
      await mutation.mutateAsync(undefined)
      if (!mounted.current) return
      alert.current?.close()
      onDeleted()
    } catch {
      // The dialog renders safe mutation feedback and stays open for retry.
    } finally {
      lock.current = false
    }
  }
  return (
    <DeleteAlert
      ref={alert}
      title={t('contactMessages.deleteTitle', { id: target.id })}
      body={
        <>
          <p>{t('contactMessages.deleteDescription')}</p>
          <p className="mt-2 break-words" dir="auto">
            {target.subject}
          </p>
          {mutation.error ? (
            <p role="alert" className="mt-2 text-destructive">
              {getApiErrorMessage(mutation.error, t('contactMessages.feedback.deleteError'))}
            </p>
          ) : null}
        </>
      }
      isPending={mutation.isPending}
      disabled={disabled}
      confirmLabel={t('contactMessages.confirmDelete')}
      cancelLabel={t('contactMessages.cancel')}
      pendingLabel={t('contactMessages.deleting')}
      onDelete={remove}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    />
  )
}
