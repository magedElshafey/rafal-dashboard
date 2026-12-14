import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { FormInput } from '@/components/form/FormInput'
import type { AffiliateProfileFormValues } from '../types/affiliate.types'

export function AffiliatePlatformField({ placeholder }: { placeholder?: string }) {
  const { t } = useTranslation()
  const { setValue } = useFormContext<AffiliateProfileFormValues>()
  return (
    <div className="space-y-2">
      <FormInput
        name="platform"
        label={t('affiliates.fields.platform')}
        placeholder={placeholder}
        autoComplete="off"
        maxLength={50}
        required
      />
      <Button
        type="button"
        variant="outline"
        onClick={() => setValue('platform', 'website', { shouldDirty: true, shouldValidate: true })}
      >
        {t('affiliates.platforms.website')}
      </Button>
    </div>
  )
}
