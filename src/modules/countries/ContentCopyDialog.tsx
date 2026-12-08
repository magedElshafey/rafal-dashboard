import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from '@/components/ui/dialog'
import { FormWrapper } from '@/components/core/FormWrapper'
import { FormMultiSelect } from '@/components/form/FormMultiSelect'
import { useAuth } from '@/store/auth'
import { hasStaffPermission } from '@/modules/auth/utils/staff-authorization'
import { authorizedCountries } from './country-contract'
import { useDashboardCountry } from './dashboard-country'
import { useCountryOperationMutation } from './country-operation'
import { contentCopyService, type CopyType } from './content-copy.service'

export function ContentCopyDialog({ type, id }: { type: CopyType; id: number }) {
  const country = useDashboardCountry()
  const { t } = useTranslation()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const lock = useRef(false)
  const profile = useAuth((state) => state.countryProfile)
  const permission = type === 'announcements' ? 'announcements.manage' : `${type}.create`
  const allowed = useAuth((state) => hasStaffPermission(state, permission))
  const countries = profile && typeof profile === 'object' ? authorizedCountries(profile) : []
  const canWrite = (targets: string[]) => {
    const state = useAuth.getState()
    if (!hasStaffPermission(state, permission) || !state.countryProfile || typeof state.countryProfile !== 'object')
      return false
    const assigned = authorizedCountries(state.countryProfile)
    return (
      assigned.some((item) => item.code === country?.code) &&
      targets.every((code) => code !== country?.code && assigned.some((item) => item.code === code))
    )
  }
  const mutation = useCountryOperationMutation(country?.code, {
    mutationFn: (targets: string[]) => {
      if (!country || !canWrite(targets)) throw new Error('Content copy access changed')
      return contentCopyService.copy(type, id, country.code, targets)
    },
    onSuccess: async (copies, targets) => {
      if (!canWrite(targets)) return
      const session = useAuth.getState().sessionVersion
      const domain = type === 'pages' ? 'static-pages' : type
      await Promise.all(
        copies.map((row) => client.invalidateQueries({ queryKey: [domain, 'country', row.country_code] }))
      )
      if (session !== useAuth.getState().sessionVersion || !canWrite(targets)) return
      toast.success(t('dashboard.content.copied'))
      if (!copies.some((row) => row.warnings?.length)) setOpen(false)
    },
  })
  if (!country || !allowed) return null
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!lock.current) {
          mutation.reset()
          setOpen(value)
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {t('dashboard.content.copy')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{t('dashboard.content.copy')}</DialogTitle>
        <DialogDescription>{t('dashboard.content.copyInfo')}</DialogDescription>
        <p>{t('dashboard.content.appearsIn', { name: country.name.ar })}</p>
        {mutation.isSuccess && mutation.data.some((row) => row.warnings?.length) && (
          <div role="status" className="space-y-2">
            <p>{t('dashboard.content.copied')}</p>
            {mutation.data
              .filter((row) => row.warnings?.length)
              .map((row) => (
                <p key={row.id}>
                  {t('dashboard.completion.copyWarning', {
                    country: countries.find((item) => item.code === row.country_code)?.name.ar ?? row.country_code,
                  })}
                </p>
              ))}
          </div>
        )}
        <FormWrapper<{ targets: string[] }>
          defaultValues={{ targets: [] }}
          submissionDisabled={mutation.isPending}
          className="space-y-4"
          onSubmit={async (values, methods) => {
            if (lock.current || mutation.isSuccess) return
            if (!values.targets.length || !canWrite(values.targets)) {
              methods.setError('targets', { message: t('dashboard.content.required') })
              return
            }
            lock.current = true
            try {
              await mutation.mutateAsync(values.targets)
            } catch {
              /* Inline feedback. */
            } finally {
              lock.current = false
            }
          }}
        >
          <FormMultiSelect
            name="targets"
            label={t('dashboard.content.targets')}
            data={countries
              .filter((item) => item.code !== country.code)
              .map((item) => ({ code: item.code, label: item.name.ar }))}
            valueKey="code"
            labelKey="label"
            disabled={mutation.isPending}
          />
          {mutation.isError && <p role="alert">{t('dashboard.content.error')}</p>}
          <Button type="submit" disabled={mutation.isPending || mutation.isSuccess}>
            {t('dashboard.content.confirmCopy')}
          </Button>
        </FormWrapper>
      </DialogContent>
    </Dialog>
  )
}
