// @vitest-environment node
import { afterEach, beforeEach, vi } from 'vitest'
import { z } from 'zod'
import { AnswerError, askJson, type ChatAnswer, type ChatRequest } from './askJson.js'

const schema = z.object({ text: z.string().min(1) })
const question = { name: 'rewrite', schema, system: 'Explain.', user: 'LIFO' }
const complete = vi.fn<(request: ChatRequest) => Promise<ChatAnswer>>()
const answer = (text: string, wasCutOff = false): ChatAnswer => ({ text, wasCutOff })

beforeEach(() => {
  complete.mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
})

test('returns the checked answer, and shows the model the shape to fill in', async () => {
  complete.mockResolvedValueOnce(answer('{"text":"Last in, first out."}'))
  expect(await askJson(question, complete)).toEqual({ text: 'Last in, first out.' })
  const request = complete.mock.calls[0]![0]
  expect(request.messages[0]!.content).toContain('Explain.')
  expect(request.messages[0]!.content).toContain('"minLength":1')
  expect(request.messages[1]).toEqual({ role: 'user', content: 'LIFO' })
  expect(request.response_format.json_schema.name).toBe('rewrite')
})

test('asks once more, with more variety, when the shape is wrong', async () => {
  complete.mockResolvedValueOnce(answer('Sure! Here it is')).mockResolvedValueOnce(answer('{"text":"ok"}'))
  expect(await askJson(question, complete)).toEqual({ text: 'ok' })
  const [first, second] = complete.mock.calls.map(([request]) => request.temperature)
  expect(second).toBeGreaterThan(first!)
})

test.each([
  ['unusable', answer('nonsense'), 'could not use'],
  ['cut off', answer('{"text":"', true), 'too long'],
])('two %s answers end in an error a student can read', async (_, bad, message) => {
  complete.mockResolvedValue(bad)
  const result = askJson(question, complete)
  await expect(result).rejects.toBeInstanceOf(AnswerError)
  await expect(result).rejects.toThrow(message)
  expect(complete).toHaveBeenCalledTimes(2)
})

test('a provider problem is passed on without asking again', async () => {
  complete.mockRejectedValueOnce(new Error('Ollama is not running.'))
  await expect(askJson(question, complete)).rejects.toThrow('Ollama is not running.')
  expect(complete).toHaveBeenCalledTimes(1)
})
