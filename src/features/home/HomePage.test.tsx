import 'fake-indexeddb/auto'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach } from 'vitest'
import { addSamplesOnce, db } from '../../data/db'
import { renderAt } from '../../test/renderAt'
import { HomePage } from './HomePage'

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
})

const open = () => renderAt('/', '/', <HomePage />)

test('lists topics by priority, highest first', async () => {
  await addSamplesOnce()
  open()
  const subject = await screen.findByRole('region', { name: 'Data Structures (sample)' })
  await within(subject).findByRole('link', { name: 'Stacks' })
  expect(within(subject).getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Big-O Notation', 'Stacks', 'Arrays', 'Linked Lists', 'Queues',
  ])
  expect(within(subject).getAllByText('Study first')).toHaveLength(2)
})

test('deleting asks first and names the subject', async () => {
  await addSamplesOnce()
  open()
  const subject = await screen.findByRole('region', { name: 'Data Structures (sample)' })
  await userEvent.click(within(subject).getByRole('button', { name: 'Delete' }))
  expect(within(subject).getByText(/Delete Data Structures \(sample\) and its 5 notes\?/)).toBeInTheDocument()
  await userEvent.click(within(subject).getByRole('button', { name: 'Keep it' }))
  expect(await db.subjects.count()).toBe(2)

  await userEvent.click(within(subject).getByRole('button', { name: 'Delete' }))
  await userEvent.click(within(subject).getByRole('button', { name: 'Yes, delete' }))
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Data Structures (sample)' })).toBeNull())
  expect(await db.subjects.count()).toBe(1)
})

test('an empty vault points to Add notes', async () => {
  open()
  expect(await screen.findByRole('link', { name: 'Add your first notes' })).toHaveAttribute('href', '/add')
})
