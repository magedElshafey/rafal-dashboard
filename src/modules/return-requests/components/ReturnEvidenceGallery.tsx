import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from '@/components/ui/dialog'
import { partialReturnsService } from '../api/partial-returns.service'

function Evidence({ id, orderNumber, countryCode }: { id: number; orderNumber: string; countryCode: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [media, setMedia] = useState<{ url: string; preview: boolean; extension: string } | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    let url: string | undefined
    setFailed(false)
    setMedia(null)
    void (async () => {
      try {
        const context = { countryCode, signal: controller.signal }
        const metadata = await partialReturnsService.evidence(orderNumber, id, context)
        const blob = await partialReturnsService.evidenceContent(orderNumber, id, context)
        if (controller.signal.aborted) return
        url = URL.createObjectURL(blob)
        setMedia({
          url,
          preview: metadata.preview_supported && metadata.media_type !== 'image/heic',
          extension: metadata.media_type.split('/')[1],
        })
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      }
    })()
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [open, id, orderNumber, countryCode])
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" type="button">
          {t('returnRequests.review.evidence', { id })}
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} dir={t('returnRequests.direction')}>
        <DialogTitle>{t('returnRequests.review.evidence', { id })}</DialogTitle>
        <DialogDescription>{t('returnRequests.review.privateEvidence')}</DialogDescription>
        <div className="min-h-48">
          {failed ? (
            <p role="alert">{t('returnRequests.review.evidenceFailed')}</p>
          ) : !media ? (
            <p role="status">{t('returnRequests.loading')}</p>
          ) : (
            <>
              {media.preview ? (
                <img
                  className="max-h-[60dvh] w-full object-contain"
                  src={media.url}
                  alt={t('returnRequests.review.evidence', { id })}
                  onError={() => setMedia({ ...media, preview: false })}
                />
              ) : (
                <p>{t('returnRequests.review.previewUnavailable')}</p>
              )}
              <Button asChild variant="outline">
                <a href={media.url} download={`evidence-${id}.${media.extension}`}>
                  {t('returnRequests.review.download')}
                </a>
              </Button>
            </>
          )}
        </div>
        <Button variant="outline" onClick={() => setOpen(false)}>
          {t('returnRequests.actions.cancel')}
        </Button>
      </DialogContent>
    </Dialog>
  )
}
export function ReturnEvidenceGallery({
  ids,
  orderNumber,
  countryCode,
}: {
  ids: number[]
  orderNumber: string
  countryCode: string
}) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap gap-2">
      {ids.length ? (
        ids.map((id) => <Evidence key={id} id={id} orderNumber={orderNumber} countryCode={countryCode} />)
      ) : (
        <p>{t('returnRequests.review.noEvidence')}</p>
      )}
    </div>
  )
}
