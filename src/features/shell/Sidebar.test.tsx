import 'fake-indexeddb/auto'
import { screen } from '@testing-library/react'
import { beforeEach } from 'vitest'
import { addSamplesOnce, db } from '../../data/db'
import { renderAt } from '../../test/renderAt'
import { Sidebar } from './Sidebar'

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  await addSamplesOnce()
})

test('Review shows how many cards one session holds, not how many exist', async () => {
  expect(await db.cards.count()).toBeGreaterThan(20)
  renderAt('/', '/', <Sidebar />)
  expect(await screen.findByRole('link', { name: 'Review (20)' })).toHaveAttribute('href', '/review')
})

test('with nothing due, Review has no number', async () => {
  await db.cards.clear()
  renderAt('/', '/', <Sidebar />)
  await screen.findByRole('link', { name: 'Stacks' })
  expect(screen.getByRole('link', { name: 'Review' })).toBeInTheDocument()
})
