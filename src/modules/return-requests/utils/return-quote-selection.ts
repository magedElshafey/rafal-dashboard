import type { QuoteInput, ReturnQuote } from '../types/partial-return.types'

// Compare server-normalized selections without relying on line/bucket order.
// No amount calculation or token inspection belongs on the consumer.
function canonicalLines(lines: QuoteInput['lines'] | ReturnQuote['selection']['lines']) {
  return [...lines]
    .sort((a, b) => a.order_line_id - b.order_line_id)
    .map((line) => {
      if ('exclusions' in line)
        return [
          line.order_line_id,
          line.exclusions
            .map((e) => [e.receipt_condition, e.quantity, e.reason_code, e.reason_text?.trim() ?? null])
            .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
        ]
      return [line.order_line_id, line.approved_quantity, line.rejection_reason?.trim() ?? null, line.rafal_fault]
    })
}
export function quoteMatchesInput(quote: ReturnQuote, input: QuoteInput) {
  return (
    quote.stage === input.stage &&
    quote.order_version === input.expected_order_version &&
    quote.return_version === input.expected_return_version &&
    JSON.stringify(canonicalLines(quote.selection.lines)) === JSON.stringify(canonicalLines(input.lines))
  )
}
