import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import i18n from '@/config/i18'
import { MissingTranslationBadge } from './MissingTranslationBadge'
it.each([null, undefined, '', '   ', '<p><br></p>', '<p>&nbsp;</p>'])(
  'marks missing English including empty editor markup: %s',
  async (value) => {
    await i18n.changeLanguage('en')
    render(<MissingTranslationBadge values={['English', value]} />)
    expect(screen.getByText(i18n.t('dashboard.content.missing'))).toBeVisible()
  }
)
it('does not mark complete English text/artwork', () => {
  render(<MissingTranslationBadge values={['<p>English</p>', 'https://example.test/en.png']} />)
  expect(screen.queryByText(i18n.t('dashboard.content.missing'))).not.toBeInTheDocument()
})
