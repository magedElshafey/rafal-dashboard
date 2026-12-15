import { afterEach, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import { FormWrapper } from '@/components/core/FormWrapper'
import { FormInput } from '@/components/form/FormInput'
import { ContentLanguageFields } from './ContentLanguageFields'
import * as yup from 'yup'
afterEach(() => useAuth.setState({ isAuthenticated: false, effectivePermissions: null, verifiedRoles: null }))
it('requires exact translation permission, preserves both values across keyboard tabs and reveals Arabic validation', async () => {
  await i18n.changeLanguage('en')
  useAuth.setState({ isAuthenticated: true, verifiedRoles: ['Super Admin'], effectivePermissions: [] })
  const submit = vi.fn()
  render(
    <FormWrapper
      defaultValues={{ ar: '', en: 'Saved English' }}
      schema={yup.object({ ar: yup.string().required('Arabic required'), en: yup.string().defined() })}
      onSubmit={submit}
    >
      <ContentLanguageFields
        recoverFormFocus
        shared
        arabic={<FormInput name="ar" label="Arabic title" />}
        english={<FormInput name="en" label="English title" />}
      />
      <button type="submit">Save</button>
    </FormWrapper>
  )
  fireEvent.click(screen.getByRole('tab', { name: 'English' }))
  expect(screen.getByRole('textbox', { name: 'English title' })).toBeDisabled()
  expect(screen.getByText(i18n.t('dashboard.content.translationPermission'))).toBeVisible()
  expect(screen.getByRole('textbox', { name: 'English title' })).toHaveValue('Saved English')
  act(() => useAuth.setState({ effectivePermissions: ['translations.manage'] }))
  expect(screen.getByRole('textbox', { name: 'English title' })).toBeEnabled()
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByRole('tab', { name: 'Arabic' })).toHaveAttribute('aria-selected', 'true'))
  expect(screen.getByText('Arabic required')).toBeVisible()
  expect(screen.getByRole('textbox', { name: 'Arabic title' })).toHaveFocus()
  fireEvent.change(screen.getByRole('textbox', { name: 'Arabic title' }), { target: { value: 'Arabic' } })
  fireEvent.keyDown(screen.getByRole('tab', { name: 'Arabic' }), { key: 'ArrowRight' })
  expect(screen.getByRole('tab', { name: 'English' })).toHaveFocus()
  fireEvent.click(screen.getByRole('tab', { name: 'English' }))
  expect(screen.getByRole('textbox', { name: 'English title' })).toHaveValue('Saved English')
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() =>
    expect(submit).toHaveBeenCalledWith({ ar: 'Arabic', en: 'Saved English' }, expect.anything(), expect.anything())
  )
})
