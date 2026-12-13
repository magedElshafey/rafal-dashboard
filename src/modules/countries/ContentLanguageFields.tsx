import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { AppTabs } from '@/components/shared/tabs/AppTabs'
import { useAuth } from '@/store/auth'
import { hasStaffPermission } from '@/modules/auth/utils/staff-authorization'

export function ContentLanguageFields({
  arabic,
  english,
  shared = false,
  englishRequired = false,
}: {
  arabic: ReactNode
  english: ReactNode
  shared?: boolean
  englishRequired?: boolean
}) {
  const { t } = useTranslation()
  const [language, setLanguage] = useState<'ar' | 'en'>('ar')
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  const {
    formState: { submitCount },
  } = useFormContext()
  useEffect(() => {
    if (!submitCount) return
    const invalid = panel.current?.querySelector<HTMLElement>('[hidden] [aria-invalid="true"]')
    if (invalid)
      setLanguage(
        invalid.closest('[data-content-language]')?.getAttribute('data-content-language') === 'ar' ? 'ar' : 'en'
      )
  }, [submitCount])
  const allowed = useAuth((state) => hasStaffPermission(state, 'translations.manage'))
  return (
    <div className="space-y-4">
      <AppTabs
        id={id}
        panelId={`${id}-panel`}
        ariaLabel={t('dashboard.content.language')}
        activeTab={language}
        onTabChange={setLanguage}
        tabs={[
          { value: 'ar', label: t('dashboard.content.ar') },
          { value: 'en', label: t('dashboard.content.en') },
        ]}
      />
      <div ref={panel} id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${language}`}>
        <div hidden={language !== 'ar'} data-content-language="ar" className="space-y-4" dir="rtl">
          {arabic}
          {englishRequired && <p className="text-sm text-muted-foreground">{t('dashboard.content.englishRequired')}</p>}
        </div>
        <div hidden={language !== 'en'} data-content-language="en" className="space-y-4" dir="ltr">
          <fieldset
            disabled={shared && !allowed}
            inert={shared && !allowed}
            aria-describedby={shared && !allowed ? `${id}-permission` : undefined}
            className="space-y-4"
          >
            {english}
          </fieldset>
          {(!englishRequired || (shared && !allowed)) && (
            <p id={`${id}-permission`} className="text-sm text-muted-foreground">
              {t(shared && !allowed ? 'dashboard.content.translationPermission' : 'dashboard.content.optional')}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
