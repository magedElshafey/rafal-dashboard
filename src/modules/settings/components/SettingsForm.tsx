import { useMemo, useRef, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { useFormContext, useWatch, type UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { FormWrapper } from '@/components/core/FormWrapper'
import { FormCheckbox, FormInput } from '@/components/form'
import { DashboardCard } from '@/components/shared/dashboard/atoms/DashboardCard'
import { Button } from '@/components/ui/button'
import { createSettingsSchema } from '@/modules/settings/schemas/settings.schema'
import type { Settings, SettingsFormValues, SettingsUpdatePayload } from '@/modules/settings/types/settings.types'
import { buildSettingsUpdatePayload } from '@/modules/settings/utils/settings.utils'
import { applyApiValidationErrors } from '@/utils/apply-api-validation-errors'

type SettingsFormProps = {
  settings: Settings
  isSubmitting: boolean
  onSubmit: (payload: SettingsUpdatePayload) => Promise<Settings>
}

type SettingsSectionProps = {
  title: string
  description: string
  children: React.ReactNode
}

function SettingsSection({ title, description, children }: SettingsSectionProps) {
  return (
    <DashboardCard className="space-y-5" padding="lg">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">{children}</div>
    </DashboardCard>
  )
}

function SettingsFields({ isSubmitting }: { isSubmitting: boolean }) {
  const { t } = useTranslation()
  const { control } = useFormContext<SettingsFormValues>()
  const discountEnabled = useWatch({ control, name: 'firstOrdersDiscountEnabled' })
  return (
    <div className="space-y-5">
      <SettingsSection
        title={t('settings.sections.commercial.title')}
        description={t('settings.sections.commercial.description')}
      >
        <FormInput
          name="commercialRegistrationNumber"
          label={t('settings.fields.commercialRegistrationNumber')}
          readOnly
        />
        <FormInput name="vatRegistrationNumber" label={t('settings.fields.vatRegistrationNumber')} readOnly />
        <FormInput name="businessCenterUrl" label={t('settings.fields.businessCenterUrl')} type="url" readOnly />
        <FormInput
          name="businessCenterBadgeUrl"
          label={t('settings.fields.businessCenterBadgeUrl')}
          type="url"
          readOnly
        />
      </SettingsSection>

      <SettingsSection
        title={t('settings.sections.firstOrdersDiscount.title')}
        description={t('settings.sections.firstOrdersDiscount.description')}
      >
        <FormCheckbox
          name="firstOrdersDiscountEnabled"
          label={t('settings.fields.firstOrdersDiscountEnabled')}
          disabled={isSubmitting}
        />
        <FormInput
          name="firstOrdersDiscountPercent"
          label={t('settings.fields.firstOrdersDiscountPercent')}
          type="number"
          inputMode="decimal"
          min={0}
          max={100}
          disabled={isSubmitting || !discountEnabled}
        />
        <FormInput
          name="firstOrdersDiscountCount"
          label={t('settings.fields.firstOrdersDiscountCount')}
          type="number"
          inputMode="numeric"
          step={1}
          disabled={isSubmitting}
        />
      </SettingsSection>

      <SettingsSection
        title={t('settings.sections.customerLimits.title')}
        description={t('settings.sections.customerLimits.description')}
      >
        <FormInput
          name="maxAddressesPerUser"
          label={t('settings.fields.maxAddressesPerUser')}
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          disabled={isSubmitting}
          required
        />
      </SettingsSection>

      <SettingsSection
        title={t('settings.sections.security.title')}
        description={t('settings.sections.security.description')}
      >
        <FormInput
          name="otpResendCooldownSeconds"
          label={t('settings.fields.otpResendCooldownSeconds')}
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          suffix={<span className="text-sm text-muted-foreground">{t('settings.units.seconds')}</span>}
          disabled={isSubmitting}
          required
        />
        <FormInput
          name="guestOrderVerificationMinutes"
          label={t('settings.fields.guestOrderVerificationMinutes')}
          type="number"
          inputMode="numeric"
          step={1}
          suffix={<span className="text-sm text-muted-foreground">{t('settings.units.minutes')}</span>}
          disabled={isSubmitting}
          required
        />
      </SettingsSection>

      <SettingsSection
        title={t('settings.sections.operations.title')}
        description={t('settings.sections.operations.description')}
      >
        <FormInput
          name="lowStockThreshold"
          label={t('settings.fields.lowStockThreshold')}
          type="number"
          inputMode="numeric"
          step={1}
          disabled={isSubmitting}
          required
        />
        <FormInput
          name="returnWindowDays"
          label={t('settings.fields.returnWindowDays')}
          type="number"
          inputMode="numeric"
          step={1}
          suffix={<span className="text-sm text-muted-foreground">{t('settings.units.days')}</span>}
          disabled={isSubmitting}
          required
        />
      </SettingsSection>
    </div>
  )
}

export function SettingsForm({ settings, isSubmitting, onSubmit }: SettingsFormProps) {
  const { t } = useTranslation()
  const [formState, setFormState] = useState({ isDirty: false, isValid: false })
  const submissionLockRef = useRef(false)
  const schema = useMemo(
    () =>
      createSettingsSchema({
        required: t('settings.validation.required'),
        validNumber: t('settings.validation.validNumber'),
        nonNegative: t('settings.validation.nonNegative'),
        integer: t('settings.validation.integer'),
        minimumOne: t('settings.validation.minimumOne'),
        vatRange: t('settings.validation.vatRange'),
        discountRange: t('settings.validation.discountRange'),
      }),
    [t]
  )

  const handleSubmit = async (values: SettingsFormValues, methods: UseFormReturn<SettingsFormValues>) => {
    if (submissionLockRef.current) return
    submissionLockRef.current = true
    try {
      const payload = buildSettingsUpdatePayload(values, methods.formState.dirtyFields)
      const updated = await onSubmit(payload)
      methods.reset({
        ...updated,
        firstOrdersDiscountEnabled: updated.firstOrdersDiscountEnabled ?? false,
        firstOrdersDiscountCount: updated.firstOrdersDiscountCount ?? 3,
      })
    } catch (error) {
      applyApiValidationErrors(error, methods.setError, {
        first_orders_discount_enabled: 'firstOrdersDiscountEnabled',
        first_orders_discount_percent: 'firstOrdersDiscountPercent',
        first_orders_discount_count: 'firstOrdersDiscountCount',
        max_addresses_per_user: 'maxAddressesPerUser',
        otp_resend_cooldown_seconds: 'otpResendCooldownSeconds',
        guest_order_verification_minutes: 'guestOrderVerificationMinutes',
        low_stock_threshold: 'lowStockThreshold',
        return_window_days: 'returnWindowDays',
      })
    } finally {
      submissionLockRef.current = false
    }
  }

  return (
    <FormWrapper<SettingsFormValues>
      schema={schema}
      defaultValues={{
        ...settings,
        firstOrdersDiscountEnabled: settings.firstOrdersDiscountEnabled ?? false,
        firstOrdersDiscountCount: settings.firstOrdersDiscountCount ?? 3,
      }}
      resetValues={{
        ...settings,
        firstOrdersDiscountEnabled: settings.firstOrdersDiscountEnabled ?? false,
        firstOrdersDiscountCount: settings.firstOrdersDiscountCount ?? 3,
      }}
      resetValuesKey={JSON.stringify(settings)}
      validationMode="onChange"
      submissionDisabled={isSubmitting}
      onFormStateChange={setFormState}
      onSubmit={handleSubmit}
      className="space-y-5"
    >
      <SettingsFields isSubmitting={isSubmitting} />
      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={isSubmitting || !formState.isDirty || !formState.isValid}>
          {isSubmitting ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
          {isSubmitting ? t('settings.actions.saving') : t('settings.actions.save')}
        </Button>
      </div>
    </FormWrapper>
  )
}
