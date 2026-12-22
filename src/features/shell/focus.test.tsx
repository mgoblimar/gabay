import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter } from 'react-router'
import { Shell } from './Shell'
import { useFocusOnNavigate } from './useFocusOnNavigate'

function Page() {
  useFocusOnNavigate()
  return <Shell sidebar={<Link to="/note/1">Stacks</Link>}>content</Shell>
}
const open = () => render(<MemoryRouter><Page /></MemoryRouter>)

test('the first Tab offers a way past the sidebar', async () => {
  open()
  await userEvent.tab()
  expect(screen.getByRole('button', { name: 'Skip to content' })).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  expect(screen.getByRole('main')).toHaveFocus()
})

test('focus moves to the page after following a link, but not on first load', async () => {
  open()
  expect(document.body).toHaveFocus()
  await userEvent.click(screen.getByRole('link', { name: 'Stacks' }))
  expect(screen.getByRole('main')).toHaveFocus()
})
