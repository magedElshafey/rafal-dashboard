import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/config/i18'
import {
  DASHBOARD_TIME_ZONE,
  formatDate,
  formatDateTime,
  formatTime,
  formatDateInputValue,
  formatDateTimeInputValue,
  formatDateTimeForApi,
  parseDate,
} from './date.helpers'

afterEach(async () => {
  await i18n.changeLanguage('en')
})
const instant = '2026-11-26T17:46:46+03:00'
describe('Dashboard date display', () => {
  it('uses English Gregorian month names and a 12-hour clock', () => {
    expect(DASHBOARD_TIME_ZONE).toBe('Asia/Riyadh')
    expect(formatDate(instant, { locale: 'en' })).toBe('Nov 26, 2026')
    expect(formatDateTime(instant, { locale: 'en' })).toBe('Nov 26, 2026, 5:46 PM')
    expect(formatTime(instant, { locale: 'en' })).toBe('5:46 PM')
  })
  it('uses Arabic Gregorian month names, digits and punctuation', () => {
    expect(formatDate(instant, { locale: 'ar' })).toBe('٢٦ نوفمبر ٢٠٢٦')
    expect(formatDateTime(instant, { locale: 'ar' })).toBe('٢٦ نوفمبر ٢٠٢٦، ٥:٤٦ م')
    expect(formatTime(instant, { locale: 'ar' })).toBe('٥:٤٦ م')
  })
  it('reads the current i18n language on each call', async () => {
    await i18n.changeLanguage('ar')
    expect(formatDate(instant)).toBe('٢٦ نوفمبر ٢٠٢٦')
    await i18n.changeLanguage('en')
    expect(formatDate(instant)).toBe('Nov 26, 2026')
  })
  it('converts equivalent offset and UTC instants and crosses midnight in business time', () => {
    const options = { locale: 'en' as const }
    expect(formatDateTime('2026-11-26T14:46:46.123456Z', options)).toBe(formatDateTime(instant, options))
    expect(formatDateTime('2026-11-26T22:30:00Z', options)).toBe('Nov 27, 2026, 1:30 AM')
    expect(formatDateTime('2026-11-27T01:30:00+03:00', { ...options, timeZone: 'UTC' })).toBe('Nov 26, 2026, 10:30 PM')
  })
  it.each(['UTC', 'Pacific/Honolulu', 'Pacific/Kiritimati'])('keeps calendar dates intact in %s', (timeZone) => {
    expect(formatDate('2026-11-26', { locale: 'en', timeZone })).toBe('Nov 26, 2026')
    expect(formatDateTime('2026-11-26', { locale: 'en', timeZone })).toBe('Nov 26, 2026')
    expect(formatTime('2026-11-26', { timeZone })).toBe('')
  })
  it('preserves unzoned wall-clock fields without guessing the browser timezone', () => {
    expect(formatDateTime('2026-11-26 17:46:46', { locale: 'en' })).toBe('Nov 26, 2026, 5:46 PM')
  })
  it.each([null, undefined, ''])('returns an empty display for missing input %s', (value) => {
    expect([formatDate(value), formatDateTime(value), formatTime(value)]).toEqual(['', '', ''])
  })
  it.each([
    'invalid',
    ' ',
    '2026-02-30',
    '2026-02-30T12:00:00Z',
    '2026-13-01',
    '2026-11-26T25:00:00Z',
    '2026-11-26T17:00:00+99:00',
    new Date(NaN),
    NaN,
  ])('does not normalize malformed input or substitute today: %s', (value) => {
    expect([formatDate(value), formatDateTime(value), formatTime(value)]).toEqual(['', '', ''])
  })
  it('does not mutate inputs, serialized payloads or chronological sort values when language changes', async () => {
    const selected = new Date(2026, 10, 26, 17, 46)
    const initial = selected.getTime()
    const values = ['2026-11-27T00:00:00Z', instant]
    for (const language of ['ar', 'en']) {
      await i18n.changeLanguage(language)
      values.forEach((value) => formatDateTime(value))
      expect(formatDateInputValue(selected)).toBe('2026-11-26')
      expect(formatDateTimeInputValue(selected)).toBe('2026-11-26T17:46')
      expect(formatDateTimeForApi(selected)).toBe('26-11-2026 17:46')
      expect([...values].sort((a, b) => parseDate(a)!.getTime() - parseDate(b)!.getTime())).toEqual([
        instant,
        values[0],
      ])
    }
    expect(selected.getTime()).toBe(initial)
    expect(values).toEqual(['2026-11-27T00:00:00Z', instant])
  })
})
