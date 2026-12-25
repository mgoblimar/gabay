import { cardDraft, contentOf, problemWithCard } from './cardDraft'

const plain = { id: 'c', subjectId: 's', noteId: 'n', paragraphId: 'p', kind: 'definition' as const, question: 'Q?', answer: 'A' }
const nursing = { ...plain, kind: 'situation' as const, choices: ['W1', 'A', 'W2', 'W3'], rationale: 'Because.' }

test('a card that was not changed is saved as it was', () => {
  expect(contentOf(cardDraft(plain))).toEqual({ question: 'Q?', answer: 'A' })
  expect(contentOf(cardDraft(nursing))).toEqual({ question: 'Q?', answer: 'A', choices: nursing.choices, rationale: 'Because.' })
})

test('the marked choice is the answer', () => {
  expect(contentOf({ ...cardDraft(nursing), rightChoice: 2 })).toMatchObject({ answer: 'W2', choices: nursing.choices })
})

test('spaces around words go, spaces at the start of code stay, and empty parts are left out', () => {
  const draft = { ...cardDraft({ ...plain, code: 'x' }), question: ' Q2? ', code: '  y()\n', rationale: ' ' }
  expect(contentOf(draft)).toEqual({ question: 'Q2?', answer: 'A', code: '  y()' })
  expect(contentOf({ ...draft, code: ' \n' })).toEqual({ question: 'Q2?', answer: 'A' })
})

test('says what is wrong with a card', () => {
  expect(problemWithCard(cardDraft(plain))).toBeUndefined()
  expect(problemWithCard(cardDraft(nursing))).toBeUndefined()
  expect(problemWithCard({ ...cardDraft(plain), question: ' ' })).toBe('Write a question.')
  expect(problemWithCard({ ...cardDraft(plain), answer: '' })).toBe('Write an answer.')
  expect(problemWithCard({ ...cardDraft(nursing), choices: ['W1', ' ', 'W2', 'W3'] })).toBe('Fill in every choice.')
  expect(problemWithCard({ ...cardDraft(nursing), choices: ['W1', 'A', 'W1 ', 'W3'] })).toBe('Two choices are the same. Change one.')
})
