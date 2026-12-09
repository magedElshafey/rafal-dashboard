import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/store/auth'
import { partialReturnsService } from '../api/partial-returns.service'
import { isReturnScopeCurrent, returnScope } from '../queries/partial-returns.keys'
import { canActOnReturn } from '../utils/partial-return-access'
import type { StaffReturn, WarehouseReturn } from '../types/partial-return.types'
import type { EvidenceCondition, ReceiptUpload } from '../utils/return-receipt-form'

export function useReceiptUploads(
  detail: StaffReturn | WarehouseReturn,
  countryCode: string,
  enabled: boolean,
  onEdit: () => void
) {
  const [uploads, setUploads] = useState<ReceiptUpload[]>([])
  const current = useRef(uploads)
  const controllers = useRef(new Map<string, AbortController>())
  const [scope] = useState(() => returnScope(countryCode))
  const [failed, setFailed] = useState(false)
  const alive = useRef(true)
  const update = (fn: (items: ReceiptUpload[]) => ReceiptUpload[]) => {
    current.current = fn(current.current)
    setUploads(current.current)
    onEdit()
  }
  const allowed = () =>
    alive.current && enabled && isReturnScopeCurrent(scope) && canActOnReturn(useAuth.getState(), detail, 'receive')
  useEffect(() => {
    alive.current = true
    const active = controllers.current
    return () => {
      alive.current = false
      active.forEach((c) => c.abort())
      active.clear()
    }
  }, [])
  useEffect(() => {
    if (!enabled) controllers.current.forEach((c) => c.abort())
  }, [enabled])
  const upload = async (entry: ReceiptUpload) => {
    if (!allowed() || controllers.current.has(entry.key)) return
    const controller = new AbortController()
    controllers.current.set(entry.key, controller)
    update((items) => items.map((u) => (u.key === entry.key ? { ...u, status: 'pending' } : u)))
    try {
      const result = await partialReturnsService.uploadEvidence(
        detail.order_number,
        { order_line_id: entry.lineId, purpose: 'warehouse_receipt', return_id: detail.id, condition: entry.condition },
        entry.file,
        entry.key,
        { countryCode, signal: controller.signal }
      )
      if (allowed() && !controller.signal.aborted)
        update((items) => items.map((u) => (u.key === entry.key ? { ...u, status: 'uploaded', id: result.id } : u)))
    } catch {
      if (alive.current && isReturnScopeCurrent(scope))
        update((items) => items.map((u) => (u.key === entry.key ? { ...u, status: 'failed' } : u)))
    } finally {
      controllers.current.delete(entry.key)
      if (controller.signal.aborted && alive.current && isReturnScopeCurrent(scope))
        update((items) =>
          items.map((u) => (u.key === entry.key && u.status === 'pending' ? { ...u, status: 'failed' } : u))
        )
    }
  }
  const add = (lineId: number, condition: EvidenceCondition, files: File[]) => {
    if (!allowed()) return
    if (
      current.current.filter((u) => u.lineId === lineId).length + files.length > 4 ||
      files.some(
        (file) => !['image/jpeg', 'image/png', 'image/heic'].includes(file.type) || file.size < 1 || file.size > 5000000
      )
    ) {
      setFailed(true)
      return
    }
    setFailed(false)
    const entries: ReceiptUpload[] = files.map((file) => ({
      file,
      key: crypto.randomUUID(),
      lineId,
      condition,
      status: 'pending',
    }))
    update((items) => [...items, ...entries])
    entries.forEach((entry) => void upload(entry))
  }
  const remove = async (entry: ReceiptUpload) => {
    if (!allowed() || controllers.current.has(entry.key) || entry.status === 'removing') return
    // Unknown remote IDs cannot be deleted. Discard the local failed selection;
    // any unacknowledged staged bytes remain subject to server expiry/quota.
    if (!entry.id) {
      update((items) => items.filter((u) => u.key !== entry.key))
      return
    }
    const controller = new AbortController()
    controllers.current.set(entry.key, controller)
    update((items) => items.map((u) => (u.key === entry.key ? { ...u, status: 'removing' } : u)))
    try {
      await partialReturnsService.removeEvidence(detail.order_number, entry.id, entry.key, {
        countryCode,
        signal: controller.signal,
      })
      if (allowed()) {
        update((items) => items.filter((u) => u.key !== entry.key))
        setFailed(false)
      }
    } catch {
      if (alive.current && isReturnScopeCurrent(scope)) {
        update((items) => items.map((u) => (u.key === entry.key ? { ...u, status: 'remove_failed' } : u)))
        setFailed(true)
      }
    } finally {
      controllers.current.delete(entry.key)
    }
  }
  return { uploads, add, retry: upload, remove, failed }
}
