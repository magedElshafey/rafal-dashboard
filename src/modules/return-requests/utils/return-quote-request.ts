import { partialReturnsService } from '../api/partial-returns.service'
import { isReturnScopeCurrent, type ReturnScope } from '../queries/partial-returns.keys'
import type { QuoteInput } from '../types/partial-return.types'

// One instance per form. Call cancel on edits, scope changes and unmount.
// No tokens in query keys, persisted state or mutation history.
export function createReturnQuoteRequest(scope: ReturnScope, returnId: number) {
  let revision = 0
  let controller: AbortController | undefined
  const cancel = () => {
    revision += 1
    controller?.abort()
  }
  return {
    cancel,
    async request(input: QuoteInput) {
      cancel()
      const currentRevision = revision
      controller = new AbortController()
      if (!isReturnScopeCurrent(scope)) throw new Error('Return scope changed')
      const quote = await partialReturnsService.quote(returnId, input, {
        countryCode: scope.countryCode,
        signal: controller.signal,
      })
      if (currentRevision !== revision || !isReturnScopeCurrent(scope)) return null
      return quote
    },
  }
}
