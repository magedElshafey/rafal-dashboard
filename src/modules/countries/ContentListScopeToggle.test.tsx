import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { expect, it } from 'vitest'
import '@/config/i18'
import { ContentListScopeToggle } from './ContentListScopeToggle'

function Location() {
  const location = useLocation()
  return <output>{location.search}</output>
}

it('keeps country context while switching between exact and unfiltered content lists', () => {
  render(
    <MemoryRouter initialEntries={['/dashboard/categories?country=kw&page=2']}>
      <ContentListScopeToggle />
      <Location />
    </MemoryRouter>
  )
  fireEvent.click(screen.getByRole('button'))
  expect(screen.getByRole('status').textContent).toContain('country=kw')
  expect(screen.getByRole('status').textContent).toContain('content_scope=all')
  expect(screen.getByRole('status').textContent).not.toContain('page=2')
  fireEvent.click(screen.getByRole('button'))
  expect(screen.getByRole('status').textContent).not.toContain('content_scope=all')
})
