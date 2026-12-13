import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

export function ContentListScopeToggle() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const all = params.get('content_scope') === 'all'
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => {
        const next = new URLSearchParams(params)
        if (all) next.delete('content_scope')
        else next.set('content_scope', 'all')
        next.delete('page')
        setParams(next)
      }}
    >
      {t(all ? 'dashboard.content.selectedCountry' : 'dashboard.content.allContent')}
    </Button>
  )
}
