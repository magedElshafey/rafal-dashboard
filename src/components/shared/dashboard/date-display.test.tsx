import { act, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useTranslation } from 'react-i18next'
import i18n from '@/config/i18'
import { formatDateTime } from '@/utils/date/date.helpers'
import {
  ResponsiveDataFact,
  ResponsiveDataTable,
  ResponsiveDataTableCell,
  ResponsiveDataTableRow,
} from '../data-display/ResponsiveDataLayout'
import { DashboardCard } from './atoms/DashboardCard/DashboardCard'
import TodayDateLabel from './atoms/TodayDateLabel/TodayDateLabel'
import { DatePicker } from '@/components/ui/datePicker'

const raw = '2026-11-26T22:30:00Z'
function DisplaySurfaces() {
  useTranslation()
  return (
    <>
      <ResponsiveDataTable columns={[{ id: 'date', header: 'Date' }]}>
        <ResponsiveDataTableRow>
          <ResponsiveDataTableCell>
            <bdi>{formatDateTime(raw)}</bdi>
          </ResponsiveDataTableCell>
        </ResponsiveDataTableRow>
      </ResponsiveDataTable>
      <DashboardCard>
        <dl>
          <ResponsiveDataFact label="Decision date">
            <bdi>{formatDateTime(raw)}</bdi>
          </ResponsiveDataFact>
        </dl>
      </DashboardCard>
      <DatePicker label="Selected date" value={new Date(2026, 10, 26)} />
      <TodayDateLabel />
    </>
  )
}
afterEach(async () => {
  vi.useRealTimers()
  await i18n.changeLanguage('en')
})
it('updates table cells, detail facts, Today and calendar-selection labels on language change', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(raw))
  await i18n.changeLanguage('en')
  render(<DisplaySurfaces />)
  expect(within(screen.getByRole('table')).getByText('Nov 27, 2026, 1:30 AM')).toBeInTheDocument()
  expect(screen.getByText('Decision date').parentElement).toHaveTextContent('Nov 27, 2026, 1:30 AM')
  expect(screen.getByRole('button', { name: 'Selected date' })).toHaveTextContent('Nov 26, 2026')
  expect(screen.getByText('November 27, 2026')).toBeInTheDocument()
  await act(async () => {
    await i18n.changeLanguage('ar')
  })
  expect(within(screen.getByRole('table')).getByText('٢٧ نوفمبر ٢٠٢٦، ١:٣٠ ص')).toBeInTheDocument()
  expect(screen.getByText('Decision date').parentElement).toHaveTextContent('٢٧ نوفمبر ٢٠٢٦، ١:٣٠ ص')
  expect(screen.getByRole('button', { name: 'Selected date' })).toHaveTextContent('٢٦ نوفمبر ٢٠٢٦')
  expect(document.documentElement.dir).toBe('rtl')
  expect(screen.queryByText(raw)).not.toBeInTheDocument()
})
