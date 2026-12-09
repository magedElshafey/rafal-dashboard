import { isAxiosError } from 'axios'
import { partialReturnErrorSchema } from '../schemas/partial-return.schema'
import type { PartialReturnError } from '../types/partial-return.types'

export class PartialReturnRequestError extends Error {
  constructor(
    public readonly feedback: PartialReturnError,
    public readonly status?: number,
    public readonly retryAfter?: string
  ) {
    super(feedback.code)
  }
}

// Deliberately feature-local. Unknown/network outcomes never authorize a refund retry.
export function partialReturnFeedback(error: unknown, fallback: string) {
  const parsed = partialReturnErrorSchema.safeParse(isAxiosError(error) ? error.response?.data : undefined)
  const feedback =
    error instanceof PartialReturnRequestError ? error.feedback : parsed.success ? parsed.data : undefined
  const retryAfter =
    error instanceof PartialReturnRequestError
      ? error.retryAfter
      : isAxiosError(error)
        ? error.response?.headers?.['retry-after']
        : undefined
  return {
    code: feedback?.code ?? 'UNKNOWN_OUTCOME',
    message: feedback?.message || fallback,
    errors: feedback?.errors ?? {},
    fieldErrors: feedback?.field_errors ?? [],
    current: feedback?.current ?? null,
    attemptId: feedback?.attempt_id ?? null,
    retryAfter: typeof retryAfter === 'string' ? retryAfter : undefined,
    definitiveRefundFailure: feedback?.code === 'REFUND_FAILED',
    reconciliationRequired:
      !feedback || feedback.code === 'REFUND_RECONCILIATION_REQUIRED' || feedback.code === 'REFUND_OUTCOME_UNKNOWN',
  }
}

type DecisionFeedback = {
  message?: string
  errors?: { decision_note?: string[] }
}

export class ReturnRequestDecisionError extends Error {
  constructor(public readonly feedback: DecisionFeedback) {
    super('Return request decision rejected')
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function safeText(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function feedbackFromResponse(value: unknown): DecisionFeedback {
  if (!isRecord(value)) return {}
  const errors = isRecord(value.errors) ? value.errors : undefined
  const decisionNote = Array.isArray(errors?.decision_note)
    ? errors.decision_note.filter((item): item is string => typeof item === 'string' && Boolean(item.trim()))
    : undefined
  return {
    message: safeText(value.message),
    errors: decisionNote?.length ? { decision_note: decisionNote } : undefined,
  }
}

export function returnRequestDecisionFeedback(error: unknown, fallback: string) {
  const feedback =
    error instanceof ReturnRequestDecisionError
      ? error.feedback
      : isAxiosError(error)
        ? feedbackFromResponse(error.response?.data)
        : {}
  return {
    message: safeText(feedback.message) ?? fallback,
    decisionNoteError: feedback.errors?.decision_note?.[0],
  }
}
