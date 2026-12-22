import { render, screen } from '@testing-library/react'
import { HashRouter } from 'react-router'
import type { Note, Paragraph } from '../../lib/types'
import { NoteText } from './NoteText'

const queues: Note = { id: 'queues-id', subjectId: 's', title: 'Queues', summary: '', priority: 1, paragraphs: [], keyTerms: [] }

function renderText(text: string, isCode = false) {
  const paragraph: Paragraph = { id: 'p1', text, isCode, sourceId: 'src', page: 1 }
  return render(
    <HashRouter>
      <NoteText paragraph={paragraph} notes={[queues]} />
    </HashRouter>,
  )
}

test('a link goes to the note with that title', () => {
  renderText('See [[Queues]] next')
  expect(screen.getByRole('link', { name: 'Queues' })).toHaveAttribute('href', '#/note/queues-id')
})

test('a link to a missing note is plain words', () => {
  renderText('See [[Heaps|a heap]]')
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.getByText(/See a heap/)).toBeInTheDocument()
})

test('code is shown in a pre with brackets intact', () => {
  renderText('if [[ -f x ]]', true)
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.getByText('if [[ -f x ]]').closest('pre')).not.toBeNull()
})

test('html in a note is shown as text', () => {
  const { container } = renderText('<img src=x>')
  expect(container.querySelector('img')).toBeNull()
  expect(screen.getByText('<img src=x>')).toBeInTheDocument()
})

test('the paragraph can be found by its id', () => {
  const { container } = renderText('Hello')
  expect(container.querySelector('#p1')).toHaveTextContent('Hello')
})

test('code inside a sentence is shown as code, brackets included', () => {
  const paragraph = { id: 'p', text: 'Read `grid[[0]]` first.', isCode: false, sourceId: 's', page: 1 }
  const { container } = render(<NoteText paragraph={paragraph} notes={[]} />)
  expect(container.querySelector('p code')).toHaveTextContent('grid[[0]]')
  expect(container).toHaveTextContent('Read grid[[0]] first.')
})
