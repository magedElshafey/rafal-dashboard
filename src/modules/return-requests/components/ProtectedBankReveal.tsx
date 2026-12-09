import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { useAuth } from '@/store/auth'
import { partialReturnsService } from '../api/partial-returns.service'
import { returnScope, isReturnScopeCurrent } from '../queries/partial-returns.keys'
import { canActOnReturn } from '../utils/partial-return-access'
import type { BankDetails, StaffReturn } from '../types/partial-return.types'

export function ProtectedBankReveal({
  detail,
  countryCode,
  disabled,
  onAuthorized,
}: {
  detail: StaffReturn
  countryCode: string
  disabled: boolean
  onAuthorized: (expires: number) => void
}) {
  const { t } = useTranslation(),
    actor = useAuth()
  const [open, setOpen] = useState(false),
    [revealed, setSecret] = useState<{ identity: string; value: BankDetails } | null>(null),
    [failed, setFailed] = useState(false)
  const scope = returnScope(countryCode)
  const identity = JSON.stringify([
    scope,
    detail.id,
    detail.version,
    detail.order_version,
    detail.method,
    detail.staff_capabilities.can_view_bank_details,
    detail.status,
  ])
  const allowed = !disabled && isReturnScopeCurrent(scope) && canActOnReturn(actor, detail, 'view_bank_details')
  const secret = allowed && revealed?.identity === identity ? revealed.value : null
  const notify = useRef(onAuthorized)
  const trigger = useRef<HTMLButtonElement>(null)
  notify.current = onAuthorized
  useEffect(() => {
    setSecret(null)
    setOpen(false)
    notify.current(0)
  }, [identity, allowed])
  useEffect(() => {
    if (!open || !allowed) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    setSecret(null)
    setFailed(false)
    void (async () => {
      try {
        const result = await partialReturnsService.bankDetails(detail.id, { countryCode, signal: controller.signal })
        if (
          controller.signal.aborted ||
          !isReturnScopeCurrent(scope) ||
          !canActOnReturn(useAuth.getState(), detail, 'view_bank_details')
        )
          return
        const expires = Date.parse(result.expires_at)
        if (expires <= Date.now()) {
          setFailed(true)
          notify.current(0)
          return
        }
        setSecret({ identity, value: result })
        notify.current(expires)
        timer = setTimeout(
          () => {
            setSecret(null)
            setFailed(true)
            notify.current(0)
          },
          Math.min(expires - Date.now(), 2147483647)
        )
      } catch {
        if (!controller.signal.aborted) {
          setFailed(true)
          notify.current(0)
        }
      }
    })()
    return () => {
      controller.abort()
      clearTimeout(timer)
      setSecret(null)
    }
    // identity includes every non-secret scope/destination/capability input.
  }, [open, allowed, identity])
  return (
    <>
      <Button ref={trigger} type="button" variant="outline" disabled={!allowed} onClick={() => setOpen(true)}>
        {t('returnRequests.refund.reveal')}
      </Button>
      <Dialog
        open={open && allowed}
        onOpenChange={(value) => {
          if (!value) setSecret(null)
          setOpen(value)
        }}
      >
        <DialogContent
          showCloseButton={false}
          dir={t('returnRequests.direction')}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            trigger.current?.focus()
          }}
        >
          <DialogTitle>{t('returnRequests.refund.reveal')}</DialogTitle>
          <DialogDescription>{t('returnRequests.refund.privateBank')}</DialogDescription>
          {failed ? (
            <p role="alert">{t('returnRequests.refund.bankUnavailable')}</p>
          ) : secret ? (
            <div data-private-bank className="space-y-3">
              <p>
                <bdi>{secret.account_holder}</bdi>
              </p>
              <p className="break-all">
                <bdi>{secret.iban}</bdi>
              </p>
            </div>
          ) : (
            <p role="status">{t('returnRequests.loading')}</p>
          )}
          <Button
            type="button"
            onClick={() => {
              setSecret(null)
              setOpen(false)
            }}
          >
            {t('returnRequests.actions.cancel')}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  )
}
