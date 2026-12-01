import i18n from '@/config/i18'
import { getApiErrorMessage } from '@/utils/error/api-error.helpers'
import { toastApiError } from '@/utils/error/api-error-toast.helpers'
import { applyApiValidationErrors } from '@/utils/apply-api-validation-errors'
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'

// Backend business messages are plain text, not HTML or diagnostic output.
export function affiliateMessage(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const message = value.trim()
  if (
    !message ||
    message.length > 500 ||
    /[<>]/.test(message) ||
    [...message].some((character) => character.charCodeAt(0) < 32)
  )
    return undefined
  if (
    /SQLSTATE|stack\s*trace|\b(?:[A-Za-z]*Exception|TypeError|ReferenceError|SyntaxError)\b|\b(?:select|insert|update|delete)\b.+\b(?:from|into|set|table)\b|(?:\/|\\)(?:var|app|vendor|home|srv)(?:\/|\\)|\.(?:php|[cm]?js|tsx?):\d|\bError:|\bBearer\s|(?:password|token|secret|authorization|credential|api[_ -]?key)\s*[:=]/i.test(
      message
    )
  )
    return undefined
  return message
}
export function withAffiliateMessage<T extends object>(data: T, message: unknown): T & { message?: string } {
  const display = affiliateMessage(message)
  return display ? { ...data, message: display } : data
}
export function toastAffiliateError(error: unknown, fallback: string, useBackendMessage = true) {
  toastApiError(error, affiliateMessage(getApiErrorMessage(error, fallback, useBackendMessage)) || fallback)
}
export function applyAffiliateValidationErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  aliases: Readonly<Record<string, Path<T>>> = {},
  fields: readonly string[] = []
) {
  return applyApiValidationErrors<T>(
    error,
    (field, issue, options) =>
      setError(
        field,
        {
          ...issue,
          message: affiliateMessage(issue.message) || i18n.t('validations.server'),
        },
        options
      ),
    aliases,
    fields
  )
}
