import * as yup from 'yup'

import { normalizeStaticPageSlug } from '@/modules/static-pages/utils/static-page.utils'

type Messages = {
  slugRequired: string
  arabicRequired?: string
}

export function createStaticPageSchema(messages: Messages) {
  const optionalText = yup.string().defined()
  return yup.object({
    countryId: yup.number().nullable().default(null),
    slug: yup
      .string()
      .defined()
      .test('normalized-slug-required', messages.slugRequired, (value) => normalizeStaticPageSlug(value).length > 0),
    title: yup.object({ ar: yup.string().trim().required(messages.arabicRequired), en: optionalText }),
    content: yup.object({
      ar: yup
        .string()
        .trim()
        .required(messages.arabicRequired)
        .test('arabic-content', messages.arabicRequired ?? '', (value) =>
          Boolean(
            value
              ?.replace(/<[^>]*>/g, '')
              .replace(/&nbsp;/g, ' ')
              .trim()
          )
        ),
      en: optionalText,
    }),
    isPublished: yup.boolean().required(),
  })
}
