import { describe, expect, it } from 'vitest'

import { createStaticPageSchema } from '@/modules/static-pages/schemas/static-page.schema'

const schema = createStaticPageSchema({ slugRequired: 'Slug required' })

describe('Static Page schema', () => {
  it('rejects a slug whose normalized output is empty', async () => {
    await expect(
      schema.validate({
        slug: '?! / --',
        title: { ar: 'Privacy', en: '' },
        content: { ar: '<p>Privacy content</p>', en: '' },
        isPublished: false,
      })
    ).rejects.toThrow('Slug required')
  })

  it('requires Arabic while allowing missing English', async () => {
    await expect(
      schema.validate({
        slug: 'صفحة',
        title: { ar: 'Privacy', en: '' },
        content: { ar: '<p>Privacy content</p>', en: '' },
        isPublished: false,
      })
    ).resolves.toMatchObject({ slug: 'صفحة' })
  })
  it.each(['', '<p><br></p>', '<p>&nbsp;</p>'])('rejects visually empty Arabic content: %s', async (content) => {
    expect(
      await schema.isValid({
        slug: 'privacy',
        title: { ar: 'Privacy', en: '' },
        content: { ar: content, en: '' },
        isPublished: false,
      })
    ).toBe(false)
  })
})
