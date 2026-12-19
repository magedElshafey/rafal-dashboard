import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { canAccessStaffAction } from '@/modules/auth/utils/staff-authorization'
import { useAuth } from '@/store/auth'
import { useUpdateOrderCod } from '../hooks/useOrders'
import type { OrderDetail } from '../types/order.types'
import { canUpdateCod, type CodAction } from '../utils/order-cod'

export function OrderCodActions({ order, refreshing }: { order: OrderDetail; refreshing: boolean }) {
  const { t } = useTranslation()
  const authorized = useAuth((state) => canAccessStaffAction(state, 'orders.update-status'))
  const mutation = useUpdateOrderCod(order.id)
  const [action, setAction] = useState<CodAction | null>(null)
  const [note, setNote] = useState('')
  const lock = useRef(false)
  const collected = canUpdateCod(order, 'collected')
  const notCollected = canUpdateCod(order, 'not-collected')
  const currentEligible = action !== null && canUpdateCod(order, action)

  const submit = async () => {
    if (!action || !authorized || !currentEligible || refreshing || mutation.isPending || lock.current) return
    lock.current = true
    try {
      await mutation.mutateAsync(action, note)
      setAction(null)
    } catch {
      /* Keep the confirmation open with localized feedback. */
    } finally {
      lock.current = false
    }
  }
  if (!authorized || (!collected && !notCollected)) return null
  return (
    <>
      {collected ? (
        <Button
          disabled={refreshing || mutation.isPending}
          onClick={() => {
            mutation.reset()
            setNote('')
            setAction('collected')
          }}
        >
          {t('orders.cod.collected')}
        </Button>
      ) : null}
      {notCollected ? (
        <Button
          variant="destructive"
          disabled={refreshing || mutation.isPending}
          onClick={() => {
            mutation.reset()
            setNote('')
            setAction('not-collected')
          }}
        >
          {t('orders.cod.notCollected')}
        </Button>
      ) : null}
      <Dialog
        open={action !== null}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending && !lock.current) setAction(null)
        }}
      >
        <DialogContent showCloseButton={false} dir={t('orders.direction')}>
          <DialogTitle>{t(action === 'collected' ? 'orders.cod.collected' : 'orders.cod.notCollected')}</DialogTitle>
          <DialogDescription>
            {t(action === 'collected' ? 'orders.cod.collectedDescription' : 'orders.cod.notCollectedDescription', {
              number: order.displayNumber,
            })}
          </DialogDescription>
          <label className="block space-y-2 text-sm">
            <span>{t('orders.cod.note')}</span>
            <Textarea value={note} onChange={(event) => setNote(event.target.value)} disabled={mutation.isPending} />
          </label>
          {mutation.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {t('orders.cod.error')}
            </p>
          ) : null}
          {!currentEligible ? (
            <p role="alert" className="text-sm text-destructive">
              {t('orders.cod.unavailable')}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" disabled={mutation.isPending} onClick={() => setAction(null)}>
              {t('orders.close')}
            </Button>
            <Button
              variant={action === 'not-collected' ? 'destructive' : 'default'}
              disabled={!currentEligible || refreshing || mutation.isPending}
              onClick={() => void submit()}
            >
              {t(mutation.isPending ? 'orders.cod.submitting' : 'orders.cod.confirm')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
