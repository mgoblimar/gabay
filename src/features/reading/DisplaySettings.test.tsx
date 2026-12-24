import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach } from 'vitest'
import { applyDisplay, loadDisplay, NORMAL_DISPLAY } from '../../lib/reading/display'
import { DisplaySettings } from './DisplaySettings'

const page = document.documentElement
beforeEach(() => {
  localStorage.clear()
  applyDisplay(page, NORMAL_DISPLAY)
})

test('one switch makes the page easier to read, and it is remembered', async () => {
  render(<DisplaySettings />)
  await userEvent.click(screen.getByText('Display'))
  const easier = screen.getByRole('switch', { name: 'Easier to read' })
  await userEvent.click(easier)
  expect(easier).toBeChecked()
  expect(page).toHaveAttribute('data-easier-to-read', 'true')
  expect(loadDisplay().isEasier).toBe(true)
  await userEvent.click(easier)
  expect(page).toHaveAttribute('data-easier-to-read', 'false')
})

test('text size changes without touching the switch', async () => {
  applyDisplay(page, { isEasier: true, textSize: 'normal' })
  render(<DisplaySettings />)
  await userEvent.click(screen.getByText('Display'))
  await userEvent.click(screen.getByRole('radio', { name: 'Largest' }))
  expect(page).toHaveAttribute('data-text-size', 'largest')
  expect(loadDisplay()).toEqual({ isEasier: true, textSize: 'largest' })
})

test('shows what the page already uses', async () => {
  applyDisplay(page, { isEasier: true, textSize: 'large' })
  render(<DisplaySettings />)
  await userEvent.click(screen.getByText('Display'))
  expect(screen.getByRole('switch')).toBeChecked()
  expect(screen.getByRole('radio', { name: 'Large' })).toBeChecked()
})
