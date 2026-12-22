import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Shell } from './Shell'

function renderShell() {
  return render(<Shell sidebar={<a href="#/">Home</a>}>Hello</Shell>)
}

test('shell exposes navigation and main areas', () => {
  renderShell()
  expect(screen.getByRole('navigation', { name: 'Vault' })).toBeInTheDocument()
  expect(screen.getByRole('main')).toHaveTextContent('Hello')
})

test('the Topics button opens the drawer and Escape closes it', async () => {
  renderShell()
  const button = screen.getByRole('button', { name: 'Topics' })
  expect(button).toHaveAttribute('aria-expanded', 'false')
  await userEvent.click(button)
  expect(button).toHaveAttribute('aria-expanded', 'true')
  await userEvent.keyboard('{Escape}')
  expect(button).toHaveAttribute('aria-expanded', 'false')
  expect(button).toHaveFocus()
})

test('choosing a link in the drawer closes it', async () => {
  renderShell()
  const button = screen.getByRole('button', { name: 'Topics' })
  await userEvent.click(button)
  await userEvent.click(screen.getByRole('link', { name: 'Home' }))
  expect(button).toHaveAttribute('aria-expanded', 'false')
})
