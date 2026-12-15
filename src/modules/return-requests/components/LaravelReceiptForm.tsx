import { useEffect, useState } from 'react'
import type { ReturnItem } from '../api/laravel-returns.service'
import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import type { PrepareReturnCommand, ReturnDetail } from '../api/laravel-returns.service'
export const qtyKeys = ['qty_sellable', 'qty_damaged', 'qty_not_matching'] as const
export const qtyLabels = ['sellable', 'damaged', 'nonmatching']
function ReceiptLine({ item }: { item: ReturnItem }) {
  const { t } = useTranslation(),
    [files, setFiles] = useState<File[]>([]),
    [urls, setUrls] = useState<string[]>([]),
    [counts, setCounts] = useState([0, 0, 0])
  useEffect(() => {
    const next = files.map((f) => URL.createObjectURL(f))
    setUrls(next)
    return () => next.forEach((url) => URL.revokeObjectURL(url))
  }, [files])
  const missing = item.qty_approved! - counts.reduce((a, b) => a + b, 0)
  return (
    <fieldset className="space-y-3 rounded-md border p-4">
      <legend>{item.product_name}</legend>
      {qtyKeys.map((k, i) => (
        <label className="block" key={k}>
          {t('returnRequests.receipt.' + qtyLabels[i])}
          <Input
            type="number"
            min={0}
            max={item.qty_approved!}
            step={1}
            required
            defaultValue={0}
            name={item.id + '-' + k}
            onChange={(e) => {
              const next = [...counts]
              next[i] = e.target.valueAsNumber
              setCounts(next)
            }}
          />
        </label>
      ))}
      <p>
        {t('returnRequests.receipt.missing')} {Number.isFinite(missing) ? missing : '—'}
      </p>
      <label>
        {t('returnRequests.receipt.note')}
        <Input name={item.id + '-notes'} maxLength={500} />
      </label>
      <label>
        {t('returnRequests.laravel.photos')}
        <Input
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.heic,image/jpeg,image/png,image/heic"
          required={counts[1] + counts[2] > 0}
          name={item.id + '-photos'}
          onChange={(e) => {
            const selected = Array.from(e.target.files ?? [])
            e.target.setCustomValidity(
              selected.length > 4 ||
                selected.some(
                  (f) =>
                    !f.size ||
                    f.size > 5000000 ||
                    !/\.(jpe?g|png|heic)$/i.test(f.name) ||
                    (f.type !== '' && !['image/jpeg', 'image/png', 'image/heic'].includes(f.type))
                )
                ? t('returnRequests.laravel.photos')
                : ''
            )
            setFiles(selected)
          }}
        />
      </label>
      {urls.map((url, i) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          <img className="size-16 object-cover" src={url} alt={files[i]?.name ?? ''} />
        </a>
      ))}
    </fieldset>
  )
}
export function ReceiptForm({ detail, prepare }: { detail: ReturnDetail; prepare: PrepareReturnCommand }) {
  const { t } = useTranslation(),
    [invalid, setInvalid] = useState(false)
  const items = detail.items.filter((i) => Number(i.qty_approved) > 0)
  if (!items.length || detail.items.some((i) => !Number.isSafeInteger(i.qty_approved) || Number(i.qty_approved) < 0))
    return null
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        const fields = new FormData(e.currentTarget),
          body = new FormData(),
          summary: string[] = []
        for (const [index, item] of items.entries()) {
          const prefix = 'lines[' + index + ']',
            get = (key: string) => String(fields.get(item.id + '-' + key) ?? '')
          const counts = qtyKeys.map((k) => Number(get(k))),
            missing = item.qty_approved! - counts.reduce((a, b) => a + b, 0)
          if (missing < 0 || counts.some((n) => !Number.isSafeInteger(n) || n < 0)) {
            setInvalid(true)
            return
          }
          body.set(prefix + '[return_item_id]', String(item.id))
          qtyKeys.forEach((k) => body.set(prefix + '[' + k + ']', get(k)))
          body.set(prefix + '[notes]', get('notes'))
          for (const f of fields.getAll(item.id + '-photos'))
            if (f instanceof File && f.size) body.append(prefix + '[photos][]', f)
          summary.push(
            item.product_name +
              ' · ' +
              counts.map((v, i) => t('returnRequests.receipt.' + qtyLabels[i]) + ' ' + v).join(' · ') +
              ' · ' +
              t('returnRequests.receipt.missing') +
              ' ' +
              missing
          )
        }
        setInvalid(false)
        prepare({ action: 'receive', body }, summary.join('\n'))
      }}
    >
      {items.map((item) => (
        <ReceiptLine item={item} key={item.id} />
      ))}
      {invalid && <p role="alert">{t('returnRequests.receipt.quantityError')}</p>}
      <Button type="submit">{t('returnRequests.receipt.prepare')}</Button>
    </form>
  )
}
