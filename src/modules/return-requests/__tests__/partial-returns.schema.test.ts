import { describe, expect, it } from 'vitest'
import * as dto from '../schemas/partial-return.schema'
import * as command from '../schemas/partial-return.commands'
import fixtures from './partial-returns-contract.fixture.json'
import { normalizeOrderDetail, normalizeOrderListItem } from '@/modules/orders/utils/order-normalizers'
import order from '@/modules/orders/__tests__/order-detail.fixture.json'
import orders from '@/modules/orders/__tests__/orders-index.fixture.json'
import { reviewInputFor, receiptInputFor, refundInputFor, closeInputFor } from '../schemas/partial-return.validation'
import { quoteMatchesInput } from '../utils/return-quote-selection'

export const staffFixture = dto.staffReturnSchema.parse(fixtures.S2[0].data)
export const warehouseFixture = {
  contract_kind: 'partial_returns_v1',
  projection: 'warehouse',
  id: 201,
  reference: 'RF-10517-R1',
  order_id: 10517,
  order_number: 'RF-10517',
  country_code: 'SA',
  version: 2,
  order_version: 3,
  status: 'approved',
  original_warehouse_id: 1,
  order_lines: [staffFixture.order_lines[0]],
  instructions: 'Return approved units',
  cancellation_reason: null,
  receipt_confirmed_at: null,
  receipt_evidence: null,
  receipt_note: null,
  parcel_notes: [],
  lines: [{ order_line_id: 101, approved_quantity: 2, receipt: null, evidence_ids: [] }],
  staff_capabilities: { can_receive: true, can_quote_refund: false },
}

describe('RC.2 actor projections', () => {
  it('parses the exact canonical staff, legacy and both summary examples', () => {
    expect(dto.negotiatedDetailSchema.parse(fixtures.S2[0].data)).toEqual(fixtures.S2[0].data)
    expect(dto.negotiatedDetailSchema.parse(fixtures.legacy.data)).toEqual(fixtures.legacy.data)
    for (const envelope of fixtures.S1)
      expect(dto.negotiatedSummarySchema.parse(envelope.data[0])).toEqual(envelope.data[0])
    expect(dto.negotiatedDetailSchema.parse(warehouseFixture)).toEqual(warehouseFixture)
  })
  it('requires exact discriminators and required identity/financial facts', () => {
    for (const field of ['projection', 'order_version', 'lines', 'customer', 'submission_estimate']) {
      const invalid: Record<string, unknown> = { ...staffFixture }
      delete invalid[field]
      expect(dto.negotiatedDetailSchema.safeParse(invalid).success).toBe(false)
    }
    expect(dto.negotiatedDetailSchema.safeParse({ ...staffFixture, contract_kind: 'legacy_return_v0' }).success).toBe(
      false
    )
    expect(dto.negotiatedDetailSchema.safeParse({ ...warehouseFixture, projection: 'customer' }).success).toBe(false)
    const legacy = dto.staffLegacyReturnSchema.parse(fixtures.legacy.data)
    expect(legacy).not.toHaveProperty('lines')
    expect(legacy).not.toHaveProperty('original_warehouse_id')
  })
  it('strips forbidden projection fields and reusable snapshot tokens', () => {
    const parsed = dto.warehouseReturnSchema.parse({
      ...warehouseFixture,
      customer: staffFixture.customer,
      attempts: [],
      iban: 'SYNTHETIC',
      audit: [],
      currency: 'SAR',
    })
    for (const field of ['customer', 'attempts', 'iban', 'audit', 'currency']) expect(parsed).not.toHaveProperty(field)
    expect(
      dto.staffReturnSchema.parse({ ...staffFixture, bank_details: { iban: 'SYNTHETIC' }, iban: 'SYNTHETIC' })
    ).not.toHaveProperty('bank_details')
    expect(
      dto.quoteSnapshotSchema.parse({ ...staffFixture.submission_estimate, quote_token: 'secret' })
    ).not.toHaveProperty('quote_token')
  })
  it('retains unknown status for display but disables malformed or unknown capability sets', () => {
    expect(dto.staffReturnSchema.parse({ ...staffFixture, status: 'future_status' }).status).toBe('future_status')
    for (const capabilities of [
      { ...staffFixture.staff_capabilities, can_review: 'true' },
      { ...staffFixture.staff_capabilities, can_future: true },
    ]) {
      expect(
        Object.values(
          dto.staffReturnSchema.parse({ ...staffFixture, staff_capabilities: capabilities }).staff_capabilities
        ).every((value) => value === false)
      ).toBe(true)
    }
  })
  it('parses review quotes, acknowledgements, evidence, notes and restricted banking independently', () => {
    expect(dto.quoteSchema.parse(fixtures.S3[1].data).stage).toBe('review')
    for (const key of ['S4', 'S5', 'S6', 'S7', 'S8'] as const)
      expect(dto.commandResultSchema.safeParse(fixtures[key][1].data).success).toBe(true)
    expect(dto.evidenceMetadataSchema.safeParse(fixtures.E1[1].data).success).toBe(true)
    expect(dto.orderNoteSchema.safeParse(fixtures.S9[1].data).success).toBe(true)
    expect(dto.bankDetailsSchema.safeParse(fixtures.S10[0].data).success).toBe(true)
    expect(dto.returnAccessSchema.safeParse(fixtures.P1[0].data.return_access).success).toBe(true)
    expect(dto.commandResultSchema.safeParse({ ...fixtures.S6[1].data, status: 'unknown_status' }).success).toBe(false)
  })
})

describe('strict wire commands', () => {
  it('binds final quotes to versions and normalized selections without recalculating amounts', () => {
    const quote = dto.quoteSchema.parse(fixtures.finalExamples[1].data)
    const input = command.quoteInputSchema.parse(fixtures.finalExamples[0])
    expect(quoteMatchesInput(quote, input)).toBe(true)
    expect(quoteMatchesInput(quote, { ...input, lines: [...input.lines].reverse() } as typeof input)).toBe(true)
    expect(quoteMatchesInput(quote, { ...input, expected_return_version: 100 })).toBe(false)
    expect(quote.amount).toBe('378.00')
    expect(quote.vat).toBe('49.31')
    expect(dto.partialReturnErrorSchema.parse(fixtures.finalExamples[3]).code).toBe('REFUND_FAILED')
  })
  it('checks command quantities against authoritative detail without a refund calculator', () => {
    const review = command.reviewInputSchema.parse(fixtures.S4[0])
    expect(reviewInputFor(staffFixture).safeParse(review).success).toBe(true)
    expect(
      reviewInputFor(staffFixture).safeParse({ ...review, lines: [{ ...review.lines[0], approved_quantity: 3 }] })
        .success
    ).toBe(false)
    expect(
      reviewInputFor(staffFixture).safeParse({ ...review, lines: [{ ...review.lines[0], approved_quantity: 1 }] })
        .success
    ).toBe(false)
    const approved = {
      ...staffFixture,
      version: 2,
      order_version: 3,
      lines: [{ ...staffFixture.lines[0], approved_quantity: 2 }],
    }
    const receipt = command.receiptInputSchema.parse(fixtures.S5[0])
    expect(receiptInputFor(approved).safeParse(receipt).success).toBe(true)
    expect(
      receiptInputFor(approved).safeParse({ ...receipt, lines: [{ ...receipt.lines[0], sellable_quantity: 3 }] })
        .success
    ).toBe(false)
    const received = {
      ...approved,
      version: 3,
      order_version: 4,
      lines: [
        {
          ...approved.lines[0],
          receipt: { sellable_quantity: 1, damaged_quantity: 0, nonmatching_quantity: 1, missing_quantity: 0 },
        },
      ],
    }
    const refund = command.refundInputSchema.parse(fixtures.S6[0])
    expect(refundInputFor(received).safeParse(refund).success).toBe(false)
    const exclusions = [
      { receipt_condition: 'nonmatching', quantity: 1, reason_code: 'nonmatching', reason_text: null },
    ]
    const valid = { ...refund, lines: [{ order_line_id: 101, exclusions }] }
    expect(refundInputFor(received).safeParse(valid).success).toBe(true)
    const close = {
      expected_order_version: valid.expected_order_version,
      expected_return_version: valid.expected_return_version,
      quote_token: valid.quote_token,
      lines: valid.lines,
    }
    expect(closeInputFor(received).safeParse(close).success).toBe(false)
    expect(
      closeInputFor(received).safeParse({
        ...close,
        lines: [
          {
            order_line_id: 101,
            exclusions: [
              ...exclusions,
              { receipt_condition: 'sellable', quantity: 1, reason_code: 'used', reason_text: null },
            ],
          },
        ],
      }).success
    ).toBe(true)
  })
  it('accepts canonical commands without invented amounts or receipt fields', () => {
    expect(command.quoteInputSchema.safeParse(fixtures.S3[0]).success).toBe(true)
    expect(command.reviewInputSchema.safeParse(fixtures.S4[0]).success).toBe(true)
    expect(command.receiptInputSchema.safeParse(fixtures.S5[0]).success).toBe(true)
    expect(command.refundInputSchema.safeParse(fixtures.S6[0]).success).toBe(true)
    expect(command.expectedVersionsSchema.safeParse(fixtures.S7[0]).success).toBe(true)
    expect(command.closeInputSchema.safeParse(fixtures.S8[0]).success).toBe(true)
    expect(command.parcelNoteInputSchema.safeParse(fixtures.S9[0]).success).toBe(true)
  })
  it('rejects unknown write fields, duplicate lines, negative/fractional quantities and absent instructions', () => {
    const review = command.reviewInputSchema.parse(fixtures.S4[0])
    expect(command.reviewInputSchema.safeParse({ ...review, amount: '1.00' }).success).toBe(false)
    expect(command.reviewInputSchema.safeParse({ ...review, instructions: null }).success).toBe(false)
    expect(command.reviewInputSchema.safeParse({ ...review, lines: [...review.lines, ...review.lines] }).success).toBe(
      false
    )
    for (const approved_quantity of [-1, 0.5])
      expect(command.reviewLineSchema.safeParse({ ...review.lines[0], approved_quantity }).success).toBe(false)
    expect(command.refundInputSchema.safeParse({ ...fixtures.S6[0], amount: '100.00' }).success).toBe(false)
  })
  it('requires condition-specific evidence, bounded distinct attachments and actual receipt units', () => {
    const receipt = command.receiptInputSchema.parse(fixtures.S5[0])
    const line = receipt.lines[0]
    expect(
      command.receiptInputSchema.safeParse({ ...receipt, lines: [{ ...line, sellable_quantity: 0 }] }).success
    ).toBe(false)
    expect(
      command.receiptInputSchema.safeParse({ ...receipt, lines: [{ ...line, damaged_quantity: 1 }] }).success
    ).toBe(false)
    const damaged = {
      ...line,
      damaged_quantity: 1,
      evidence: [{ condition: 'damaged', evidence_ids: [801], note: 'Damage' }],
    }
    expect(command.receiptInputSchema.safeParse({ ...receipt, lines: [damaged] }).success).toBe(true)
    expect(
      command.receiptInputLineSchema.safeParse({
        ...damaged,
        evidence: [{ ...damaged.evidence[0], order_line_id: 101 }],
      }).success
    ).toBe(false)
    expect(
      command.receiptInputLineSchema.safeParse({
        ...damaged,
        evidence: [{ ...damaged.evidence[0], evidence_ids: [801, 801] }],
      }).success
    ).toBe(false)
  })
  it('requires exclusion reasons and unambiguous condition buckets', () => {
    const exclusion = { receipt_condition: 'sellable', quantity: 1, reason_code: 'other', reason_text: null }
    expect(command.exclusionSchema.safeParse(exclusion).success).toBe(false)
    expect(command.exclusionSchema.safeParse({ ...exclusion, reason_text: 'Used item' }).success).toBe(true)
    expect(
      command.exclusionSchema.safeParse({ ...exclusion, receipt_condition: 'nonmatching', reason_code: 'used' }).success
    ).toBe(false)
    expect(command.refundInputSchema.safeParse({ ...fixtures.S6[0], quote_token: '' }).success).toBe(false)
  })
})

it('preserves additive order projections without changing paid totals or inventing absent aggregates', () => {
  const aggregate = {
    order_version: 6,
    label: 'partial',
    open_return_id: null,
    refunded_total: '162.00',
    currency: 'SAR',
    can_request_return: true,
    window_closes_at: null,
  }
  const detail = normalizeOrderDetail({
    ...order.data,
    return_summary: aggregate,
    return_lines: [
      {
        order_line_id: 101,
        delivered_quantity: 5,
        received_quantity: 2,
        refunded_quantity: 2,
        refunded_amount: '162.00',
      },
    ],
  })
  expect(detail.returnSummary).toEqual(aggregate)
  expect(detail.money.total).toBe(normalizeOrderDetail(order.data).money.total)
  expect(normalizeOrderDetail(order.data)).not.toHaveProperty('returnSummary')
  expect(normalizeOrderListItem({ ...orders.data[0], return_summary: aggregate }).returnSummary).toEqual(aggregate)
})
