import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import i18n from '@/config/i18'
import { useAuth } from '@/store/auth'
import { ProductSeoForm } from './ProductSeoForm'
import { productSeoService } from '../api/product-seo.service'
afterEach(() => {
  vi.restoreAllMocks()
  useAuth.setState({ isAuthenticated: false, effectivePermissions: null, verifiedRoles: null })
})
it('requires exact translation and product update permissions', () => {
  useAuth.setState({ isAuthenticated: true, verifiedRoles: ['Super Admin'], effectivePermissions: ['products.update'] })
  const get = vi.spyOn(productSeoService, 'get')
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProductSeoForm id={9} />
    </QueryClientProvider>
  )
  expect(get).not.toHaveBeenCalled()
})
it('uses native language tabs and preserves optional English metadata', async () => {
  await i18n.changeLanguage('en')
  useAuth.setState({ isAuthenticated: true, effectivePermissions: ['products.update', 'translations.manage'] })
  vi.spyOn(productSeoService, 'get').mockResolvedValue({
    meta_title: { ar: 'عنوان', en: '' },
    meta_description: { ar: 'وصف', en: '' },
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProductSeoForm id={9} />
    </QueryClientProvider>
  )
  expect(await screen.findByRole('textbox', { name: 'SEO title' })).toHaveValue('عنوان')
  await userEvent.setup().click(screen.getByRole('tab', { name: 'English' }))
  expect(screen.getByRole('textbox', { name: 'SEO title' })).toHaveValue('')
  expect(screen.getByRole('textbox', { name: 'SEO title' })).toHaveAttribute('dir', 'ltr')
})
